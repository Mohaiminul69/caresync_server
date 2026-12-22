import type { Filter, ObjectId } from 'mongodb';
import { paymentsCollection, type Payment, type PaymentStatus } from './payment.model.ts';

const insert = async (payment: Payment) => {
  const { insertedId } = await paymentsCollection.insertOne(payment);
  return { ...payment, _id: insertedId };
};

const findByTranId = (tranId: string) => paymentsCollection.findOne({ tranId });

const countForAppointment = (appointmentId: ObjectId) =>
  paymentsCollection.countDocuments({ appointmentId });

/** Moves an unfinished payment to a final state. Never touches a paid one. */
const finish = (tranId: string, status: Exclude<PaymentStatus, 'initiated'>, fields: Partial<Payment> = {}) =>
  paymentsCollection.updateOne(
    { tranId, status: { $nin: ['paid'] } },
    { $set: { ...fields, status, updatedAt: new Date() } }
  );

const markRefundDue = (tranId: string) =>
  paymentsCollection.updateOne({ tranId }, { $set: { refundDue: true, updatedAt: new Date() } });

const findPage = (filter: Filter<Payment>, skip: number, limit: number) =>
  paymentsCollection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray();

const count = (filter: Filter<Payment>) => paymentsCollection.countDocuments(filter);

export default { insert, findByTranId, countForAppointment, finish, markRefundDue, findPage, count };
