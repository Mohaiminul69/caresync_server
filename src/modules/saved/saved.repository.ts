import type { ObjectId } from 'mongodb';
import { doctorsCollection } from '../doctor/doctor.model.ts';
import { savedDoctorsCollection } from './saved.model.ts';

const listIds = async (userId: string) =>
  (await savedDoctorsCollection.find({ userId }, { projection: { doctorId: 1 } }).toArray()).map((s) => s.doctorId);

/** Saved doctors, newest first. Doctors no longer verified drop out. */
const listDoctors = async (userId: string) => {
  const saved = await savedDoctorsCollection.find({ userId }).sort({ createdAt: -1 }).limit(100).toArray();
  const doctors = await doctorsCollection
    .find({ _id: { $in: saved.map((s) => s.doctorId) }, status: 'verified' })
    .toArray();
  const byId = new Map(doctors.map((d) => [d._id.toHexString(), d]));
  return saved.flatMap((s) => byId.get(s.doctorId.toHexString()) ?? []);
};

const add = (userId: string, doctorId: ObjectId) =>
  savedDoctorsCollection.updateOne(
    { userId, doctorId },
    { $setOnInsert: { userId, doctorId, createdAt: new Date() } },
    { upsert: true }
  );

const remove = (userId: string, doctorId: ObjectId) => savedDoctorsCollection.deleteOne({ userId, doctorId });

export default { listIds, listDoctors, add, remove };
