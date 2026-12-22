import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validate.ts';
import { APPOINTMENT_STATUSES } from './appointment.model.ts';
import appointmentService from './appointment.service.ts';

const createSchema = z
  .object({
    slotId: z.string().regex(/^[a-f0-9]{24}$/i, 'Pick a slot to book.'),
    reason: z.string().trim().max(300, 'Keep the reason under 300 characters.').default(''),
  })
  .strict();

const listSchema = z.object({
  // One status or several, comma separated: ?status=pending,confirmed
  status: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((s) => s.trim()) : []))
    .pipe(z.array(z.enum(APPOINTMENT_STATUSES)).max(5)),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const create = async (req: Request, res: Response) => {
  const input = parse(createSchema, req.body ?? {});
  res.status(201).json({ data: await appointmentService.create(req.user!, input) });
};

const list = async (req: Request, res: Response) => {
  const { status, ...rest } = parse(listSchema, req.query);
  res.json(await appointmentService.list(req.user!, { ...rest, statuses: status }));
};

const stats = async (req: Request, res: Response) => {
  res.json({ data: await appointmentService.stats(req.user!) });
};

const cancel = async (req: Request<{ id: string }>, res: Response) => {
  res.json({ data: await appointmentService.cancel(req.user!, req.params.id) });
};

const getById = async (req: Request<{ id: string }>, res: Response) => {
  res.json({ data: await appointmentService.getById(req.user!, req.params.id) });
};

export default { create, list, getById, stats, cancel };
