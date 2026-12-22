import type { Request, Response } from 'express';
import { z } from 'zod';
import { DATE_RE } from '../../lib/time.ts';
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
  date: z.string().regex(DATE_RE, 'Use a YYYY-MM-DD date.').optional(),
  // Booking ref, patient or doctor name.
  search: z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().max(60).optional()),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const statusSchema = z.object({ status: z.enum(['confirmed', 'in-progress', 'completed']) }).strict();
const attendanceSchema = z.object({ attended: z.boolean() }).strict();
const text = (max: number) => z.string().trim().max(max);
const prescriptionSchema = z
  .object({
    diagnosis: text(200).default(''),
    medicines: z
      .array(
        z.object({
          name: text(80).min(1, 'Each medicine needs a name.'),
          dose: text(40).default(''),
          when: text(40).default(''),
          duration: text(40).default(''),
        })
      )
      .max(15, 'Up to 15 medicines.')
      .default([]),
    advice: text(1000).default(''),
    followUpDate: z.string().regex(DATE_RE, 'Use a YYYY-MM-DD date.').nullable().default(null),
    notes: text(2000).default(''),
    issue: z.boolean().default(false),
  })
  .strict();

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

const updateStatus = async (req: Request<{ id: string }>, res: Response) => {
  const { status } = parse(statusSchema, req.body ?? {});
  res.json({ data: await appointmentService.updateStatus(req.user!, req.params.id, status) });
};

const setAttendance = async (req: Request<{ id: string }>, res: Response) => {
  const { attended } = parse(attendanceSchema, req.body ?? {});
  res.json({ data: await appointmentService.setAttendance(req.user!, req.params.id, attended) });
};

const savePrescription = async (req: Request<{ id: string }>, res: Response) => {
  const input = parse(prescriptionSchema, req.body ?? {});
  res.json({ data: await appointmentService.savePrescription(req.user!, req.params.id, input) });
};

const history = async (req: Request<{ id: string }>, res: Response) => {
  res.json({ data: await appointmentService.history(req.user!, req.params.id) });
};

export default { create, list, getById, stats, cancel, updateStatus, setAttendance, savePrescription, history };
