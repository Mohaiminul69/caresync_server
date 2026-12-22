import type { Request, Response } from 'express';
import savedService from './saved.service.ts';

const list = async (req: Request, res: Response) => {
  res.json({ data: await savedService.list(req.user!) });
};

const ids = async (req: Request, res: Response) => {
  res.json({ data: await savedService.ids(req.user!) });
};

const add = async (req: Request<{ doctorId: string }>, res: Response) => {
  await savedService.add(req.user!, req.params.doctorId);
  res.status(204).end();
};

const remove = async (req: Request<{ doctorId: string }>, res: Response) => {
  await savedService.remove(req.user!, req.params.doctorId);
  res.status(204).end();
};

export default { list, ids, add, remove };
