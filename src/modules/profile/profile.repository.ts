import { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

/** Better Auth's own user collection; profile fields live on the account. */
const users = db.collection('user');

const findById = (id: string) =>
  users.findOne(
    { _id: new ObjectId(id) },
    { projection: { name: 1, email: 1, image: 1, role: 1, phone: 1, bio: 1, createdAt: 1 } }
  );

const update = (id: string, fields: object) =>
  users.updateOne({ _id: new ObjectId(id) }, { $set: { ...fields, updatedAt: new Date() } });

export default { findById, update };
