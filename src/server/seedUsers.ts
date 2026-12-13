import { db } from '../lib/db';
import { MOCK_SCHOOLS, MOCK_USERS, MOCK_STUDENTS } from '../services/mockDataService';
import { hashPassword } from './auth';

export async function seedDatabaseUsers() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && process.env.FORCE_SEED !== 'true') {
    console.log('Production environment detected. Seeding is disabled unless FORCE_SEED=true.');
    return;
  }

  if (isProd && !process.env.ADMIN_PASSWORD) {
    throw new Error('CRITICAL SECURITY ERROR: ADMIN_PASSWORD environment variable is not set in production. Refusing to seed default credentials.');
  }

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  for (const sch of MOCK_SCHOOLS) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [sch.id, sch.name, sch.city, sch.country, sch.ecological_region, sch.latitude, sch.longitude, sch.data_status]
    });
  }

  const studentPasswordHash = hashPassword('Ada#2026!Student');
  const teacherPasswordHash = hashPassword('Selin#2026!Teacher');
  const adminPasswordHash = hashPassword(process.env.ADMIN_PASSWORD || 'Admin#2026!SecureAdmin');
  const viewerPasswordHash = hashPassword('Viewer#2026!DemoViewer');

  const allUsers = [
    { ...MOCK_USERS[0], password_hash: studentPasswordHash },
    { ...MOCK_USERS[1], password_hash: teacherPasswordHash },
    {
      id: 'usr-admin-001',
      name: 'Sistem Yöneticisi',
      email: 'admin@dostluk.org',
      role: 'ADMIN' as const,
      school_id: 'sch-001',
      data_status: 'DEMO' as const,
      password_hash: adminPasswordHash
    },
    {
      id: 'usr-demo-001',
      name: 'Demo İzleyici',
      email: 'viewer@demo.dostluk.org',
      role: 'DEMO_VIEWER' as const,
      school_id: 'sch-001',
      data_status: 'DEMO' as const,
      password_hash: viewerPasswordHash
    }
  ];

  for (const u of allUsers) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO users (id, name, email, password_hash, role, school_id, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [u.id, u.name, u.email, (u as any).password_hash, u.role, u.school_id, u.grade_level || null, u.data_status]
    });
  }

  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-001', 'sch-001', null, 'Ağaç Dedektifleri', '5-6', 'DEMO']
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-002', 'sch-001', null, 'Doğa Gözlemcileri', '7-8', 'DEMO']
  });

  for (const s of MOCK_STUDENTS) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [s.id, s.user_id || null, s.group_id, s.display_name, s.grade_level, s.demo_flag ? 1 : 0, s.data_status]
    });
  }

  console.log('Database users seeded securely with distinct role-specific passwords.');
}
