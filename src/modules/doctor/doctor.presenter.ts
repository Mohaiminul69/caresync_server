import type { Review } from '../review/review.model.ts';
import type { Doctor } from './doctor.model.ts';

/** Public shape of a doctor: no email, owner id or moderation fields. */
export function toPublicDoctor(d: Doctor) {
  return {
    id: d._id!.toHexString(),
    slug: d.slug,
    name: d.name,
    image: d.image,
    department: d.department,
    specialty: d.specialty,
    focus: d.focus,
    degrees: d.degrees,
    bmdcReg: d.bmdcReg,
    experienceYears: d.experienceYears,
    patientsCount: d.patientsCount,
    rating: d.rating,
    reviewCount: d.reviewCount,
    city: d.city,
    area: d.area,
    clinic: d.clinic,
    schedule: d.schedule,
    fee: d.fee,
    followUpFee: d.followUpFee,
    modes: d.modes,
    bio: d.bio,
    expertise: d.expertise,
    experience: d.experience,
    languages: d.languages,
    topRated: d.topRated,
  };
}

export function toPublicReview(r: Review) {
  return {
    id: r._id!.toHexString(),
    patientName: r.patientName,
    rating: r.rating,
    comment: r.comment,
    mode: r.mode,
    createdAt: r.createdAt,
  };
}
