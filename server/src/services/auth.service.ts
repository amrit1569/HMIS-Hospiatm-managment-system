import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ROLE_PERMISSIONS, UserRole } from '../config/permissions';
import { RevokedToken } from '../models/RevokedToken.model';
import { User } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }
  if (!user.active) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tv: user.tokenVersion ?? 0,
      jti: crypto.randomUUID(),
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    }
  );

  return {
    token,
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      doctorId: user.doctorId ? String(user.doctorId) : null,
      active: user.active,
      permissions: ROLE_PERMISSIONS[user.role],
    },
  };
}

export async function listUsers(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.role && typeof query.role === 'string') {
    filter.role = query.role;
  }
  if (query.active !== undefined && query.active !== '') {
    filter.active = query.active === 'true' || query.active === true;
  }
  if (query.search && typeof query.search === 'string') {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    User.find(filter).populate('doctorId', 'name department speciality').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  doctorId?: string | null;
  active?: boolean;
}) {
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError('A user with this email already exists.', 409, [
      { field: 'email', message: 'Email already registered' },
    ]);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: input.role,
    doctorId: input.doctorId || null,
    active: input.active ?? true,
  });

  return User.findById(user._id).populate('doctorId', 'name department speciality');
}

export async function revokeTokenSession(jti?: string, expSeconds?: number) {
  if (!jti) return;
  const expiresAt = expSeconds
    ? new Date(expSeconds * 1000)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);
  await RevokedToken.findOneAndUpdate(
    { jti },
    { $setOnInsert: { jti, expiresAt } },
    { upsert: true }
  );
}

export async function updateUser(
  id: string,
  actorUserId: string,
  input: {
    name?: string;
    role?: UserRole;
    doctorId?: string | null;
    active?: boolean;
    password?: string;
  }
) {
  if (id === actorUserId && input.active === false) {
    throw new AppError('You cannot deactivate your own active administrator account.', 400);
  }

  const user = await User.findById(id).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (input.name !== undefined) user.name = input.name;
  let shouldRotateSession = false;
  if (input.role !== undefined && input.role !== user.role) {
    user.role = input.role;
    shouldRotateSession = true;
  }
  if (input.doctorId !== undefined) {
    user.doctorId = input.doctorId as unknown as typeof user.doctorId;
  }
  if (input.active !== undefined && input.active !== user.active) {
    user.active = input.active;
    if (!input.active) shouldRotateSession = true;
  }
  if (input.password) {
    user.passwordHash = await bcrypt.hash(input.password, 12);
    shouldRotateSession = true;
  }
  if (shouldRotateSession) {
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  }

  await user.save();
  return User.findById(id).populate('doctorId', 'name department speciality');
}
