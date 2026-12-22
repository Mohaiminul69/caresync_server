import { dhakaNow } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import { appointmentsCollection } from '../appointment/appointment.model.ts';
import { paymentsCollection } from '../payment/payment.model.ts';

/**
 * Account questions the assistant can answer from the database. The server picks
 * the query and limits it to the signed-in patient; the model never reads MongoDB.
 */
export type AccountIntent = 'appointments' | 'payments' | 'prescription';

const PHRASES: Record<AccountIntent, string[]> = {
  appointments: [
    'my appointment', 'my appointments', 'next appointment', 'upcoming appointment', 'my booking', 'my bookings',
    'when is my', 'when do i see', 'my next visit', 'my schedule', 'booking status', 'appointment status',
    'অ্যাপয়েন্টমেন্ট', 'আমার বুকিং', 'সিরিয়াল',
  ],
  payments: [
    'my payment', 'my payments', 'payment status', 'did my payment', 'payment go through', 'payment went through',
    'was i charged', 'my transaction', 'how much did i pay', 'my receipt', 'my refund', 'আমার পেমেন্ট',
  ],
  prescription: [
    'my prescription', 'my medicine', 'my medicines', 'what did the doctor prescribe', 'what did my doctor prescribe',
    'my last visit', 'my diagnosis', 'follow up date', 'follow-up date', 'আমার প্রেসক্রিপশন', 'আমার ওষুধ',
  ],
};

export function detectAccountIntents(message: string): AccountIntent[] {
  const text = ` ${message.toLowerCase().replace(/\s+/g, ' ')} `;
  return (Object.keys(PHRASES) as AccountIntent[]).filter((intent) => PHRASES[intent].some((p) => text.includes(p)));
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending (unpaid, not yet confirmed)',
  confirmed: 'Confirmed',
  'in-progress': 'In consultation',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const dhakaDateTime = (d: Date) =>
  d.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

async function appointmentsContext(patientId: string) {
  const upcoming = await appointmentsCollection
    .find({ patientId, status: { $in: ['pending', 'confirmed', 'in-progress'] }, date: { $gte: dhakaNow().date } })
    .sort({ date: 1, startTime: 1 })
    .limit(3)
    .toArray();
  if (upcoming.length === 0) return 'Upcoming appointments: none. The patient has no pending or confirmed bookings from today on.';
  return [
    'Upcoming appointments (soonest first):',
    ...upcoming.map(
      (a) =>
        `- ${a.date} at ${a.startTime} with ${a.doctorName} (${a.department}), ${a.mode === 'online' ? 'online video' : `in person at ${a.clinic.name}, ${a.clinic.address}`}; status ${STATUS_LABEL[a.status] ?? a.status}; payment ${a.paymentStatus}; booking reference ${a.ref}`
    ),
  ].join('\n');
}

async function paymentsContext(patientId: string) {
  const payments = await paymentsCollection
    .find({ patientId, status: { $ne: 'initiated' } })
    .sort({ createdAt: -1 })
    .limit(3)
    .toArray();
  if (payments.length === 0) return 'Payments: none recorded for this patient.';
  return [
    'Latest payments (newest first):',
    ...payments.map(
      (p) =>
        `- ৳${p.amount} to ${p.doctorName}, status ${p.status}${p.refundDue ? ' (refund due: the slot could not be held)' : ''}, method ${p.method ?? 'not recorded'}, ${p.paidAt ? `paid ${dhakaDateTime(p.paidAt)}` : `started ${dhakaDateTime(p.createdAt)}`}; transaction ID ${p.tranId}; booking reference ${p.ref}`
    ),
  ].join('\n');
}

async function prescriptionContext(patientId: string) {
  const [visit] = await appointmentsCollection
    .find({ patientId, status: 'completed', 'prescription.issuedAt': { $ne: null } })
    .sort({ date: -1, startTime: -1 })
    .limit(1)
    .toArray();
  const rx = visit?.prescription;
  if (!visit || !rx) return 'Latest prescription: none issued yet.';
  return [
    `Latest prescription: from ${visit.doctorName} (${visit.department}) on ${visit.date}, booking reference ${visit.ref}.`,
    `- diagnosis: ${rx.diagnosis}`,
    ...rx.medicines.map((m) => `- medicine: ${m.name}, ${m.dose}, ${m.when}, for ${m.duration}`),
    rx.advice ? `- advice: ${rx.advice}` : null,
    `- follow-up: ${rx.followUpDate ?? 'not set'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

const LOADERS: Record<AccountIntent, (patientId: string) => Promise<string>> = {
  appointments: appointmentsContext,
  payments: paymentsContext,
  prescription: prescriptionContext,
};

/** Verified account data for the prompt, or null when the message does not ask for any. */
export async function accountContext(user: AuthUser, message: string): Promise<string | null> {
  const intents = detectAccountIntents(message);
  if (intents.length === 0) return null;
  // Only patients have appointments of their own to look up.
  if (user.role !== 'user') {
    return 'The signed-in account is not a patient account, so there are no personal appointments, payments or prescriptions to show. Point them to their dashboard.';
  }
  try {
    return (await Promise.all(intents.map((i) => LOADERS[i](user.id)))).join('\n\n');
  } catch (err) {
    console.error('AI account lookup failed', err);
    return 'The account data could not be loaded right now. Do not guess it; ask the person to try again or check their dashboard.';
  }
}
