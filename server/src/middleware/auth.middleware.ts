import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import {
  Permission,
  ROLE_PERMISSIONS,
  UserRole,
  hasAnyPermission,
  hasPermission,
} from '../config/permissions';
import { RevokedToken } from '../models/RevokedToken.model';
import { User } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

interface JwtPayload {
  sub: string;
  role: UserRole;
  tv?: number;
  jti?: string;
  exp?: number;
}

export const requireAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Provide a valid Bearer token.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401);
  }

  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as JwtPayload;
  if (!decoded.sub) {
    throw new AppError('Invalid authentication token payload.', 401);
  }

  if (decoded.jti) {
    const revoked = await RevokedToken.exists({ jti: decoded.jti });
    if (revoked) {
      throw new AppError('Session has been logged out. Please sign in again.', 401);
    }
  }

  const user = await User.findById(decoded.sub)
    .select('name email role doctorId active tokenVersion')
    .lean();
  if (!user) {
    throw new AppError('Account no longer exists.', 401);
  }
  if (!user.active) {
    throw new AppError('Account is deactivated. Contact an administrator.', 403);
  }
  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new AppError('Session invalidated due to account security update. Please sign in again.', 401);
  }

  req.authToken = { jti: decoded.jti, exp: decoded.exp };

  req.user = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    doctorId: user.doctorId ? String(user.doctorId) : null,
    active: user.active,
    permissions: ROLE_PERMISSIONS[user.role] ?? [],
  };

  next();
});

export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    const allowed = permissions.every((perm) => hasPermission(req.user!.role, perm));
    if (!allowed) {
      return next(
        new AppError(
          `Access denied. Role ${req.user.role} lacks required permission.`,
          403
        )
      );
    }
    next();
  };
}

export function requireAnyPermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!hasAnyPermission(req.user.role, permissions)) {
      return next(
        new AppError(
          `Access denied. Role ${req.user.role} lacks required permission.`,
          403
        )
      );
    }
    next();
  };
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Allowed roles: ${roles.join(', ')}`,
          403
        )
      );
    }
    next();
  };
}
