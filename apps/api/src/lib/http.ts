import type { NextFunction, Request, Response } from 'express';
export class HttpError extends Error {
  constructor(public status: number, message: string, public code = 'REQUEST_ERROR') { super(message); this.name = 'HttpError'; }
}
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req, res, next)).catch(next); };
}
export function toSafeInteger(value: string | number | bigint): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new HttpError(500, 'Nilai uang di luar batas aman.', 'UNSAFE_AMOUNT');
  return parsed;
}
