import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';
import type { ConsultMode } from '../doctor/doctor.model.ts';

export interface Slot {
  _id?: ObjectId;
  doctorId: ObjectId;
  /** YYYY-MM-DD, Dhaka time. */
  date: string;
  /** HH:mm, Dhaka time. */
  startTime: string;
  endTime: string;
  fee: number;
  mode: ConsultMode;
  createdAt: Date;
}

/** What a slot looks like to the people viewing it. */
export type SlotState = 'open' | 'held' | 'booked';

export const slotsCollection = db.collection<Slot>('slots');
