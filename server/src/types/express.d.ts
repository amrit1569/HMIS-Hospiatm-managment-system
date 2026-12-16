import { Permission, UserRole } from '../config/permissions';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  doctorId?: string | null;
  active: boolean;
  permissions: readonly Permission[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authToken?: {
        jti?: string;
        exp?: number;
      };
    }
  }
}
