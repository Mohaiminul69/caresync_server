import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

/** A doctor a patient bookmarked. One document per patient and doctor. */
export interface SavedDoctor {
  _id?: ObjectId;
  userId: string;
  doctorId: ObjectId;
  createdAt: Date;
}

export const savedDoctorsCollection = db.collection<SavedDoctor>('saved_doctors');
