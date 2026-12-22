import type { NextFunction, Request, Response } from 'express';
import { ObjectId } from 'mongodb';
import { db } from '../config/db.ts';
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
    const id = String(payload?.id ?? payload?.sub ?? '');
    if (!payload || !ObjectId.isValid(id)) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.');
    }

    // Read the account fresh, so role changes and suspensions apply at once
    // instead of when the token expires.
    const account = await db
      .collection('user')
      .findOne({ _id: new ObjectId(id) }, { projection: { name: 1, email: 1, role: 1, suspended: 1 } });
    const role = account?.role as Role | undefined;
    if (!account || !role || !ROLES.includes(role)) {
      throw new HttpError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.');
    }
    if (account.suspended) {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Please contact CareSync support.');
    }

    req.user = { id, email: String(account.email), name: String(account.name), role };

    if (roles.length > 0 && !roles.includes(role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this resource.');
    }
    next();
  };
}

/** Role check for routes already behind requireAuth(); does not verify the JWT again. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    if (!roles.includes(req.user.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this resource.');
    }
    next();
  };
}

/** Sets req.user when a valid token is sent; anonymous requests and bad tokens pass through. */
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  if (req.headers.authorization) {
    await requireAuth()(req, res, () => {}).catch(() => {
      req.user = undefined;
    });
  }
  next();
}
