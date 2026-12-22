import { Router } from 'express';
import { db } from '../config/db.ts';
import { HttpError } from '../lib/http-error.ts';
import { requireAuth } from '../middlewares/auth.ts';
import { departmentRouter } from '../modules/department/department.routes.ts';
import { doctorRouter } from '../modules/doctor/doctor.routes.ts';
import { aiRouter } from '../modules/ai/ai.routes.ts';
import { adminRouter } from '../modules/admin/admin.routes.ts';
import { analyticsRouter } from '../modules/analytics/analytics.routes.ts';
import { appointmentRouter } from '../modules/appointment/appointment.routes.ts';
import { paymentRouter } from '../modules/payment/payment.routes.ts';
import { profileRouter } from '../modules/profile/profile.routes.ts';
import { savedRouter } from '../modules/saved/saved.routes.ts';
import { ticketRouter } from '../modules/ticket/ticket.routes.ts';
import { slotRouter } from '../modules/slot/slot.routes.ts';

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

router.use('/departments', departmentRouter);
router.use('/doctors', doctorRouter);
router.use('/slots', slotRouter);
router.use('/appointments', appointmentRouter);
router.use('/analytics', analyticsRouter);
router.use('/admin', adminRouter);
router.use('/ai', aiRouter);
router.use('/payments', paymentRouter);
router.use('/tickets', ticketRouter);
router.use('/profile', profileRouter);
router.use('/saved-doctors', savedRouter);

export default router;
