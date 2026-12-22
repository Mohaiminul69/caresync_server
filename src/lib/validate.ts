import type { z } from 'zod';
import { HttpError } from './http-error.ts';

/** Parses input with a zod schema, or throws a 400 with the first problem. */
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid request.');
  }
  return parsed.data;
}
