import type { Request, Response } from 'express';
import departmentService from './department.service.ts';

const list = async (_req: Request, res: Response) => {
  res.json({ data: await departmentService.listWithCounts() });
};

export default { list };
