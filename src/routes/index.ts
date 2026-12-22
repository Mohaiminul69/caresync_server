import { Router } from 'express';
import { db } from '../config/db.ts';
import { HttpError } from '../lib/http-error.ts';
import { requireAuth } from '../middlewares/auth.ts';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await db.command({ ping: 1 });
  } catch (err) {
    // Shows the real cause (bad auth, wrong host, blocked IP) in the server logs.
    console.error('MongoDB health check failed:', err);
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database is not reachable.');
  }
  res.json({ status: 'ok' });
});

router.get('/me', requireAuth(), (req, res) => {
  res.json({ user: req.user });
});

export default router;
