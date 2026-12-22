import { randomBytes } from 'node:crypto';
import { ObjectId, type Filter } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import { formatDate, formatTime } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import { HOLD_MINUTES, type Appointment } from '../appointment/appointment.model.ts';
import { toAppointmentView } from '../appointment/appointment.presenter.ts';
import appointmentRepository from '../appointment/appointment.repository.ts';
import doctorRepository from '../doctor/doctor.repository.ts';
import type { Payment, PaymentStatus } from './payment.model.ts';
import paymentRepository from './payment.repository.ts';
import { initSession, sslczConfigured, validatePayment } from './sslcommerz.ts';

const MAX_ATTEMPTS = 5;
// SSLCommerz needs a phone number; profiles get one in step 10.
const FALLBACK_PHONE = '01700000000';

const newTranId = () => `CSTX${Date.now().toString(36)}${randomBytes(5).toString('hex')}`.toUpperCase();

export function toPaymentView(p: Payment) {
  return {
    tranId: p.tranId,
    ref: p.ref,
    appointmentId: p.appointmentId.toHexString(),
    doctorName: p.doctorName,
    amount: p.amount,
    currency: p.currency,
    status: p.status,
    method: p.method,
    failReason: p.failReason,
    paidAt: p.paidAt,
    refundDue: p.refundDue ?? false,
    createdAt: p.createdAt,
  };
}

/** Starts an SSLCommerz sandbox checkout for the patient's own held booking. */
const init = async (user: AuthUser, appointmentId: string) => {
  const appointment = ObjectId.isValid(appointmentId)
    ? await appointmentRepository.findById(new ObjectId(appointmentId))
    : null;
  if (!appointment || appointment.patientId !== user.id) {
    throw new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'This appointment could not be found.');
  }
  if (appointment.paymentStatus === 'paid') {
    throw new HttpError(409, 'ALREADY_PAID', 'This appointment is already paid.');
  }
  if (!sslczConfigured()) {
    throw new HttpError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payment is not available right now.');
  }
  if ((await paymentRepository.countForAppointment(appointment._id!)) >= MAX_ATTEMPTS) {
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many payment attempts. Please book the slot again.');
  }

  // Each attempt gets a fresh payment window, but only while the booking still holds its slot.
  const held = await appointmentRepository.extendHold(
    appointment._id!,
    new Date(Date.now() + HOLD_MINUTES * 60_000)
  );
  if (!held) {
    throw new HttpError(409, 'HOLD_EXPIRED', 'This booking is no longer held. Please pick a slot again.');
  }

  const now = new Date();
  const payment = await paymentRepository.insert({
    tranId: newTranId(),
    appointmentId: appointment._id!,
    ref: appointment.ref,
    patientId: user.id,
    doctorId: appointment.doctorId,
    doctorName: appointment.doctorName,
    amount: appointment.total,
    currency: 'BDT',
    status: 'initiated',
    method: null,
    valId: null,
    bankTranId: null,
    failReason: null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  });

  try {
    const url = await initSession({
      tranId: payment.tranId,
      amount: payment.amount,
      customer: { name: user.name, email: user.email, phone: FALLBACK_PHONE },
      productName: `Consultation with ${appointment.doctorName}, ${formatDate(appointment.date)} ${formatTime(appointment.startTime)}`,
      appointmentId: appointment._id!.toHexString(),
    });
    return { url, tranId: payment.tranId };
  } catch (err) {
    await paymentRepository.finish(payment.tranId, 'failed', { failReason: 'Gateway did not start the session.' });
    throw err;
  }
};

/** Confirms the booking for a payment SSLCommerz says is valid. */
async function confirmAppointment(appointment: Appointment, payment: Payment, paidAt: Date) {
  if (!appointment.holdsSlot) {
    // The hold ran out while the patient was paying. Take the slot back if it is still free.
    try {
      await appointmentRepository.update(appointment._id!, { holdsSlot: true });
    } catch (err) {
      if (appointmentRepository.duplicateKey(err) !== 'slot') throw err;
      await appointmentRepository.update(appointment._id!, {
        status: 'cancelled',
        paymentStatus: 'paid',
        transactionId: payment.tranId,
        paidAt,
        cancelReason: 'The slot was taken before your payment completed. A full refund will be issued.',
      });
      await paymentRepository.markRefundDue(payment.tranId);
      return;
    }
  }
  await appointmentRepository.update(appointment._id!, {
    status: 'confirmed',
    paymentStatus: 'paid',
    holdExpiresAt: null,
    transactionId: payment.tranId,
    paidAt,
    cancelReason: undefined,
  });
}

