import { randomInt } from 'node:crypto';
import { ObjectId, type Filter } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import { dhakaNow, isPast } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import doctorRepository from '../doctor/doctor.repository.ts';
import slotRepository from '../slot/slot.repository.ts';
import {
  HOLD_MINUTES,
  PLATFORM_FEE,
  type Appointment,
  type AppointmentStatus,
  type Medicine,
} from './appointment.model.ts';
import { toAppointmentView } from './appointment.presenter.ts';
import appointmentRepository from './appointment.repository.ts';

/** CS-DDMM-NNNN, using today's date in Dhaka. */
function newRef() {
  const [, month, day] = dhakaNow().date.split('-');
  return `CS-${day}${month}-${String(randomInt(0, 10_000)).padStart(4, '0')}`;
}

const create = async (user: AuthUser, input: { slotId: string; reason: string }) => {
  const slot = ObjectId.isValid(input.slotId)
    ? await slotRepository.findById(new ObjectId(input.slotId))
    : null;
  if (!slot) throw new HttpError(404, 'SLOT_NOT_FOUND', 'This slot could not be found.');

  const doctor = await doctorRepository.findById(slot.doctorId);
  if (!doctor || doctor.status !== 'verified') {
    throw new HttpError(404, 'DOCTOR_NOT_FOUND', 'This doctor is not taking bookings.');
  }
  if (isPast(slot.date, slot.startTime)) {
    throw new HttpError(400, 'SLOT_IN_PAST', 'This slot has already started. Please pick a later one.');
  }

  // An unpaid hold that ran out should not block the next patient.
  await appointmentRepository.releaseExpiredHolds({
    doctorId: slot.doctorId,
    date: slot.date,
    startTime: slot.startTime,
  });

  const now = new Date();
  const base: Omit<Appointment, 'ref'> = {
    doctorId: doctor._id!,
    slotId: slot._id!,
    patientId: user.id,
    patientName: user.name,
    patientEmail: user.email,
    doctorName: doctor.name,
    doctorSlug: doctor.slug,
    department: doctor.department,
    clinic: doctor.clinic,
    date: slot.date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    mode: slot.mode,
    reason: input.reason,
    fee: slot.fee,
    platformFee: PLATFORM_FEE,
    total: slot.fee + PLATFORM_FEE,
    status: 'pending',
    paymentStatus: 'unpaid',
    holdsSlot: true,
    holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
    createdAt: now,
    updatedAt: now,
  };

  // Retry only when the random booking reference collides.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const saved = await appointmentRepository.insert({ ...base, ref: newRef() });
      return toAppointmentView(saved, user.role);
    } catch (err) {
      const key = appointmentRepository.duplicateKey(err);
      if (key === 'ref') continue;
      if (key === 'slot') {
        // C2: the unique index refused a second booking for this doctor, date and time.
        const holder = await appointmentRepository.findHolder(slot.doctorId, slot.date, slot.startTime);
        const message =
          holder?.patientId === user.id
            ? 'You already have a booking for this slot.'
            : holder?.status === 'pending'
              ? 'Another patient is paying for this slot right now. Please pick another time.'
              : 'This slot is already booked. Please pick another time.';
        throw new HttpError(409, 'SLOT_TAKEN', message);
      }
      throw err;
    }
  }
  throw new HttpError(503, 'TRY_AGAIN', 'Could not create the booking. Please try again.');
};

/** Patients see their own, doctors see theirs, admins see all. */
async function scopeFor(user: AuthUser): Promise<Filter<Appointment>> {
  if (user.role === 'admin') return {};
  if (user.role === 'operator') {
    const doctor = await doctorRepository.findByUserId(user.id);
    if (!doctor) throw new HttpError(403, 'NO_DOCTOR_PROFILE', 'Your doctor profile has not been set up yet.');
    return { doctorId: doctor._id! };
  }
  return { patientId: user.id };
}

const list = async (
  user: AuthUser,
  q: { statuses: AppointmentStatus[]; date?: string; search?: string; page: number; limit: number }
) => {
  const scope = await scopeFor(user);
  await appointmentRepository.releaseExpiredHolds(scope);
  const filter: Filter<Appointment> = {
    ...scope,
    ...(q.statuses.length > 0 && { status: { $in: q.statuses } }),
    ...(q.date && { date: q.date }),
  };
  if (q.search) {
    const re = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ ref: re }, { patientName: re }, { doctorName: re }];
  }
  const [items, total] = await Promise.all([
    appointmentRepository.findPage(filter, (q.page - 1) * q.limit, q.limit, Boolean(q.date)),
    appointmentRepository.count(filter),
  ]);
  return {
    data: items.map((a) => toAppointmentView(a, user.role)),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
};

const getById = async (user: AuthUser, id: string) => {
  const appointment = ObjectId.isValid(id)
    ? await appointmentRepository.findById(new ObjectId(id))
    : null;
  const scope = await scopeFor(user);
  const allowed =
    appointment &&
    (user.role === 'admin' ||
      ('patientId' in scope && appointment.patientId === scope.patientId) ||
      ('doctorId' in scope && appointment.doctorId.equals(scope.doctorId as ObjectId)));
  // 404 rather than 403, so ids of other people's bookings reveal nothing.
  if (!allowed) throw new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'This appointment could not be found.');
  return toAppointmentView(appointment, user.role);
};

