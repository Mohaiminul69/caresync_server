import type { Request, Response } from 'express';
import { z } from 'zod';
import { addDays, DATE_RE, dhakaNow, TIME_RE } from '../../lib/time.ts';
import { parse } from '../../lib/validate.ts';
import { CONSULT_MODES } from '../doctor/doctor.model.ts';
import slotService from './slot.service.ts';

const createSchema = z
  .object({
    date: z.string().regex(DATE_RE, 'Pick a valid date.'),
    startTime: z.string().regex(TIME_RE, 'Pick a valid start time.'),
    endTime: z.string().regex(TIME_RE, 'Pick a valid end time.'),
    fee: z.coerce.number().int('Fee must be a whole number.').min(100, 'Fee must be at least ৳100.').max(20_000, 'Fee cannot be more than ৳20,000.'),
    mode: z.enum(CONSULT_MODES, 'Choose in-person or online.'),
  })
  .strict()
  .refine((s) => s.endTime > s.startTime, { message: 'End time must be after the start time.' });

export const rangeSchema = z.object({
  from: z.string().regex(DATE_RE).optional(),
  days: z.coerce.number().int().min(1).max(62).default(14),
});

const listMine = async (req: Request, res: Response) => {
  const { from = dhakaNow().date, days } = parse(rangeSchema, req.query);
  res.json({ data: await slotService.listMine(req.user!.id, from, addDays(from, days - 1)) });
};

const create = async (req: Request, res: Response) => {
  const input = parse(createSchema, req.body ?? {});
  res.status(201).json({ data: await slotService.create(req.user!.id, input) });
};

const remove = async (req: Request<{ id: string }>, res: Response) => {
  await slotService.remove(req.user!.id, req.params.id);
  res.status(204).end();
};

export default { listMine, create, remove };
