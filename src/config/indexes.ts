// Every MongoDB index the API relies on. Created by `npm run db:indexes` and the seed scripts.
import { appointmentsCollection } from '../modules/appointment/appointment.model.ts';
import { departmentsCollection } from '../modules/department/department.model.ts';
import { doctorsCollection } from '../modules/doctor/doctor.model.ts';
import { paymentsCollection } from '../modules/payment/payment.model.ts';
import { reviewsCollection } from '../modules/review/review.model.ts';
import { slotsCollection } from '../modules/slot/slot.model.ts';

export async function createIndexes() {
  await Promise.all([
    departmentsCollection.createIndex({ slug: 1 }, { unique: true }),
    doctorsCollection.createIndex({ slug: 1 }, { unique: true }),
    doctorsCollection.createIndex({ userId: 1 }, { unique: true }),
    doctorsCollection.createIndex({ status: 1, department: 1, fee: 1 }),
    doctorsCollection.createIndex({ status: 1, rating: -1 }),
    reviewsCollection.createIndex({ doctorId: 1, createdAt: -1 }),
    // A doctor cannot have two slots starting at the same time.
    slotsCollection.createIndex({ doctorId: 1, date: 1, startTime: 1 }, { unique: true }),
    // C2: at most one booking may hold a doctor + date + time slot. Cancelled and
    // expired bookings set holdsSlot to false, so they drop out of the index.
    appointmentsCollection.createIndex(
      { doctorId: 1, date: 1, startTime: 1 },
      { unique: true, partialFilterExpression: { holdsSlot: true }, name: 'one_active_booking_per_slot' }
    ),
    appointmentsCollection.createIndex({ ref: 1 }, { unique: true }),
    appointmentsCollection.createIndex({ patientId: 1, date: -1 }),
    appointmentsCollection.createIndex({ slotId: 1, holdsSlot: 1 }),
    paymentsCollection.createIndex({ tranId: 1 }, { unique: true }),
    paymentsCollection.createIndex({ patientId: 1, createdAt: -1 }),
    paymentsCollection.createIndex({ appointmentId: 1 }),
  ]);
}
