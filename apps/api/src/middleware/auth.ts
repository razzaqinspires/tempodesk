import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config.js';
import { HttpError } from '../lib/http.js';
export type AuthUser = { userId: string; organizationId: string; email: string; role: string };
declare global { namespace Express { interface Request { auth?: AuthUser } } }
export function signAccessToken(user: AuthUser): string {
  return jwt.sign(user, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] });
}
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'Silakan masuk terlebih dahulu.', 'UNAUTHORIZED'));
  try {
    const decoded = jwt.verify(header.slice(7), env.JWT_SECRET) as jwt.JwtPayload & AuthUser;
    if (!decoded.userId || !decoded.organizationId) throw new Error('Invalid token claims.');
    req.auth = { userId: decoded.userId, organizationId: decoded.organizationId, email: decoded.email, role: decoded.role };
    next();
  } catch { next(new HttpError(401, 'Sesi tidak valid atau kedaluwarsa.', 'INVALID_SESSION')); }
}
