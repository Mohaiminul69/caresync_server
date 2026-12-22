import { randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import type { Ticket, TicketCategory, TicketStatus } from './ticket.model.ts';
import ticketRepository from './ticket.repository.ts';

export interface TicketInput {
  name: string;
  email: string;
  phone: string;
  category: TicketCategory;
  subject: string;
  message: string;
}

/** Stops one address from flooding the support inbox. */
const HOURLY_LIMIT = 5;

const toView = (t: Ticket) => ({
  id: t._id!.toHexString(),
  ref: t.ref,
  name: t.name,
  email: t.email,
  phone: t.phone,
  category: t.category,
  subject: t.subject,
  message: t.message,
  status: t.status,
  createdAt: t.createdAt,
  resolvedAt: t.resolvedAt,
});

const create = async (input: TicketInput, user: AuthUser | undefined) => {
  const email = input.email.toLowerCase();
  const recent = await ticketRepository.countSince(email, new Date(Date.now() - 60 * 60 * 1000));
  if (recent >= HOURLY_LIMIT) {
    throw new HttpError(429, 'TOO_MANY_TICKETS', 'You have sent several messages already. Please wait an hour or call our hotline.');
  }
  const ticket = await ticketRepository.insert({
    ...input,
    email,
    ref: `TKT-${randomBytes(3).toString('hex').toUpperCase()}`,
    status: 'open',
    userId: user?.id ?? null,
    createdAt: new Date(),
    resolvedAt: null,
  });
  return { ref: ticket.ref, createdAt: ticket.createdAt };
};

const list = async (status: TicketStatus | undefined, page: number, limit: number) => {
  const filter = status ? { status } : {};
  const [tickets, total, open] = await Promise.all([
    ticketRepository.findPage(filter, (page - 1) * limit, limit),
    ticketRepository.count(filter),
    ticketRepository.count({ status: 'open' }),
  ]);
  return {
    data: tickets.map(toView),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), open },
  };
};

const setStatus = async (id: string, status: TicketStatus) => {
  if (!ObjectId.isValid(id)) throw new HttpError(404, 'TICKET_NOT_FOUND', 'Ticket not found.');
  const ticket = await ticketRepository.setStatus(new ObjectId(id), status);
  if (!ticket) throw new HttpError(404, 'TICKET_NOT_FOUND', 'Ticket not found.');
  return toView(ticket);
};

export default { create, list, setStatus };
