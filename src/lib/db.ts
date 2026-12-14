import { createClient } from '@libsql/client';
import path from 'path';

// Server-side DB connection. Development defaults to an isolated demo-preview.db;
// production requires an explicitly configured TURSO_DATABASE_URL. Never expose credentials.
const url = process.env.TURSO_DATABASE_URL || (process.env.NODE_ENV === 'production' ? '' : 'file:demo-preview.db');
if (!url) throw new Error('TURSO_DATABASE_URL must be configured in production.');
const authToken = process.env.TURSO_AUTH_TOKEN;

export const databaseLabel = url.startsWith('file:')
  ? path.basename(url.slice('file:'.length).split(/[?#]/, 1)[0])
  : 'remote libSQL database';
if (!process.env.TURSO_DATABASE_URL && process.env.NODE_ENV !== 'test') {
  console.info(`[DB] Development database target: ${databaseLabel}`);
}

export const db = createClient({
  url,
  authToken: authToken || undefined
});
