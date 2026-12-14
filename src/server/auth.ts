import { db } from '../lib/db';
import crypto from 'crypto';
import { UserRole, UserProfile, DataStatus } from '../types';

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

export function parseSessionExpiration(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const raw = value.trim();
  const normalized = raw.includes('T')
    ? raw
    : raw.replace(' ', 'T');
  const withTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
    ? normalized
    : `${normalized}Z`;
  const timestamp = Date.parse(withTimezone);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export async function getSessionUser(rawToken: string): Promise<UserProfile | null> {
  if (!rawToken) return null;

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const userColumns = await db.execute('PRAGMA table_info(users)');
  const hasActiveColumn = userColumns.rows.some(column => column.name === 'is_active');
  const res = await db.execute({
    sql: `
      SELECT u.id, u.name, u.email, u.role, u.school_id, u.grade_level, u.data_status,
             ${hasActiveColumn ? 'u.is_active' : '1 AS is_active'}, s.expires_at
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token_hash = ?
    `,
    args: [tokenHash]
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  if (Number(row.is_active) !== 1) {
    await db.execute({ sql: `DELETE FROM sessions WHERE token_hash = ?`, args: [tokenHash] });
    return null;
  }
  const expiresAt = parseSessionExpiration(row.expires_at);
  if (expiresAt === null || expiresAt <= Date.now()) {
    await db.execute({
      sql: `DELETE FROM sessions WHERE token_hash = ?`,
      args: [tokenHash]
    });
    return null;
  }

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

// Fail-closed verification for data_status
export function getVerifiedDataStatus(user: UserProfile | null): DataStatus | null {
  if (!user || !user.data_status) return null;
  const status = user.data_status;
  if (status === 'REAL' || status === 'DEMO' || status === 'SYNTHETIC' || status === 'TEST') {
    return status as DataStatus;
  }
  return null;
}

// Helper to resolve student ID safely from database for user ID
export async function getStudentIdForUser(userId: string): Promise<string | null> {
  if (!userId) return null;
  const res = await db.execute({
    sql: `SELECT id FROM students WHERE user_id = ? OR id = ? LIMIT 1`,
    args: [userId, userId]
  });
  if (res.rows.length === 0) return null;
  return res.rows[0].id as string;
}
