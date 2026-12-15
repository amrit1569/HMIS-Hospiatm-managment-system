import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions';
import * as authController from '../controllers/auth.controller';
import { requireAuth, requirePermission } from '../middleware/auth.middleware';
import { loginRateLimiter } from '../middleware/rateLimit.middleware';
import { validateBody, validateObjectIdParam } from '../middleware/validate.middleware';
import { createUserSchema, loginSchema, updateUserSchema } from '../validators/auth.validator';

export const authRouter = Router();

authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
authRouter.post('/logout', requireAuth, authController.logout);
authRouter.get('/me', requireAuth, authController.getMe);

export const usersRouter = Router();

usersRouter.use(requireAuth, requirePermission(PERMISSIONS.USERS_MANAGE));
usersRouter.get('/', authController.listUsers);
usersRouter.post('/', validateBody(createUserSchema), authController.createUser);
usersRouter.patch(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(updateUserSchema),
  authController.updateUser
);
