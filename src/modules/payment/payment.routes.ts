import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import paymentController from './payment.controller.ts';

export const paymentRouter = Router();

// Patient starts a sandbox checkout for their own held booking.
paymentRouter.post('/init', requireAuth('user'), paymentController.init);

// Called by SSLCommerz (browser form posts and IPN), so no JWT. The success and
// IPN handlers trust nothing in the post: they re-check it with the validation API.
paymentRouter.post('/success', paymentController.success);
paymentRouter.post('/fail', paymentController.fail);
paymentRouter.post('/cancel', paymentController.cancel);
paymentRouter.post('/ipn', paymentController.ipn);

// Payment history and single receipts.
paymentRouter.get('/', requireAuth(), paymentController.list);
paymentRouter.get('/:tranId', requireAuth(), paymentController.getByTranId);
