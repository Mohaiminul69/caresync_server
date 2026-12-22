import type { ObjectId } from 'mongodb';
import { db } from '../../config/db.ts';

export const CONSULT_MODES = ['in-person', 'online'] as const;
export type ConsultMode = (typeof CONSULT_MODES)[number];

export const DOCTOR_STATUSES = ['pending', 'verified', 'rejected', 'suspended'] as const;
export type DoctorStatus = (typeof DOCTOR_STATUSES)[number];

export interface DoctorDocument {
  label: string;
  url: string;
}

export interface Doctor {
  _id?: ObjectId;
  /** Better Auth user id of the operator who owns this profile. */
  userId: string;
  slug: string;
  name: string;
  email: string;
  image: string | null;
  /** Department slug, e.g. "cardiology". */
  department: string;
  specialty: string;
  focus: string;
  degrees: string;
  bmdcReg: string;
  experienceYears: number;
  patientsCount: number;
  /** Kept in step with the reviews collection. */
  rating: number;
  reviewCount: number;
  city: string;
  area: string;
  clinic: { name: string; address: string };
  schedule: string;
  fee: number;
  followUpFee: number;
  modes: ConsultMode[];
  bio: string;
  expertise: string[];
  experience: { role: string; place: string; period: string }[];
  languages: string[];
  status: DoctorStatus;
  /** Admin's reason when rejecting or suspending. */
  statusNote?: string;
  reviewedAt?: Date | null;
  /** Licence and degree documents the doctor submitted for verification. */
  documents?: DoctorDocument[];
  topRated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const doctorsCollection = db.collection<Doctor>('doctors');