/** Patients cancel their own unpaid, pending booking; the slot is freed at once. */
const cancel = async (user: AuthUser, id: string) => {
  const appointment = ObjectId.isValid(id) ? await appointmentRepository.findById(new ObjectId(id)) : null;
  if (!appointment || appointment.patientId !== user.id) {
    throw new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'This appointment could not be found.');
  }
  if (appointment.status !== 'pending' || appointment.paymentStatus !== 'unpaid') {
    throw new HttpError(409, 'NOT_CANCELLABLE', 'Only pending, unpaid appointments can be cancelled here.');
  }
  const cancelled = await appointmentRepository.cancelPending(appointment._id!, 'Cancelled by the patient.');
  if (!cancelled) {
    // A payment confirmed it a moment ago.
    throw new HttpError(409, 'NOT_CANCELLABLE', 'This appointment was just confirmed and can no longer be cancelled here.');
  }
  return toAppointmentView({ ...appointment, ...cancelled }, user.role);
};

/** Counts for the dashboard cards. */
const stats = async (user: AuthUser) => {
  const scope = await scopeFor(user);
  await appointmentRepository.releaseExpiredHolds(scope);
  const [byStatus, paid] = await Promise.all([
    appointmentRepository.countByStatus(scope),
    appointmentRepository.totalPaid(scope),
  ]);
  const n = (s: AppointmentStatus) => byStatus.find((b) => b._id === s)?.count ?? 0;
  return {
    upcoming: n('pending') + n('confirmed') + n('in-progress'),
    completed: n('completed'),
    cancelled: n('cancelled'),
    totalPaid: paid,
  };
};

/** The doctor's own appointment, or 404. */
async function findOwnAsDoctor(user: AuthUser, id: string) {
  const scope = await scopeFor(user);
  const appointment = ObjectId.isValid(id) ? await appointmentRepository.findById(new ObjectId(id)) : null;
  if (!appointment || !('doctorId' in scope) || !appointment.doctorId.equals(scope.doctorId as ObjectId)) {
    throw new HttpError(404, 'APPOINTMENT_NOT_FOUND', 'This appointment could not be found.');
  }
  return appointment;
}

// Doctor workflow: confirmed (paid, waiting) -> in-progress -> completed.
// Stepping back from in-progress is allowed in case it was clicked by mistake.
const NEXT: Partial<Record<AppointmentStatus, AppointmentStatus[]>> = {
  confirmed: ['in-progress'],
  'in-progress': ['completed', 'confirmed'],
};

const updateStatus = async (user: AuthUser, id: string, status: AppointmentStatus) => {
  const appointment = await findOwnAsDoctor(user, id);
  if (!NEXT[appointment.status]?.includes(status)) {
    throw new HttpError(409, 'INVALID_STATUS_CHANGE', `A ${appointment.status} appointment cannot move to ${status}.`);
  }
  const fields: Partial<Appointment> = { status, updatedAt: new Date() };
  if (status !== 'confirmed') fields.attended = true;
  await appointmentRepository.update(appointment._id!, fields);
  return toAppointmentView({ ...appointment, ...fields }, user.role);
};

const setAttendance = async (user: AuthUser, id: string, attended: boolean) => {
  const appointment = await findOwnAsDoctor(user, id);
  // Free to toggle while waiting; once the consultation started the patient clearly came.
  const started = appointment.status === 'in-progress' || appointment.status === 'completed';
  if (appointment.status !== 'confirmed' && !(started && attended)) {
    throw new HttpError(409, 'ATTENDANCE_LOCKED', 'Attendance can only be changed for paid appointments that have not started.');
  }
  const fields = { attended, updatedAt: new Date() };
  await appointmentRepository.update(appointment._id!, fields);
  return toAppointmentView({ ...appointment, ...fields }, user.role);
};

type PrescriptionInput = {
  diagnosis: string;
  medicines: Medicine[];
  advice: string;
  followUpDate: string | null;
  notes: string;
  issue: boolean;
};

/** Save a draft, or issue it (which completes the appointment). */
const savePrescription = async (user: AuthUser, id: string, input: PrescriptionInput) => {
  const appointment = await findOwnAsDoctor(user, id);
  if (appointment.status !== 'in-progress' && appointment.status !== 'completed') {
    throw new HttpError(409, 'NOT_IN_CONSULTATION', 'Start the consultation (In-Progress) before writing a prescription.');
  }
  if (input.issue && (!input.diagnosis || input.medicines.length === 0)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Add a diagnosis and at least one medicine before issuing.');
  }
  if (input.followUpDate && input.followUpDate <= appointment.date) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'The follow-up date must be after this appointment.');
  }
  const now = new Date();
  const issuedAt = input.issue ? (appointment.prescription?.issuedAt ?? now) : (appointment.prescription?.issuedAt ?? null);
  const fields: Partial<Appointment> = {
    prescription: {
      diagnosis: input.diagnosis,
      medicines: input.medicines,
      advice: input.advice,
      followUpDate: input.followUpDate,
      issuedAt,
      updatedAt: now,
    },
    doctorNotes: input.notes,
    updatedAt: now,
    ...(input.issue && { status: 'completed' as const, attended: true }),
  };
  await appointmentRepository.update(appointment._id!, fields);
  return toAppointmentView({ ...appointment, ...fields }, user.role);
};

/** The patient's earlier visits with this doctor. */
const history = async (user: AuthUser, id: string) => {
  const appointment = await findOwnAsDoctor(user, id);
  const visits = await appointmentRepository.findHistory(appointment.doctorId, appointment.patientId, {
    id: appointment._id!,
    date: appointment.date,
  });
  return visits.map((v) => ({
    id: v._id!.toHexString(),
    ref: v.ref,
    date: v.date,
    startTime: v.startTime,
    mode: v.mode,
    status: v.status,
    reason: v.reason,
    attended: v.attended ?? false,
    diagnosis: v.prescription?.diagnosis ?? null,
    medicines: v.prescription?.medicines.map((m) => m.name) ?? [],
  }));
};

export default { create, list, getById, cancel, stats, updateStatus, setAttendance, savePrescription, history };
