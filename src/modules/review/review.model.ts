import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export interface Review {
  _id?: ObjectId;
  doctorId: ObjectId;
  patientName: string;
  rating: number;
  comment: string;
  mode: 'in-person' | 'online';
  createdAt: Date;
}

export const reviewsCollection = db.collection<Review>('reviews');
