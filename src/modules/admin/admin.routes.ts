import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import adminController from './admin.controller.ts';

export const adminRouter = Router();

// C3: admins only (401 without a token, 403 for other roles).
adminRouter.use(requireAuth('admin'));

adminRouter.get('/overview', adminController.overview);

adminRouter.get('/doctors', adminController.doctors);
adminRouter.patch('/doctors/:id/status', adminController.setDoctorStatus);
adminRouter.patch('/doctors/:id/badge', adminController.setBadge);

adminRouter.get('/users', adminController.users);
adminRouter.patch('/users/:id/role', adminController.setRole);
adminRouter.patch('/users/:id/suspension', adminController.setSuspended);

adminRouter.post('/departments', adminController.createDepartment);
adminRouter.patch('/departments/:slug', adminController.updateDepartment);
adminRouter.delete('/departments/:slug', adminController.deleteDepartment);

adminRouter.get('/payments', adminController.payments);
adminRouter.get('/payments/export', adminController.exportPayments);
