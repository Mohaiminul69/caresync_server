import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validate.ts';
import profileService from './profile.service.ts';

const updateSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.').optional(),
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+?880|0)1[3-9]\d{8}$/, 'Enter a Bangladeshi mobile number, e.g. 01712345678.')
      .or(z.literal(''))
      .optional(),
    bio: z.string().trim().max(600, 'Keep your bio under 600 characters.').optional(),
    image: z
      .url({ protocol: /^https?$/, error: 'Use an image link that starts with http:// or https://.' })
      .max(500)
      .nullable()
      .optional(),
  })
  .strict();

const avatarSchema = z.object({ image: z.string({ error: 'Choose an image.' }).max(3_000_000) }).strict();

const get = async (req: Request, res: Response) => {
  res.json({ data: await profileService.get(req.user!) });
};

const update = async (req: Request, res: Response) => {
  res.json({ data: await profileService.update(req.user!, parse(updateSchema, req.body ?? {})) });
};

const uploadAvatar = async (req: Request, res: Response) => {
  const { image } = parse(avatarSchema, req.body ?? {});
  res.json({ data: await profileService.uploadAvatar(image) });
};

export default { get, update, uploadAvatar };
