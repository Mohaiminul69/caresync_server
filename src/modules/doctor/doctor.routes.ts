import { Router } from 'express';
import doctorController from './doctor.controller.ts';

export const doctorRouter = Router();

// Public: search with department, fee range, location, mode, sort and pagination.
doctorRouter.get('/', doctorController.search);
doctorRouter.get('/:slug', doctorController.getBySlug);
