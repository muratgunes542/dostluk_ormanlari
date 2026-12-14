import { randomBytes, randomUUID } from 'crypto';
import { db } from '../../src/lib/db';
import { getSessionUser } from '../../src/server/auth';
import { UserProfile } from '../../src/types';
import { parseCookies } from './http';

export async function getManagementUser(req: any): Promise<UserProfile | null> {
  const cookies = parseCookies(req.headers?.cookie);
  return getSessionUser(cookies['dostluk_session']);
}

export function canManageSchool(user: UserProfile, schoolId: string | null | undefined): boolean {
  if (user.role === 'ADMIN') return true;
  return user.role === 'SCHOOL_ADMIN' && Boolean(user.school_id) && user.school_id === schoolId;
}

export async function writeAudit(actorId: string, targetType: string, targetId: string | null, action: string, metadata: Record<string, unknown> = {}) {
  await db.execute({
    sql: `INSERT INTO audit_logs (id, actor_user_id, target_type, target_id, action, metadata_json) VALUES (?, ?, ?, ?, ?, ?)`,
    args: [randomUUID(), actorId, targetType, targetId, action, JSON.stringify(metadata)]
  });
}

export function temporaryPassword(): string {
  return randomBytes(15).toString('base64url');
}
