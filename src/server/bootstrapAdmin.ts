import { db } from '../lib/db';
import { hashPassword } from './auth';

export async function bootstrapAdminUser() {
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || adminPassword.trim().length === 0) {
    throw new Error('CRITICAL BOOTSTRAP ERROR: ADMIN_PASSWORD environment variable is not set. Refusing to create admin account without explicit password.');
  }

  const adminEmail = 'admin@dostluk.org';

  const existing = await db.execute({
    sql: `SELECT id, email, role FROM users WHERE email = ?`,
    args: [adminEmail]
  });

  if (existing.rows.length > 0) {
    console.log(`[BOOTSTRAP] Admin account (${adminEmail}) already exists in database. Password unchanged. Skipped.`);
    return { status: 'already_exists', email: adminEmail };
  }

  await db.execute({
    sql: `INSERT OR IGNORE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: ['sch-001', 'Dostluk Ormanları Okulu', 'Ankara', 'Türkiye', 'İç Anadolu', 39.93, 32.85, 'REAL']
  });

  const adminId = 'usr-admin-001';
  const passwordHash = hashPassword(adminPassword);

  await db.execute({
    sql: `INSERT INTO users (id, name, email, password_hash, role, school_id, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [adminId, 'Sistem Yöneticisi', adminEmail, passwordHash, 'ADMIN', 'sch-001', 'REAL']
  });

  console.log(`[BOOTSTRAP SUCCESS] Initial admin account (${adminEmail}) created successfully with secure scrypt password hash.`);
  return { status: 'created', email: adminEmail };
}

if (process.argv[1] && process.argv[1].endsWith('bootstrapAdmin.ts')) {
  bootstrapAdminUser().catch(err => {
    console.error('[BOOTSTRAP FAILED]:', err.message);
    process.exit(1);
  });
}
