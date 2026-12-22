import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import doctorController from './doctor.controller.ts';

export const doctorRouter = Router();

// Public: search with department, fee range, location, mode, sort and pagination.
doctorRouter.get('/', doctorController.search);
// Before /:slug so "me" is not read as a slug.
doctorRouter.get('/me', requireAuth('operator'), doctorController.me);
// A registered doctor submits a profile for verification, and can update documents.
doctorRouter.post('/me', requireAuth('operator'), doctorController.apply);
doctorRouter.patch('/me/documents', requireAuth('operator'), doctorController.updateDocuments);
doctorRouter.get('/:slug', doctorController.getBySlug);
doctorRouter.get('/:slug/slots', doctorController.availability);
