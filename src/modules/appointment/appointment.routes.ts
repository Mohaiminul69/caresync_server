import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth.ts';
import appointmentController from './appointment.controller.ts';

export const appointmentRouter = Router();

// C3: every appointment route needs a valid JWT (401 without one).
appointmentRouter.use(requireAuth());
// Only patients book (403 for doctors and admins).
appointmentRouter.post('/', requireRole('user'), appointmentController.create);
appointmentRouter.get('/', appointmentController.list);
// Before /:id so "stats" is not read as an id.
appointmentRouter.get('/stats', appointmentController.stats);
appointmentRouter.patch('/:id/cancel', requireRole('user'), appointmentController.cancel);
// Doctor workflow on their own appointments.
appointmentRouter.patch('/:id/status', requireRole('operator'), appointmentController.updateStatus);
appointmentRouter.patch('/:id/attendance', requireRole('operator'), appointmentController.setAttendance);
appointmentRouter.put('/:id/prescription', requireRole('operator'), appointmentController.savePrescription);
appointmentRouter.get('/:id/history', requireRole('operator'), appointmentController.history);
appointmentRouter.get('/:id', appointmentController.getById);
