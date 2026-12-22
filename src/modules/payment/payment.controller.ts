import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { parse } from '../../lib/validate.ts';
import { PAYMENT_STATUSES } from './payment.model.ts';
import paymentService from './payment.service.ts';

const initSchema = z.object({ appointmentId: z.string().regex(/^[a-f0-9]{24}$/i, 'Pick an appointment to pay for.') }).strict();
const listSchema = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
const TRAN_ID = /^[A-Z0-9]{8,40}$/;

/** Reads a field from SSLCommerz's form post. */
const field = (req: Request, name: string) => {
  const v = (req.body as Record<string, unknown> | undefined)?.[name];
  return typeof v === 'string' ? v.trim() : '';
};

/** Back to the site's result page (303 turns the gateway's POST into a GET). */
const toResult = (res: Response, page: 'success' | 'fail' | 'cancel', tranId: string) =>
  res.redirect(303, `${env.CLIENT_URL}/payment/${page}${TRAN_ID.test(tranId) ? `?tran_id=${tranId}` : ''}`);

const init = async (req: Request, res: Response) => {
  const { appointmentId } = parse(initSchema, req.body ?? {});
  res.status(201).json({ data: await paymentService.init(req.user!, appointmentId) });
};

const success = async (req: Request, res: Response) => {
  const tranId = field(req, 'tran_id');
  const status = TRAN_ID.test(tranId) ? await paymentService.confirm(tranId, field(req, 'val_id')) : null;
  toResult(res, status === 'paid' ? 'success' : 'fail', tranId);
};

const fail = async (req: Request, res: Response) => {
  const tranId = field(req, 'tran_id');
  if (TRAN_ID.test(tranId)) await paymentService.fail(tranId, field(req, 'error').slice(0, 200));
  toResult(res, 'fail', tranId);
};

const cancel = async (req: Request, res: Response) => {
  const tranId = field(req, 'tran_id');
  if (TRAN_ID.test(tranId)) await paymentService.cancel(tranId);
  toResult(res, 'cancel', tranId);
};

/** Server-to-server notice from SSLCommerz; confirms even if the browser never returns. */
const ipn = async (req: Request, res: Response) => {
  const tranId = field(req, 'tran_id');
  if (TRAN_ID.test(tranId) && field(req, 'status') === 'VALID') {
    await paymentService.confirm(tranId, field(req, 'val_id'));
  }
  res.status(200).send('OK');
};

const list = async (req: Request, res: Response) => {
  res.json(await paymentService.list(req.user!, parse(listSchema, req.query)));
};

const getByTranId = async (req: Request<{ tranId: string }>, res: Response) => {
  res.json({ data: await paymentService.getByTranId(req.user!, req.params.tranId.toUpperCase()) });
};

export default { init, success, fail, cancel, ipn, list, getByTranId };
