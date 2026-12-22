import { Router } from 'express';
import { db } from '../config/db.ts';
import { HttpError } from '../lib/http-error.ts';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await db.command({ ping: 1 });
  } catch {
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database is not reachable.');
  }
  res.json({ status: 'ok' });
});

export default router;
