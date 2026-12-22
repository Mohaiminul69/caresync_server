import type { Filter, Sort } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import type { ConsultMode, Doctor } from './doctor.model.ts';
import { toPublicDoctor, toPublicReview } from './doctor.presenter.ts';
import doctorRepository from './doctor.repository.ts';

export const DOCTOR_SORTS = ['rating', 'fee_asc', 'fee_desc', 'experience'] as const;
export type DoctorSort = (typeof DOCTOR_SORTS)[number];

// _id last keeps the order stable, so pages never repeat or skip doctors.
const SORTS: Record<DoctorSort, Sort> = {
  rating: { rating: -1, reviewCount: -1, _id: 1 },
  fee_asc: { fee: 1, _id: 1 },
  fee_desc: { fee: -1, _id: 1 },
  experience: { experienceYears: -1, _id: 1 },
};

export interface DoctorSearch {
  search?: string;
  department?: string;
  location?: string;
  cities: string[];
  modes: ConsultMode[];
  minFee?: number;
  maxFee?: number;
  sort: DoctorSort;
  page: number;
  limit: number;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildFilter(q: DoctorSearch): Filter<Doctor> {
  const and: Filter<Doctor>[] = [{ status: 'verified' }];

  if (q.department) and.push({ department: q.department });
  if (q.cities.length > 0) and.push({ city: { $in: q.cities } });
  // Both modes ticked (or none) means no mode filter.
  if (q.modes.length === 1) and.push({ modes: q.modes[0] });

  if (q.minFee !== undefined || q.maxFee !== undefined) {
    and.push({
      fee: {
        ...(q.minFee !== undefined && { $gte: q.minFee }),
        ...(q.maxFee !== undefined && { $lte: q.maxFee }),
      },
    });
  }

  if (q.location) {
    const rx = new RegExp(escapeRegex(q.location), 'i');
    and.push({ $or: [{ city: rx }, { area: rx }] });
  }

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({
      $or: [{ name: rx }, { specialty: rx }, { focus: rx }, { expertise: rx }],
    });
  }

  return { $and: and };
}

const search = async (q: DoctorSearch) => {
  const filter = buildFilter(q);
  const skip = (q.page - 1) * q.limit;
  const [doctors, total] = await Promise.all([
    doctorRepository.findPage(filter, SORTS[q.sort], skip, q.limit),
    doctorRepository.count(filter),
  ]);

  return {
    data: doctors.map(toPublicDoctor),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
};

/** A doctor patients can see and book; 404 for pending, rejected or suspended. */
const getVerified = async (slug: string) => {
  const doctor = await doctorRepository.findBySlug(slug);
  if (!doctor || doctor.status !== 'verified') {
    throw new HttpError(404, 'DOCTOR_NOT_FOUND', 'This doctor could not be found.');
  }
  return doctor;
};

const getBySlug = async (slug: string) => {
  const doctor = await getVerified(slug);

  const [breakdown, latest] = await Promise.all([
    doctorRepository.ratingBreakdown(doctor._id!),
    doctorRepository.latestReviews(doctor._id!, 5),
  ]);
  const stars = Object.fromEntries([5, 4, 3, 2, 1].map((s) => [s, 0])) as Record<number, number>;
  for (const b of breakdown) stars[b._id] = b.count;

  return {
    doctor: toPublicDoctor(doctor),
    reviews: { breakdown: stars, latest: latest.map(toPublicReview) },
  };
};

export default { search, getBySlug, getVerified };
