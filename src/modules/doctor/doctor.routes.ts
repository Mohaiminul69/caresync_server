import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import doctorController from './doctor.controller.ts';

export const doctorRouter = Router();

// Public: search with department, fee range, location, mode, sort and pagination.
doctorRouter.get('/', doctorController.search);
// Before /:slug so "me" is not read as a slug.
doctorRouter.get('/me', requireAuth('operator'), doctorController.me);
doctorRouter.get('/:slug', doctorController.getBySlug);
doctorRouter.get('/:slug/slots', doctorController.availability);
