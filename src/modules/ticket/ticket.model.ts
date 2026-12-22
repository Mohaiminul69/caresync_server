import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export const TICKET_CATEGORIES = ['appointment', 'payment', 'doctor', 'technical', 'other'] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_STATUSES = ['open', 'resolved'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface Ticket {
  _id?: ObjectId;
  /** Short reference shown to the sender, e.g. "TKT-4F2A9C". */
  ref: string;
  name: string;
  email: string;
  phone: string;
  category: TicketCategory;
  subject: string;
  message: string;
  status: TicketStatus;
  /** Set when the sender was signed in. */
  userId: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
}

export const ticketsCollection = db.collection<Ticket>('tickets');
