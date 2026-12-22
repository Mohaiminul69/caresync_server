import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import savedController from './saved.controller.ts';

export const savedRouter = Router();

// Patients only: saving is part of booking, which doctors and admins do not do.
savedRouter.use(requireAuth('user'));
savedRouter.get('/', savedController.list);
savedRouter.get('/ids', savedController.ids);
savedRouter.put('/:doctorId', savedController.add);
savedRouter.delete('/:doctorId', savedController.remove);
