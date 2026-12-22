import type { Request, Response } from 'express';
import { z } from 'zod';
import { ROLES } from '../../lib/auth.ts';
import { parse } from '../../lib/validate.ts';
import { DOCTOR_STATUSES } from '../doctor/doctor.model.ts';
import adminService, { PAYMENT_FILTERS, PERIODS } from './admin.service.ts';

const paging = { page: z.coerce.number().int().min(1).max(1000).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) };
const blankToUndefined = (v: unknown) => (v === '' ? undefined : v);

const overview = async (req: Request, res: Response) => {
  const { period } = parse(z.object({ period: z.enum(PERIODS).default('6m') }), req.query);
  res.json({ data: await adminService.overview(period) });
};

const doctors = async (req: Request, res: Response) => {
  const q = parse(z.object({ status: z.enum(DOCTOR_STATUSES).default('pending'), ...paging }), req.query);
  res.json(await adminService.doctors(q));
};

const setDoctorStatus = async (req: Request<{ id: string }>, res: Response) => {
  const { status, note } = parse(
    z.object({ status: z.enum(DOCTOR_STATUSES), note: z.string().trim().max(300).default('') }).strict(),
    req.body ?? {}
  );
  res.json({ data: await adminService.setDoctorStatus(req.params.id, status, note) });
};

const setBadge = async (req: Request<{ id: string }>, res: Response) => {
  const { topRated } = parse(z.object({ topRated: z.boolean() }).strict(), req.body ?? {});
  res.json({ data: await adminService.setBadge(req.params.id, topRated) });
};

const users = async (req: Request, res: Response) => {
  const q = parse(
    z.object({
      search: z.preprocess(blankToUndefined, z.string().trim().max(80).optional()),
      role: z.preprocess(blankToUndefined, z.enum(ROLES).optional()),
      ...paging,
    }),
    req.query
  );
  res.json(await adminService.users(q));
};

const setRole = async (req: Request<{ id: string }>, res: Response) => {
  const { role } = parse(z.object({ role: z.enum(ROLES) }).strict(), req.body ?? {});
  res.json({ data: await adminService.setRole(req.user!, req.params.id, role) });
};

const setSuspended = async (req: Request<{ id: string }>, res: Response) => {
  const { suspended } = parse(z.object({ suspended: z.boolean() }).strict(), req.body ?? {});
  res.json({ data: await adminService.setSuspended(req.user!, req.params.id, suspended) });
};

const departmentSchema = z
  .object({
    name: z.string().trim().min(2, 'Name the department.').max(40),
    blurb: z.string().trim().max(120).default(''),
  })
  .strict();

const createDepartment = async (req: Request, res: Response) => {
  res.status(201).json({ data: await adminService.createDepartment(parse(departmentSchema, req.body ?? {})) });
};

const updateDepartment = async (req: Request<{ slug: string }>, res: Response) => {
  res.json({ data: await adminService.updateDepartment(req.params.slug, parse(departmentSchema, req.body ?? {})) });
};

const deleteDepartment = async (req: Request<{ slug: string }>, res: Response) => {
  await adminService.deleteDepartment(req.params.slug);
  res.status(204).end();
};

const paymentQuery = z.object({ filter: z.enum(PAYMENT_FILTERS).default('all'), ...paging });

const payments = async (req: Request, res: Response) => {
  res.json(await adminService.payments(parse(paymentQuery, req.query)));
};

const exportPayments = async (req: Request, res: Response) => {
  const { filter } = parse(paymentQuery, req.query);
  res
    .type('text/csv; charset=utf-8')
    .attachment(`caresync-transactions-${filter}.csv`)
    .send(`\uFEFF${await adminService.paymentsCsv(filter)}`);
};

export default {
  overview,
  doctors,
  setDoctorStatus,
  setBadge,
  users,
  setRole,
  setSuspended,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  payments,
  exportPayments,
};
