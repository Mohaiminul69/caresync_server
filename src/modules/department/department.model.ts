import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export interface Department {
  _id?: ObjectId;
  slug: string;
  name: string;
  blurb: string;
}

export const departmentsCollection = db.collection<Department>('departments');
