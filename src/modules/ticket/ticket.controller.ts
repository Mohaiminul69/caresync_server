import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validate.ts';
import { TICKET_CATEGORIES, TICKET_STATUSES } from './ticket.model.ts';
import ticketService from './ticket.service.ts';

const createSchema = z
  .object({
    name: z.string({ error: 'Enter your name.' }).trim().min(2, 'Enter your name.').max(80, 'Name is too long.'),
    email: z.email('Enter a valid email address.').max(120),
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+?880|0)1[3-9]\d{8}$/, 'Enter a Bangladeshi mobile number, e.g. 01712345678.')
      .or(z.literal(''))
      .default(''),
    category: z.enum(TICKET_CATEGORIES, { error: 'Choose a topic.' }),
    subject: z.string({ error: 'Add a subject.' }).trim().min(4, 'Add a short subject.').max(120, 'Keep the subject under 120 characters.'),
    message: z.string({ error: 'Write your message.' }).trim().min(20, 'Tell us a little more (at least 20 characters).').max(2000, 'Keep the message under 2,000 characters.'),
  })
  .strict();

const listSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const statusSchema = z.object({ status: z.enum(TICKET_STATUSES) }).strict();

const create = async (req: Request, res: Response) => {
  res.status(201).json({ data: await ticketService.create(parse(createSchema, req.body ?? {}), req.user) });
};

const list = async (req: Request, res: Response) => {
  const q = parse(listSchema, req.query);
  res.json(await ticketService.list(q.status, q.page, q.limit));
};

const setStatus = async (req: Request<{ id: string }>, res: Response) => {
  const { status } = parse(statusSchema, req.body ?? {});
  res.json({ data: await ticketService.setStatus(req.params.id, status) });
};

export default { create, list, setStatus };
