import type { NextFunction, Request, Response } from 'express';
import { auth, ROLES, type Role } from '../lib/auth.ts';
import { HttpError } from '../lib/http-error.ts';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Verifies the Better Auth JWT in `Authorization: Bearer <token>`.
 * With roles given, the user must have one of them (403 otherwise).
 */
export function requireAuth(...roles: Role[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    }

    const result = await auth.api.verifyJWT({ body: { token } }).catch(() => null);
    const payload = result?.payload;
    const role = payload?.role as Role | undefined;
    if (!payload || !role || !ROLES.includes(role)) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.');
    }

    req.user = {
      id: String(payload.id ?? payload.sub),
      email: String(payload.email),
      name: String(payload.name),
      role,
    };

    if (roles.length > 0 && !roles.includes(role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this resource.');
    }
    next();
  };
}
