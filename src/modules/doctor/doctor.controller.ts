import type { Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../../lib/http-error.ts';
import { dhakaNow } from '../../lib/time.ts';
import { parse } from '../../lib/validate.ts';
import { rangeSchema } from '../slot/slot.controller.ts';
import slotService, { getOwnDoctor } from '../slot/slot.service.ts';
import { toPublicDoctor } from './doctor.presenter.ts';
import { CONSULT_MODES, type ConsultMode, type Doctor } from './doctor.model.ts';
import doctorService, { DOCTOR_SORTS } from './doctor.service.ts';

// GET forms send empty strings for untouched fields: treat them as missing.
const blank = (v: unknown) => (v === '' ? undefined : v);

/** Accepts ?city=Dhaka&city=Sylhet or ?city=Dhaka,Sylhet. */
const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    (Array.isArray(v) ? v : (v ?? '').split(','))
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10)
  );

const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const fee = z.preprocess(blank, z.coerce.number().int().min(0).max(100_000).optional());

const searchSchema = z
  .object({
    search: text(80),
    department: text(40),
    location: text(60),
    city: list,
    mode: list.transform((m) =>
      m.filter((x): x is ConsultMode => (CONSULT_MODES as readonly string[]).includes(x))
    ),
    minFee: fee,
    maxFee: fee,
    sort: z.preprocess(blank, z.enum(DOCTOR_SORTS).default('rating')),
    page: z.preprocess(blank, z.coerce.number().int().min(1).max(1000).default(1)),
    limit: z.preprocess(blank, z.coerce.number().int().min(1).max(24).default(9)),
  })
  .refine((q) => q.minFee === undefined || q.maxFee === undefined || q.minFee <= q.maxFee, {
    message: 'Minimum fee cannot be higher than maximum fee.',
  });

const search = async (req: Request, res: Response) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) {
    throw new HttpError(400, 'INVALID_QUERY', parsed.error.issues[0]?.message ?? 'Invalid search.');
  }
  const { city, mode, ...rest } = parsed.data;
  res.json(await doctorService.search({ ...rest, cities: city, modes: mode }));
};

function slugParam(req: Request<{ slug: string }>) {
  const slug = req.params.slug.toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    throw new HttpError(404, 'DOCTOR_NOT_FOUND', 'This doctor could not be found.');
  }
  return slug;
}

const getBySlug = async (req: Request<{ slug: string }>, res: Response) => {
  res.json(await doctorService.getBySlug(slugParam(req)));
};

/** Public: a verified doctor's bookable slots for the next few days. */
const availability = async (req: Request<{ slug: string }>, res: Response) => {
  const { from = dhakaNow().date, days } = parse(rangeSchema, req.query);
  const doctor = await doctorService.getVerified(slugParam(req));
  res.json({ data: await slotService.availability(doctor, from, Math.min(days, 14)) });
};

/** The logged-in doctor's own profile, whatever its status. */
const ownView = (doctor: Doctor) => ({
  ...toPublicDoctor(doctor),
  status: doctor.status,
  statusNote: doctor.statusNote ?? '',
  documents: doctor.documents ?? [],
});

const me = async (req: Request, res: Response) => {
  res.json({ data: ownView(await getOwnDoctor(req.user!.id)) });
};

const str = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max);
const documentsSchema = z
  .array(
    z.object({
      label: str(2, 60, 'Name each document, e.g. "BMDC registration".'),
      url: z.url({ protocol: /^https?$/, message: 'Each document needs a valid http(s) link.' }).max(500),
    })
  )
  .min(1, 'Add your BMDC registration document.')
  .max(6, 'Up to 6 documents.');

const applySchema = z
  .object({
    department: str(2, 40, 'Pick a department.'),
    specialty: str(3, 60, 'Add your specialty, e.g. Cardiologist.'),
    degrees: str(4, 200, 'List your degrees.'),
    bmdcReg: z.string().trim().regex(/^[AD]-\d{4,6}$/, 'BMDC registration looks like A-12345.'),
    experienceYears: z.coerce.number().int().min(0).max(60),
    city: str(2, 40, 'Add your city.'),
    area: str(2, 60, 'Add your area.'),
    clinicName: str(3, 100, 'Add your clinic or hospital.'),
    clinicAddress: str(5, 200, 'Add the clinic address.'),
    fee: z.coerce.number().int().min(100, 'Fee must be at least ৳100.').max(20000),
    modes: z.array(z.enum(CONSULT_MODES)).min(1, 'Pick at least one consultation mode.').transform((m) => [...new Set(m)]),
    bio: str(20, 1000, 'Write a short bio (at least 20 characters).'),
    documents: documentsSchema,
  })
  .strict();

const apply = async (req: Request, res: Response) => {
  const doctor = await doctorService.apply(req.user!, parse(applySchema, req.body ?? {}));
  res.status(201).json({ data: ownView(doctor) });
};

const updateDocuments = async (req: Request, res: Response) => {
  const { documents } = parse(z.object({ documents: documentsSchema }).strict(), req.body ?? {});
  const doctor = await doctorService.updateDocuments(await getOwnDoctor(req.user!.id), documents);
  res.json({ data: ownView(doctor) });
};

export default { search, getBySlug, availability, me, apply, updateDocuments };
