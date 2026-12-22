import type { Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../../lib/http-error.ts';
import { dhakaNow } from '../../lib/time.ts';
import { parse } from '../../lib/validate.ts';
import { rangeSchema } from '../slot/slot.controller.ts';
import slotService, { getOwnDoctor } from '../slot/slot.service.ts';
import { toPublicDoctor } from './doctor.presenter.ts';
import { CONSULT_MODES, type ConsultMode } from './doctor.model.ts';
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
const me = async (req: Request, res: Response) => {
  const doctor = await getOwnDoctor(req.user!.id);
  res.json({ data: { ...toPublicDoctor(doctor), status: doctor.status } });
};

export default { search, getBySlug, availability, me };
