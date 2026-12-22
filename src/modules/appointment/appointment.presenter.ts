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
    attended: a.attended ?? false,
    // Patients see a prescription only once it is issued; doctors also see drafts.
    prescription: a.prescription && (viewer !== 'user' || a.prescription.issuedAt) ? a.prescription : null,
    createdAt: a.createdAt,
    ...(viewer !== 'user' && { doctorNotes: a.doctorNotes ?? '' }),
    // Patient details only for the doctor and admins.
    ...(viewer !== 'user' && { patient: { id: a.patientId, name: a.patientName, email: a.patientEmail } }),
  };
}
