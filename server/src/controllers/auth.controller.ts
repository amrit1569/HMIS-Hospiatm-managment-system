import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.loginUser(req.body.email, req.body.password);
  return sendSuccess(res, 200, 'Login successful', result);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.revokeTokenSession(req.authToken?.jti, req.authToken?.exp);
  return sendSuccess(res, 200, 'Logged out successfully', { loggedOut: true });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, 200, 'Current user retrieved', { user: req.user });
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.listUsers(req.query);
  return sendSuccess(res, 200, 'Users retrieved successfully', result.items, result.meta);
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.createUser(req.body);
  return sendSuccess(res, 201, 'User created successfully', { user });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.updateUser(req.params.id, req.user!.id, req.body);
  return sendSuccess(res, 200, 'User updated successfully', { user });
});
