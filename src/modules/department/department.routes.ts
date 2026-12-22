import { Router } from 'express';
import departmentController from './department.controller.ts';

export const departmentRouter = Router();

departmentRouter.get('/', departmentController.list);
