import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export const PAYMENT_STATUSES = ['initiated', 'paid', 'failed', 'cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** One SSLCommerz checkout attempt for an appointment. */
export interface Payment {
  _id?: ObjectId;
  /** Our transaction id, sent to SSLCommerz as tran_id. */
  tranId: string;
  appointmentId: ObjectId;
  /** Booking reference of the appointment, e.g. CS-2212-0473. */
  ref: string;
  patientId: string;
  doctorId: ObjectId;
  doctorName: string;
  /** Paid, but the slot went to someone else: the patient is owed a refund. */
  refundDue?: boolean;
  /** Demo data from npm run seed:appointments. */
  seeded?: boolean;
  amount: number;
  currency: 'BDT';
  status: PaymentStatus;
  /** From SSLCommerz validation: e.g. "BKASH-BKash", "VISA-Dutch Bangla". */
  method: string | null;
  valId: string | null;
  bankTranId: string | null;
  failReason: string | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const paymentsCollection = db.collection<Payment>('payments');
