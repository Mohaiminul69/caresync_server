import type { Filter, ObjectId, Sort } from 'mongodb';
import { reviewsCollection } from '../review/review.model.ts';
import { doctorsCollection, type Doctor } from './doctor.model.ts';

const findPage = (filter: Filter<Doctor>, sort: Sort, skip: number, limit: number) =>
  doctorsCollection.find(filter).sort(sort).skip(skip).limit(limit).toArray();

const count = (filter: Filter<Doctor>) => doctorsCollection.countDocuments(filter);

const findBySlug = (slug: string) => doctorsCollection.findOne({ slug });

const findById = (id: ObjectId) => doctorsCollection.findOne({ _id: id });

/** The doctor profile owned by a logged-in operator. */
const findByUserId = (userId: string) => doctorsCollection.findOne({ userId });

/** Number of reviews per star rating for one doctor. */
const ratingBreakdown = (doctorId: ObjectId) =>
  reviewsCollection
    .aggregate<{ _id: number; count: number }>([
      { $match: { doctorId } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ])
    .toArray();

const latestReviews = (doctorId: ObjectId, limit: number) =>
  reviewsCollection.find({ doctorId }).sort({ createdAt: -1 }).limit(limit).toArray();

export default { findPage, count, findBySlug, findById, findByUserId, ratingBreakdown, latestReviews };
