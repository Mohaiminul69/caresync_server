import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validate.ts';
import aiService from './ai.service.ts';

const chatSchema = z
  .object({
    chatId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
    message: z.string().trim().min(2, 'Describe your symptoms in a few words.').max(1000, 'Keep each message under 1,000 characters.'),
  })
  .strict();

const status = (_req: Request, res: Response) => {
  res.json({ data: { enabled: aiService.enabled() } });
};

const chat = async (req: Request, res: Response) => {
  res.json({ data: await aiService.chat(req.user!, parse(chatSchema, req.body ?? {})) });
};

const listChats = async (req: Request, res: Response) => {
  res.json({ data: await aiService.listChats(req.user!) });
};

const getChat = async (req: Request<{ id: string }>, res: Response) => {
  res.json({ data: await aiService.getChat(req.user!, req.params.id) });
};

const deleteChat = async (req: Request<{ id: string }>, res: Response) => {
  await aiService.deleteChat(req.user!, req.params.id);
  res.status(204).end();
};

export default { status, chat, listChats, getChat, deleteChat };
