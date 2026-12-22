import type { Filter, ObjectId } from 'mongodb';
import { appointmentsCollection, type Appointment } from './appointment.model.ts';

const insert = async (appointment: Appointment) => {
  const { insertedId } = await appointmentsCollection.insertOne(appointment);
  return { ...appointment, _id: insertedId };
};

const findById = (id: ObjectId) => appointmentsCollection.findOne({ _id: id });

/** The booking that currently holds this doctor + date + start time, if any. */
const findHolder = (doctorId: ObjectId, date: string, startTime: string) =>
  appointmentsCollection.findOne({ doctorId, date, startTime, holdsSlot: true });

/** Bookings holding any of these slots. */
const findHoldersForSlots = (slotIds: ObjectId[]) =>
  appointmentsCollection
    .find({ slotId: { $in: slotIds }, holdsSlot: true })
    .project<Pick<Appointment, 'slotId' | 'status' | 'holdExpiresAt'>>({
      slotId: 1,
      status: 1,
      holdExpiresAt: 1,
    })
    .toArray();

/** Frees slots whose unpaid hold has run out. Runs before each booking. */
const releaseExpiredHolds = (filter: Filter<Appointment>) =>
  appointmentsCollection.updateMany(
    { ...filter, holdsSlot: true, status: 'pending', paymentStatus: 'unpaid', holdExpiresAt: { $lt: new Date() } },
    {
      $set: {
        holdsSlot: false,
        status: 'cancelled',
        cancelReason: 'Payment was not completed in time.',
        updatedAt: new Date(),
      },
    }
  );

/** Extends the hold of a booking that still holds its slot. False if it no longer does. */
const extendHold = async (id: ObjectId, until: Date) =>
  (
    await appointmentsCollection.updateOne(
      { _id: id, holdsSlot: true, status: 'pending', paymentStatus: 'unpaid' },
      { $set: { holdExpiresAt: until, updatedAt: new Date() } }
    )
  ).matchedCount === 1;

const update = (id: ObjectId, fields: Partial<Appointment>) =>
  appointmentsCollection.updateOne({ _id: id }, { $set: { ...fields, updatedAt: new Date() } });

/** Cancels only if still pending and unpaid; returns the changed fields, or null. */
const cancelPending = async (id: ObjectId, reason: string) => {
  const fields = { status: 'cancelled' as const, holdsSlot: false, cancelReason: reason, updatedAt: new Date() };
  const { matchedCount } = await appointmentsCollection.updateOne(
    { _id: id, status: 'pending', paymentStatus: 'unpaid' },
    { $set: fields }
  );
  return matchedCount === 1 ? fields : null;
};

const countByStatus = (filter: Filter<Appointment>) =>
  appointmentsCollection
    .aggregate<{ _id: string; count: number }>([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray();

/** Sum of amounts actually paid (refund cases included: the money was taken). */
const totalPaid = async (filter: Filter<Appointment>) => {
  const [row] = await appointmentsCollection
    .aggregate<{ total: number }>([
      { $match: { ...filter, paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$total' } } },
    ])
    .toArray();
  return row?.total ?? 0;
};

/** Earlier visits of one patient with one doctor, newest first. */
const findHistory = (doctorId: ObjectId, patientId: string, before: { id: ObjectId; date: string }) =>
  appointmentsCollection
    .find({ doctorId, patientId, _id: { $ne: before.id }, date: { $lte: before.date }, status: { $ne: 'pending' } })
    .sort({ date: -1, startTime: -1 })
    .limit(10)
    .toArray();

const findPage = (filter: Filter<Appointment>, skip: number, limit: number, oldestFirst = false) =>
  appointmentsCollection
    .find(filter)
    .sort(oldestFirst ? { startTime: 1, _id: 1 } : { date: -1, startTime: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

const count = (filter: Filter<Appointment>) => appointmentsCollection.countDocuments(filter);

/** Which unique index a duplicate-key error came from. */
function duplicateKey(err: unknown): 'slot' | 'ref' | null {
  if (typeof err !== 'object' || err === null || (err as { code?: number }).code !== 11000) return null;
  const pattern = (err as { keyPattern?: Record<string, number> }).keyPattern ?? {};
  return 'ref' in pattern ? 'ref' : 'slot';
}

export default {
  insert,
  findById,
  findHolder,
  findHoldersForSlots,
  releaseExpiredHolds,
  extendHold,
  cancelPending,
  countByStatus,
  totalPaid,
  update,
  findPage,
  findHistory,
  count,
  duplicateKey,
};
