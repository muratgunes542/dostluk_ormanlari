import { getSessionUser } from '../../src/server/auth';
import { UserProfile, UserRole } from '../../src/types';
import { parseCookies, sendError } from './http';

export async function getAuthUser(req: any): Promise<UserProfile | null> {
  const cookies = parseCookies(req.headers?.cookie);
  const sessionId = cookies['dostluk_session'];
  if (!sessionId) return null;
  return getSessionUser(sessionId);
}

export async function requireAuthUser(req: any, res: any): Promise<UserProfile | null> {
  const user = await getAuthUser(req);
  if (!user) {
    sendError(res, 401, 'Unauthorized');
    return null;
  }
  return user;
}

export async function requireRoleUser(req: any, res: any, allowedRoles: UserRole[]): Promise<UserProfile | null> {
  const user = await getAuthUser(req);
  if (!user) {
    sendError(res, 401, 'Unauthorized');
    return null;
  }
  if (!allowedRoles.includes(user.role)) {
    sendError(res, 403, 'Forbidden');
    return null;
  }
  return user;
}
