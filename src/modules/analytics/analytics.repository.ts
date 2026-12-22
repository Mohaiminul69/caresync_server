import type { ObjectId } from 'mongodb';
import { appointmentsCollection } from '../appointment/appointment.model.ts';
import { reviewsCollection } from '../review/review.model.ts';

/** Paid bookings that were not cancelled count as earned work. */
const EARNING = { paymentStatus: 'paid', status: { $in: ['confirmed', 'in-progress', 'completed'] } } as const;

/** C1: appointments and revenue (doctor's fee, without the platform fee) per month. */
const monthlyEarnings = (doctorId: ObjectId) =>
  appointmentsCollection
    .aggregate<{ month: string; appointments: number; revenue: number }>([
      { $match: { doctorId, ...EARNING } },
      {
        $group: {
          _id: { $substrBytes: ['$date', 0, 7] },
          appointments: { $sum: 1 },
          revenue: { $sum: '$fee' },
        },
      },
      { $project: { _id: 0, month: '$_id', appointments: 1, revenue: 1 } },
      { $sort: { month: 1 } },
    ])
    .toArray();

/** C1: average rating and how many ratings. */
const rating = async (doctorId: ObjectId) => {
  const [row] = await reviewsCollection
    .aggregate<{ average: number; count: number }>([
      { $match: { doctorId } },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
      { $project: { _id: 0, average: { $round: ['$average', 1] }, count: 1 } },
    ])
    .toArray();
  return row ?? { average: 0, count: 0 };
};

/** Today's paid patients by status. */
const dayCounts = (doctorId: ObjectId, date: string) =>
  appointmentsCollection
    .aggregate<{ status: string; count: number }>([
      { $match: { doctorId, date, ...EARNING } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ])
    .toArray();

export default { monthlyEarnings, rating, dayCounts };
