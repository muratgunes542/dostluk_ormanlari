import crypto from 'crypto';
import { db } from '../lib/db';
import { UserProfile } from '../types';

export interface IdempotencyReservation {
  key: string;
  userId: string;
  endpoint: string;
  requestHash: string;
}

export type IdempotencyStart =
  | { kind: 'proceed'; reservation: IdempotencyReservation | null }
  | { kind: 'replay'; statusCode: number; body: any }
  | { kind: 'conflict'; message: string };

function getHeader(headers: any, name: string): string | undefined {
  if (!headers) return undefined;
  const exact = headers[name];
  if (typeof exact === 'string') return exact;
  const lowerName = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lowerName) {
      const value = headers[key];
      return Array.isArray(value) ? value[0] : typeof value === 'string' ? value : undefined;
    }
  }
  return undefined;
}

function canonicalize(value: any): any {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.keys(value).sort().reduce((result: Record<string, any>, key) => {
      result[key] = canonicalize(value[key]);
      return result;
    }, {});
  }
  return value;
}

export function hashIdempotencyRequest(body: any): string {
  const serialized = JSON.stringify(canonicalize(body ?? {}));
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

async function findReservation(key: string, userId: string, endpoint: string) {
  const result = await db.execute({
    sql: `SELECT request_hash, status_code, response_body, status
          FROM idempotency_requests
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [key, userId, endpoint]
  });
  return result.rows[0] || null;
}

export async function beginIdempotency(
  req: any,
  user: UserProfile,
  endpoint: string,
  body: any
): Promise<IdempotencyStart> {
  const rawKey = getHeader(req.headers, 'Idempotency-Key');
  if (!rawKey) return { kind: 'proceed', reservation: null };

  const key = rawKey.trim();
  if (!key || key.length > 128) {
    return { kind: 'conflict', message: 'Invalid Idempotency-Key header' };
  }

  const requestHash = hashIdempotencyRequest(body);

  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await findReservation(key, user.id, endpoint);
    if (existing) {
      if (existing.request_hash !== requestHash) {
        return { kind: 'conflict', message: 'Idempotency-Key was already used with different request content' };
      }
      if (existing.status === 'COMPLETED') {
        let parsedBody: any = {};
        try { parsedBody = existing.response_body ? JSON.parse(existing.response_body as string) : {}; } catch {}
        return {
          kind: 'replay',
          statusCode: Number(existing.status_code),
          body: parsedBody
        };
      }
      await new Promise(resolve => setTimeout(resolve, 25));
      continue;
    }

    try {
      await db.execute({
        sql: `INSERT INTO idempotency_requests
              (idempotency_key, user_id, endpoint, request_hash, status, created_at)
              VALUES (?, ?, ?, ?, 'PROCESSING', ?)`,
        args: [key, user.id, endpoint, requestHash, new Date().toISOString()]
      });
      return {
        kind: 'proceed',
        reservation: { key, userId: user.id, endpoint, requestHash }
      };
    } catch {
      continue;
    }
  }

  return { kind: 'conflict', message: 'Idempotency request is still being processed' };
}

export async function completeIdempotency(
  reservation: IdempotencyReservation | null,
  statusCode: number,
  body: any
): Promise<void> {
  if (!reservation) return;
  await db.execute({
    sql: `UPDATE idempotency_requests
          SET status = 'COMPLETED', status_code = ?, response_body = ?
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [statusCode, JSON.stringify(body), reservation.key, reservation.userId, reservation.endpoint]
  });
}

export async function abortIdempotency(reservation: IdempotencyReservation | null): Promise<void> {
  if (!reservation) return;
  await db.execute({
    sql: `DELETE FROM idempotency_requests
          WHERE idempotency_key = ? AND user_id = ? AND endpoint = ?`,
    args: [reservation.key, reservation.userId, reservation.endpoint]
  });
}
