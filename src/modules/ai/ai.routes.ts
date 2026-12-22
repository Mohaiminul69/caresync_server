import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.ts';
import aiController from './ai.controller.ts';

export const aiRouter = Router();

aiRouter.get('/status', aiController.status);
// Signed-in users only: each message is a paid model call, so it is tied to an account and rate limited.
aiRouter.use(requireAuth());
aiRouter.post('/chat', aiController.chat);
aiRouter.post('/chat/stream', aiController.chatStream);
aiRouter.get('/chats', aiController.listChats);
aiRouter.get('/chats/:id', aiController.getChat);
aiRouter.delete('/chats/:id', aiController.deleteChat);
