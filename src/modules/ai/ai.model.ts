import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export const URGENCIES = ['emergency', 'urgent', 'soon', 'routine'] as const;
export type Urgency = (typeof URGENCIES)[number];

export interface Triage {
  department: string;
  urgency: Urgency;
  /** e.g. "Within 24–48 hours" */
  howSoon: string;
  summary: string;
  redFlags: string[];
  selfCare: string[];
  mode: 'online' | 'in-person' | 'either';
}

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
  triage?: Triage | null;
  createdAt: Date;
}

export interface AiChat {
  _id?: ObjectId;
  userId: string;
  /** First words of the first message, for the "Recent chats" list. */
  title: string;
  messages: AiMessage[];
  createdAt: Date;
  updatedAt: Date;
}

/** One row per model call, for the per-user hourly limit (TTL index removes old rows). */
export interface AiUsage {
  userId: string;
  createdAt: Date;
}

export const aiChatsCollection = db.collection<AiChat>('ai_chats');
export const aiUsageCollection = db.collection<AiUsage>('ai_usage');