/**
 * Success callback and IPN. Safe to call twice: the second call finds the payment
 * already paid. Returns the final payment status.
 */
const confirm = async (tranId: string, valId: string): Promise<PaymentStatus | null> => {
  const payment = await paymentRepository.findByTranId(tranId);
  if (!payment) return null;
  if (payment.status === 'paid') return 'paid';

  const v = valId ? await validatePayment(valId) : null;
  const matches =
    v !== null &&
    v.tran_id === payment.tranId &&
    v.currency === 'BDT' &&
    Math.abs(Number(v.amount) - payment.amount) < 0.01;
  if (!matches) {
    await paymentRepository.finish(tranId, 'failed', { failReason: 'SSLCommerz could not validate this payment.' });
    return 'failed';
  }

  const paidAt = new Date();
  const { modifiedCount } = await paymentRepository.finish(tranId, 'paid', {
    method: v.card_type ?? null,
    valId: v.val_id,
    bankTranId: v.bank_tran_id ?? null,
    paidAt,
    failReason: null,
  });
  // Another call (success page or IPN) finished it first.
  if (modifiedCount === 0) return 'paid';

  const appointment = await appointmentRepository.findById(payment.appointmentId);
  if (appointment) await confirmAppointment(appointment, payment, paidAt);
  return 'paid';
};

const fail = async (tranId: string, reason: string) => {
  await paymentRepository.finish(tranId, 'failed', {
    failReason: reason || 'The payment was declined.',
  });
};

/** The patient cancelled at the gateway: free the slot for others. */
const cancel = async (tranId: string) => {
  const payment = await paymentRepository.findByTranId(tranId);
  if (!payment || payment.status !== 'initiated') return;
  await paymentRepository.finish(tranId, 'cancelled');
  const appointment = await appointmentRepository.findById(payment.appointmentId);
  if (appointment?.status === 'pending' && appointment.paymentStatus === 'unpaid') {
    await appointmentRepository.update(appointment._id!, {
      status: 'cancelled',
      holdsSlot: false,
      cancelReason: 'Payment was cancelled.',
    });
  }
};

/** Patients see their own payments, doctors theirs, admins all. */
async function scopeFor(user: AuthUser): Promise<Filter<Payment>> {
  if (user.role === 'admin') return {};
  if (user.role === 'operator') {
    const doctor = await doctorRepository.findByUserId(user.id);
    if (!doctor) throw new HttpError(403, 'NO_DOCTOR_PROFILE', 'Your doctor profile has not been set up yet.');
    return { doctorId: doctor._id! };
  }
  return { patientId: user.id };
}

const list = async (user: AuthUser, q: { status?: PaymentStatus; page: number; limit: number }) => {
  // Abandoned checkouts ("initiated") are noise in a history list unless asked for.
  const filter: Filter<Payment> = {
    ...(await scopeFor(user)),
    status: q.status ?? { $ne: 'initiated' },
  };
  const [items, total] = await Promise.all([
    paymentRepository.findPage(filter, (q.page - 1) * q.limit, q.limit),
    paymentRepository.count(filter),
  ]);
  return {
    data: items.map(toPaymentView),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
};

/** One payment with its appointment, for the result page and receipts. */
const getByTranId = async (user: AuthUser, tranId: string) => {
  const payment = await paymentRepository.findByTranId(tranId);
  const allowed = payment && (user.role === 'admin' || payment.patientId === user.id);
  if (!allowed) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'This payment could not be found.');
  const appointment = await appointmentRepository.findById(payment.appointmentId);
  // The receipt shows the doctor's BMDC registration number.
  const doctor = appointment ? await doctorRepository.findById(appointment.doctorId) : null;
  return {
    payment: toPaymentView(payment),
    appointment: appointment ? toAppointmentView(appointment, user.role) : null,
    doctorBmdcReg: doctor?.bmdcReg ?? null,
  };
};

export default { init, confirm, fail, cancel, list, getByTranId };
