import type { Role } from '../../lib/auth.ts';
import type { Appointment } from './appointment.model.ts';

export function toAppointmentView(a: Appointment, viewer: Role) {
  return {
    id: a._id!.toHexString(),
    ref: a.ref,
    doctor: { id: a.doctorId.toHexString(), name: a.doctorName, slug: a.doctorSlug, department: a.department },
    clinic: a.clinic,
    date: a.date,
    startTime: a.startTime,
    endTime: a.endTime,
    mode: a.mode,
    reason: a.reason,
    fee: a.fee,
    platformFee: a.platformFee,
    total: a.total,
    status: a.status,
    paymentStatus: a.paymentStatus,
    holdExpiresAt: a.holdExpiresAt,
    cancelReason: a.cancelReason ?? null,
    transactionId: a.transactionId ?? null,
    paidAt: a.paidAt ?? null,
    createdAt: a.createdAt,
    // Patient details only for the doctor and admins.
    ...(viewer !== 'user' && { patient: { id: a.patientId, name: a.patientName, email: a.patientEmail } }),
  };
}
