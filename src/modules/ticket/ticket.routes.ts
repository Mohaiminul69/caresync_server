import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth.ts';
import ticketController from './ticket.controller.ts';

export const ticketRouter = Router();

// The contact form is public; a signed-in sender's account is linked to the ticket.
ticketRouter.post('/', optionalAuth, ticketController.create);
ticketRouter.get('/', requireAuth('admin'), ticketController.list);
ticketRouter.patch('/:id/status', requireAuth('admin'), ticketController.setStatus);
