// Demo bookings so the dashboards have something to show: six months of paid,
// completed visits for every verified doctor, today's queue and a few upcoming
// bookings for Dr. Nusrat Jahan, and a history for the demo patient (Rakib Hasan).
// Everything it writes is marked seeded: true and is replaced on each run.
// Run after seed:doctors, seed:admin and seed:slots: npm run seed:appointments
import { randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { client, db } from '../config/db.ts';
import { createIndexes } from '../config/indexes.ts';
import { addDays, dhakaNow, fromMinutes, toMinutes } from '../lib/time.ts';
import {
  appointmentsCollection,
  PLATFORM_FEE,
  type Appointment,
  type AppointmentStatus,
  type Prescription,
} from '../modules/appointment/appointment.model.ts';
import { doctorsCollection, type Doctor } from '../modules/doctor/doctor.model.ts';
import { paymentsCollection, type Payment } from '../modules/payment/payment.model.ts';
import { slotsCollection } from '../modules/slot/slot.model.ts';
import { patientNames } from './seed-data.ts';

const DEMO_DOCTOR = 'Dr. Nusrat Jahan';
const DEMO_PATIENT_EMAIL = 'patient@caresync.com';
const METHODS = ['BKASH-bKash', 'NAGAD-Nagad', 'VISA-Visa card', 'MASTER-Mastercard', 'ROCKET-Rocket'];

type Rx = Omit<Prescription, 'issuedAt' | 'updatedAt' | 'followUpDate'>;
const med = (name: string, dose: string, when: string, duration: string) => ({ name, dose, when, duration });

// Per department: [reason, prescription] pairs.
const CASES: Record<string, [string, Rx][]> = {
  cardiology: [
    ['High blood pressure readings at home, 150/95', { diagnosis: 'Essential hypertension, stage 1', medicines: [med('Amlodipine 5 mg', '1 + 0 + 0', 'After breakfast', '3 months'), med('Losartan 50 mg', '0 + 0 + 1', 'After dinner', '3 months')], advice: 'Low-salt diet, walk 30 minutes daily. Check BP twice a week and keep a log.' }],
    ['Chest tightness when climbing stairs', { diagnosis: 'Stable angina', medicines: [med('Clopidogrel 75 mg', '0 + 1 + 0', 'After lunch', '3 months'), med('Atorvastatin 20 mg', '0 + 0 + 1', 'After dinner', '3 months'), med('Bisoprolol 2.5 mg', '1 + 0 + 0', 'Before breakfast', 'Continue')], advice: 'Avoid heavy exertion. Repeat lipid profile and ECG after 6 weeks.' }],
    ['Palpitations at night', { diagnosis: 'Benign palpitations, anxiety related', medicines: [med('Propranolol 10 mg', '1 + 0 + 1', 'After meal', '1 month')], advice: 'Cut down tea and coffee. Holter monitoring if symptoms continue.' }],
  ],
  neurology: [
    ['Throbbing headache on one side with nausea', { diagnosis: 'Migraine without aura', medicines: [med('Naproxen 500 mg', 'When needed', 'After meal', '10 days'), med('Flunarizine 5 mg', '0 + 0 + 1', 'At bedtime', '2 months')], advice: 'Regular sleep, avoid skipping meals. Keep a headache diary.' }],
    ['Dizziness when turning in bed', { diagnosis: 'Benign paroxysmal positional vertigo', medicines: [med('Betahistine 16 mg', '1 + 0 + 1', 'After meal', '2 weeks')], advice: 'Epley manoeuvre shown in clinic; repeat at home twice daily.' }],
  ],
  pediatrics: [
    ['Fever and runny nose for 3 days', { diagnosis: 'Acute viral upper respiratory infection', medicines: [med('Paracetamol syrup 120 mg/5 ml', '1 tsp 3 times', 'After food', '3 days'), med('Saline nasal drops', '2 drops each nostril', 'Every 6 hours', '5 days')], advice: 'Plenty of fluids. Return if fever lasts over 3 more days or breathing is fast.' }],
    ['Loose stools since yesterday', { diagnosis: 'Acute watery diarrhoea, no dehydration', medicines: [med('ORS', 'Half glass after each stool', 'After stool', 'Until stools settle'), med('Zinc syrup 10 mg/5 ml', '2 tsp daily', 'After food', '10 days')], advice: 'Continue breastfeeding and normal food.' }],
  ],
  dermatology: [
    ['Pimples on face for 6 months', { diagnosis: 'Acne vulgaris, moderate', medicines: [med('Adapalene gel 0.1%', 'Thin layer', 'At night', '3 months'), med('Doxycycline 100 mg', '0 + 1 + 0', 'After lunch', '6 weeks')], advice: 'Use a gentle face wash, avoid squeezing. Sunscreen during the day.' }],
    ['Itchy dry patches on elbows', { diagnosis: 'Atopic eczema', medicines: [med('Mometasone cream 0.1%', 'Thin layer', 'Once at night', '2 weeks'), med('Fexofenadine 120 mg', '0 + 0 + 1', 'At night', '2 weeks')], advice: 'Moisturise twice daily. Lukewarm baths only.' }],
  ],
  orthopedics: [
    ['Lower back pain for 2 months', { diagnosis: 'Lumbar spondylosis', medicines: [med('Aceclofenac 100 mg', '1 + 0 + 1', 'After meal', '10 days'), med('Tolperisone 50 mg', '1 + 0 + 1', 'After meal', '10 days')], advice: 'Back strengthening exercises; avoid lifting heavy weights. Physiotherapy for 2 weeks.' }],
    ['Knee pain while walking', { diagnosis: 'Early osteoarthritis of the knee', medicines: [med('Paracetamol 500 mg', '1 + 1 + 1', 'After meal', '2 weeks'), med('Calcium + Vitamin D', '0 + 1 + 0', 'After lunch', '3 months')], advice: 'Quadriceps exercises, weight control. Avoid squatting.' }],
  ],
  'general-medicine': [
    ['Burning in the upper stomach after meals', { diagnosis: 'Acute gastritis', medicines: [med('Omeprazole 20 mg', '1 + 0 + 1', 'Before meal', '4 weeks')], advice: 'Small frequent meals. Avoid oily and spicy food.' }],
    ['High sugar on routine test', { diagnosis: 'Type 2 diabetes mellitus', medicines: [med('Metformin 500 mg', '1 + 0 + 1', 'After meal', '3 months')], advice: 'Diet chart given. Check fasting sugar weekly; HbA1c after 3 months.' }],
  ],
};

const pickOf = <T>(list: T[], i: number) => list[i % list.length]!;
const tranId = () => `CS${randomBytes(8).toString('hex').toUpperCase()}`;
let refSeq = 0;
const ref = (date: string) => `CS-${date.slice(8, 10)}${date.slice(5, 7)}-${String(9000 - ++refSeq).padStart(4, '0')}`;

function build(
  doctor: Doctor,
  patient: { id: string; name: string; email: string },
  at: { date: string; startTime: string; slotId?: ObjectId },
  status: AppointmentStatus,
  n: number
) {
  const [reason, rx] = pickOf(CASES[doctor.department] ?? CASES['general-medicine']!, n);
  const mode = pickOf(doctor.modes, n);
  const paidAt = new Date(`${addDays(at.date, -2)}T10:00:00+06:00`);
  const appointment: Appointment = {
    _id: new ObjectId(),
    ref: ref(at.date),
    doctorId: doctor._id!,
    // Past visits get a slot id of their own; the slots collection only covers the coming days.
    slotId: at.slotId ?? new ObjectId(),
    patientId: patient.id,
    patientName: patient.name,
    patientEmail: patient.email,
    doctorName: doctor.name,
    doctorSlug: doctor.slug,
    department: doctor.department,
    clinic: doctor.clinic,
    date: at.date,
    startTime: at.startTime,
    endTime: fromMinutes(toMinutes(at.startTime) + 30),
    mode,
    reason,
    fee: doctor.fee,
    platformFee: PLATFORM_FEE,
    total: doctor.fee + PLATFORM_FEE,
    status,
    paymentStatus: 'paid',
    holdsSlot: true,
    holdExpiresAt: null,
    transactionId: tranId(),
    paidAt,
    attended: status === 'completed' || status === 'in-progress',
    ...(status === 'completed' && {
      prescription: { ...rx, followUpDate: addDays(at.date, 42), issuedAt: new Date(`${at.date}T20:00:00+06:00`), updatedAt: new Date() },
      doctorNotes: 'Patient counselled; understood the plan.',
    }),
    seeded: true,
    createdAt: paidAt,
    updatedAt: new Date(),
  };
  const payment: Payment = {
    tranId: appointment.transactionId!,
    appointmentId: appointment._id!,
    ref: appointment.ref,
    patientId: patient.id,
    doctorId: doctor._id!,
    doctorName: doctor.name,
    amount: appointment.total,
    currency: 'BDT',
    status: 'paid',
    method: pickOf(METHODS, n),
    valId: null,
    bankTranId: null,
    failReason: null,
    paidAt,
    seeded: true,
    createdAt: paidAt,
    updatedAt: paidAt,
  };
  return { appointment, payment };
}

try {
  await createIndexes();
  await appointmentsCollection.deleteMany({ seeded: true });
  await paymentsCollection.deleteMany({ seeded: true });

  const doctors = await doctorsCollection.find({ status: 'verified' }).toArray();
  const demoDoctor = doctors.find((d) => d.name === DEMO_DOCTOR);
  const demoUser = await db.collection('user').findOne({ email: DEMO_PATIENT_EMAIL });
  if (!demoDoctor || !demoUser) throw new Error('Run seed:doctors and seed:admin first.');
  const demoPatient = { id: demoUser._id.toHexString(), name: demoUser.name as string, email: DEMO_PATIENT_EMAIL };
  const fakePatient = (i: number) => {
    const name = pickOf(patientNames.slice(1), i); // index 0 is the demo patient's name
    return { id: `seed-patient-${(i % 17) + 1}`, name, email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com` };
  };

  const today = dhakaNow().date;
  const appointments: Appointment[] = [];
  const payments: Payment[] = [];
  const add = (b: ReturnType<typeof build>) => (appointments.push(b.appointment), payments.push(b.payment));
  let n = 0;

  // 1. Past six months of completed visits: daily for the demo doctor, every 5th day for others.
  for (const doctor of doctors) {
    const every = doctor._id!.equals(demoDoctor._id!) ? 1 : 5;
    for (let back = 180; back >= 1; back--) {
      if (back % every !== 0) continue;
      const startTime = fromMinutes(16 * 60 + (back % 8) * 30);
      add(build(doctor, fakePatient(n), { date: addDays(today, -back), startTime }, 'completed', n++));
    }
  }

  // 2. The demo patient's own history with three doctors.
  const others = doctors.filter((d) => !d._id!.equals(demoDoctor._id!));
  const history: [Doctor, number][] = [[demoDoctor, 63], [pickOf(others, 4), 39], [pickOf(others, 9), 12]];
  for (const [doctor, back] of history) {
    add(build(doctor, demoPatient, { date: addDays(today, -back), startTime: '11:30' }, 'completed', n++));
  }

  // 3. Real slots for Dr. Nusrat: today's queue, then a few upcoming bookings.
  const slots = await slotsCollection
    .find({ doctorId: demoDoctor._id!, date: { $gte: today, $lte: addDays(today, 6) } })
    .sort({ date: 1, startTime: 1 })
    .toArray();
  const free = [];
  for (const s of slots) {
    const holder = await appointmentsCollection.findOne({ doctorId: s.doctorId, date: s.date, startTime: s.startTime, holdsSlot: true });
    if (!holder) free.push(s);
  }
  const todays = free.filter((s) => s.date === today).slice(0, 5);
  const queueStatus: AppointmentStatus[] = ['completed', 'in-progress', 'confirmed', 'confirmed', 'confirmed'];
  todays.forEach((s, i) => add(build(demoDoctor, fakePatient(n + i * 5), { date: s.date, startTime: s.startTime, slotId: s._id }, queueStatus[i]!, n++)));
  const upcoming = free.filter((s) => s.date > today).filter((_, i) => i % 5 === 0).slice(0, 6);
  upcoming.forEach((s, i) => {
    const patient = i === 0 ? demoPatient : fakePatient(n + 3);
    add(build(demoDoctor, patient, { date: s.date, startTime: s.startTime, slotId: s._id }, 'confirmed', n++));
  });

  await appointmentsCollection.insertMany(appointments);
  await paymentsCollection.insertMany(payments);
  console.log(`Seeded ${appointments.length} appointments (${todays.length} in today's queue for ${DEMO_DOCTOR}) and ${payments.length} payments.`);
} finally {
  await client.close();
}
