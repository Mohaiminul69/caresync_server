import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import profileController from './profile.controller.ts';

export const profileRouter = Router();

profileRouter.use(requireAuth());
profileRouter.get('/', profileController.get);
profileRouter.patch('/', profileController.update);
profileRouter.post('/avatar', profileController.uploadAvatar);
