import { NextFunction, Request, Response } from 'express';

export function notFoundHandler(req: Request, res: Response) {
  return res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
}
