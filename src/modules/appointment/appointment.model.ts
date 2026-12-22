import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';
import type { ConsultMode } from '../doctor/doctor.model.ts';

export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'in-progress', 'completed', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const PLATFORM_FEE = 50;
/** How long an unpaid booking holds its slot. */
export const HOLD_MINUTES = 10;

export interface Medicine {
  name: string;
  /** e.g. "1 + 0 + 1" */
  dose: string;
  /** e.g. "After meal" */
  when: string;
  duration: string;
}

export interface Prescription {
  diagnosis: string;
  medicines: Medicine[];
  advice: string;
  followUpDate: string | null;
  /** Null while it is a draft; patients only see issued prescriptions. */
  issuedAt: Date | null;
  updatedAt: Date;
}

export interface Appointment {
  _id?: ObjectId;
  /** Human booking reference, e.g. CS-2412-0473. */
  ref: string;
  doctorId: ObjectId;
  slotId: ObjectId;
  patientId: string;
  patientName: string;
  patientEmail: string;
  doctorName: string;
  doctorSlug: string;
  /** Department slug of the doctor, e.g. "cardiology". */
  department: string;
  clinic: { name: string; address: string };
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultMode;
  reason: string;
  fee: number;
  platformFee: number;
  total: number;
  status: AppointmentStatus;
  paymentStatus: 'unpaid' | 'paid';
  /**
   * True while this booking occupies its slot (pending hold, confirmed or done).
   * A unique index on doctor + date + start time covers only these, so a slot
   * can never be held twice; cancelling sets it to false and frees the slot.
   */
  holdsSlot: boolean;
  /** Unpaid pending bookings stop holding the slot after this time. */
  holdExpiresAt: Date | null;
  cancelReason?: string;
  /** SSLCommerz transaction id of the payment that confirmed this booking. */
  transactionId?: string | null;
  paidAt?: Date | null;
  /** Set by the doctor when the patient shows up (or joins the call). */
  attended?: boolean;
  prescription?: Prescription;
  /** Consultation notes, private to the doctor. */
  doctorNotes?: string;
  /** Demo data from npm run seed:appointments. */
  seeded?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const appointmentsCollection = db.collection<Appointment>('appointments');
