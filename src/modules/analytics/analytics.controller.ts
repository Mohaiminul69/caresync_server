import type { Request, Response } from 'express';
import analyticsService from './analytics.service.ts';

const operator = async (req: Request, res: Response) => {
  res.json({ data: await analyticsService.operator(req.user!) });
};

export default { operator };
