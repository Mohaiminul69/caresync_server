import type { Request, Response } from 'express';
import { z } from 'zod';
import { HttpError } from '../../lib/http-error.ts';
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

/**
 * Same as chat, but streams newline-delimited JSON: {"type":"delta","text"} while the
 * reply is written, then {"type":"done","data"} or {"type":"error","code","message"}.
 * Checks that fail before the model is asked (limits, validation) answer as plain JSON errors.
 */
const chatStream = async (req: Request, res: Response) => {
  const input = parse(chatSchema, req.body ?? {});
  let started = false;
  const send = (event: object) => res.write(`${JSON.stringify(event)}\n`);
  try {
    const data = await aiService.chat(req.user!, input, {
      onStart: () => {
        started = true;
        res.status(200);
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        // Stops proxies from buffering or compressing the stream.
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();
      },
      onDelta: (text) => send({ type: 'delta', text }),
    });
    send({ type: 'done', data });
  } catch (err) {
    if (!started) throw err;
    if (!(err instanceof HttpError)) console.error(err);
    send({
      type: 'error',
      code: err instanceof HttpError ? err.code : 'INTERNAL_ERROR',
      message: err instanceof HttpError ? err.message : 'The assistant could not answer. Please try again.',
    });
  }
  res.end();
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

export default { status, chat, chatStream, listChats, getChat, deleteChat };
