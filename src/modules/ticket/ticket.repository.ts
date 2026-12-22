import type { Filter, ObjectId } from 'mongodb';
import { ticketsCollection, type Ticket, type TicketStatus } from './ticket.model.ts';

const insert = async (ticket: Ticket) => {
  const { insertedId } = await ticketsCollection.insertOne(ticket);
  return { ...ticket, _id: insertedId };
};

const countSince = (email: string, since: Date) =>
  ticketsCollection.countDocuments({ email, createdAt: { $gte: since } });

const findPage = (filter: Filter<Ticket>, skip: number, limit: number) =>
  ticketsCollection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray();

const count = (filter: Filter<Ticket>) => ticketsCollection.countDocuments(filter);

const setStatus = (id: ObjectId, status: TicketStatus) =>
  ticketsCollection.findOneAndUpdate(
    { _id: id },
    { $set: { status, resolvedAt: status === 'resolved' ? new Date() : null } },
    { returnDocument: 'after' }
  );

export default { insert, countSince, findPage, count, setStatus };
