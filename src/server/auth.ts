import { db } from '../lib/db';
import crypto from 'crypto';
import { UserRole, UserProfile } from '../types';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(key, 'hex'));
}

export async function createSession(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await db.execute({
    sql: `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
    args: [crypto.randomUUID(), userId, tokenHash, expiresAt]
  });

  return rawToken;
}

export async function getSessionUser(rawToken: string): Promise<UserProfile | null> {
  if (!rawToken) return null;

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const res = await db.execute({
    sql: `
      SELECT u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status, s.expires_at
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token_hash = ? AND s.expires_at > datetime('now')
    `,
    args: [tokenHash]
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  return {
    id: row.id as string,
    name: row.name as string,
    email: row.email as string,
    role: row.role as UserRole,
    school_id: row.school_id as string,
    grade_level: (row.grade_level as any) || undefined,
    data_status: row.data_status as any
  };
}

export async function destroySession(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  await db.execute({
    sql: `DELETE FROM sessions WHERE token_hash = ?`,
    args: [tokenHash]
  });
}

export function getSessionCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict' as const,
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
  };
}

export function requireAuth(user: UserProfile | null): boolean {
  return user !== null;
}

export function requireRole(user: UserProfile | null, allowedRoles: UserRole[]): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

export function requireAdmin(user: UserProfile | null): boolean {
  return user?.role === 'ADMIN';
}

export function requireSchoolScope(user: UserProfile | null, targetSchoolId: string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return user.school_id === targetSchoolId;
}
