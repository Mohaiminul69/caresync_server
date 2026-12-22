import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import analyticsController from './analytics.controller.ts';

export const analyticsRouter = Router();

analyticsRouter.get('/operator', requireAuth('operator'), analyticsController.operator);
