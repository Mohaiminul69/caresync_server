import type { ObjectId } from 'mongodb';
import { slotsCollection, type Slot } from './slot.model.ts';

const insert = async (slot: Slot) => {
  const { insertedId } = await slotsCollection.insertOne(slot);
  return { ...slot, _id: insertedId };
};

const findById = (id: ObjectId) => slotsCollection.findOne({ _id: id });

/** Any slot of this doctor that overlaps [start, end) on the date. */
const findOverlap = (doctorId: ObjectId, date: string, start: string, end: string) =>
  slotsCollection.findOne({ doctorId, date, startTime: { $lt: end }, endTime: { $gt: start } });

const findInRange = (doctorId: ObjectId, from: string, to: string) =>
  slotsCollection
    .find({ doctorId, date: { $gte: from, $lte: to } })
    .sort({ date: 1, startTime: 1 })
    .toArray();

const remove = (id: ObjectId) => slotsCollection.deleteOne({ _id: id });

/** Duplicate-key error from the unique doctor + date + start time index. */
const isDuplicate = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;

export default { insert, findById, findOverlap, findInRange, remove, isDuplicate };
