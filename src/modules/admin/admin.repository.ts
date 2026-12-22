import { ObjectId, type Filter } from 'mongodb';
import { db } from '../../config/db.ts';
import { appointmentsCollection } from '../appointment/appointment.model.ts';
import { departmentsCollection, type Department } from '../department/department.model.ts';
import { doctorsCollection, type Doctor, type DoctorStatus } from '../doctor/doctor.model.ts';
import { paymentsCollection, type Payment } from '../payment/payment.model.ts';

export interface UserRecord {
  _id: ObjectId;
  name: string;
  email: string;
  image?: string | null;
  role: string;
  suspended?: boolean;
  createdAt: Date;
}

const users = db.collection<UserRecord>('user');
const sessions = db.collection('session');

/** Money that stayed with the platform: paid and not owed back. */
const KEPT: Filter<Payment> = { status: 'paid', refundDue: { $ne: true } };

// ---- overview
const revenueBetween = async (from: Date, to: Date) => {
  const [row] = await paymentsCollection
    .aggregate<{ revenue: number; count: number }>([
      { $match: { ...KEPT, paidAt: { $gte: from, $lt: to } } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $project: { _id: 0, revenue: 1, count: 1 } },
    ])
    .toArray();
  return row ?? { revenue: 0, count: 0 };
};

const monthlyRevenue = (from: Date) =>
  paymentsCollection
    .aggregate<{ month: string; revenue: number }>([
      { $match: { ...KEPT, paidAt: { $gte: from } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt', timezone: 'Asia/Dhaka' } },
          revenue: { $sum: '$amount' },
        },
      },
      { $project: { _id: 0, month: '$_id', revenue: 1 } },
      { $sort: { month: 1 } },
    ])
    .toArray();

const usersByRole = () =>
  users
    .aggregate<{ role: string; count: number }>([
      { $group: { _id: '$role', count: { $sum: 1 } } },
      { $project: { _id: 0, role: '$_id', count: 1 } },
    ])
    .toArray();

const activeAppointments = () =>
  appointmentsCollection.countDocuments({ status: { $in: ['pending', 'confirmed', 'in-progress'] } });

/** Bookings per department between two YYYY-MM-DD dates (cancelled ones left out). */
const bookingsByDepartment = (from: string, to: string) =>
  appointmentsCollection
    .aggregate<{ department: string; count: number }>([
      { $match: { date: { $gte: from, $lte: to }, status: { $ne: 'cancelled' } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $project: { _id: 0, department: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ])
    .toArray();

// ---- doctors
const doctorPage = (status: DoctorStatus, skip: number, limit: number) =>
  doctorsCollection.find({ status }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray();

const doctorStatusCounts = () =>
  doctorsCollection
    .aggregate<{ status: DoctorStatus; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ])
    .toArray();

const findDoctor = (id: ObjectId) => doctorsCollection.findOne({ _id: id });

const updateDoctor = (id: ObjectId, fields: Partial<Doctor>) =>
  doctorsCollection.updateOne({ _id: id }, { $set: { ...fields, updatedAt: new Date() } });

const doctorsByUserIds = (userIds: string[]) =>
  doctorsCollection
    .find({ userId: { $in: userIds } }, { projection: { userId: 1, status: 1, topRated: 1, slug: 1 } })
    .toArray();

const countDoctorsInDepartment = (slug: string) => doctorsCollection.countDocuments({ department: slug });

// ---- users
const userPage = (filter: Filter<UserRecord>, skip: number, limit: number) =>
  users
    .find(filter, { projection: { name: 1, email: 1, image: 1, role: 1, suspended: 1, createdAt: 1 } })
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();

const countUsers = (filter: Filter<UserRecord>) => users.countDocuments(filter);
const findUser = (id: ObjectId) => users.findOne({ _id: id });
const updateUser = (id: ObjectId, fields: Partial<UserRecord>) =>
  users.updateOne({ _id: id }, { $set: { ...fields, updatedAt: new Date() } });
/** Signs the user out everywhere. */
const endSessions = (userId: ObjectId) => sessions.deleteMany({ userId: { $in: [userId, userId.toHexString()] } });

// ---- departments
const findDepartment = (slug: string) => departmentsCollection.findOne({ slug });
const insertDepartment = (dep: Department) => departmentsCollection.insertOne(dep);
const updateDepartment = (slug: string, fields: Partial<Department>) =>
  departmentsCollection.updateOne({ slug }, { $set: fields });
const deleteDepartment = (slug: string) => departmentsCollection.deleteOne({ slug });

// ---- transactions, with the patient's name from the booking
const paymentRows = (filter: Filter<Payment>, skip: number, limit: number) =>
  paymentsCollection
    .aggregate<Payment & { patientName?: string }>([
      { $match: filter },
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: 'appointments', localField: 'appointmentId', foreignField: '_id', as: 'appointment' } },
      { $set: { patientName: { $first: '$appointment.patientName' } } },
      { $project: { appointment: 0 } },
    ])
    .toArray();

const countPayments = (filter: Filter<Payment>) => paymentsCollection.countDocuments(filter);

export default {
  revenueBetween,
  monthlyRevenue,
  usersByRole,
  activeAppointments,
  bookingsByDepartment,
  doctorPage,
  doctorStatusCounts,
  findDoctor,
  updateDoctor,
  doctorsByUserIds,
  countDoctorsInDepartment,
  userPage,
  countUsers,
  findUser,
  updateUser,
  endSessions,
  findDepartment,
  insertDepartment,
  updateDepartment,
  deleteDepartment,
  paymentRows,
  countPayments,
};
