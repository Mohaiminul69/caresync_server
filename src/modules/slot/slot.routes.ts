import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import slotController from './slot.controller.ts';

export const slotRouter = Router();

// C3: a doctor's own slot management. JWT required, operator role only.
slotRouter.use(requireAuth('operator'));
slotRouter.get('/', slotController.listMine);
slotRouter.post('/', slotController.create);
slotRouter.delete('/:id', slotController.remove);
