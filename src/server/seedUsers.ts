import { db } from '../lib/db';
import { MOCK_SCHOOLS, MOCK_USERS, MOCK_STUDENTS, MOCK_CORES, MOCK_ACTIVITIES, MOCK_LEARNING_DIMENSIONS } from '../services/mockDataService';
import { hashPassword } from './auth';

export async function seedDatabaseUsers() {
  if (process.env.NODE_ENV === 'production' && process.env.FORCE_SEED !== 'true') {
    console.log('Skipping demo seed in production environment.');
    return;
  }
  const configuredAdminPassword = process.env.ADMIN_PASSWORD;
  const existingAdmin = await db.execute(`SELECT id FROM users WHERE role='ADMIN' LIMIT 1`);
  if (!configuredAdminPassword && existingAdmin.rows.length === 0) {
    throw new Error('ADMIN_PASSWORD must be configured before seeding a new administrator.');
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
      sql: `INSERT OR IGNORE INTO schools (id, name, city, country, ecological_region, latitude, longitude, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [sch.id, sch.name, sch.city, sch.country, sch.ecological_region, sch.latitude, sch.longitude, sch.data_status]
    });
  }

  for (const c of MOCK_CORES) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO cores (id, code, name, description, central_question, icon_name) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [c.id, c.code, c.name, c.description, c.central_question, c.icon_name]
    });
  }

  for (const dim of MOCK_LEARNING_DIMENSIONS) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO learning_dimensions (id, code, name, description) VALUES (?, ?, ?, ?)`,
      args: [dim.id, dim.code, dim.name, dim.description]
    });
  }

  for (const act of MOCK_ACTIVITIES) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO activities (id, code, core_id, name, description, objective, level, duration_minutes, location, initial_curiosity, safety_notes, nature_ethics, backpack_items, day_number, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        act.id, act.code, act.core_id, act.name, act.description, act.objective, act.level,
        act.duration_minutes, act.location, act.initial_curiosity, act.safety_notes,
        act.nature_ethics, JSON.stringify(act.backpack_items), act.day_number, act.data_status
      ]
    });
  }

  const studentPasswordHash = hashPassword('Ada#2026!Student');
  const teacherPasswordHash = hashPassword('Selin#2026!Teacher');
  const viewerPasswordHash = hashPassword('Viewer#2026!DemoViewer');

  const allUsers = [
    { ...MOCK_USERS[0], password_hash: studentPasswordHash },
    { ...MOCK_USERS[1], password_hash: teacherPasswordHash },
    ...(configuredAdminPassword ? [{
      id: 'usr-admin-001',
      name: 'Sistem Yöneticisi',
      email: 'admin@dostluk.org',
      role: 'ADMIN' as const,
      school_id: 'sch-001',
      data_status: 'DEMO' as const,
      password_hash: hashPassword(configuredAdminPassword)
    }] : []),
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
      sql: `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, school_id, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [u.id, u.name, u.email, (u as any).password_hash, u.role, u.school_id, u.grade_level || null, u.data_status]
    });
  }

  await db.execute({
    sql: `INSERT OR IGNORE INTO teachers (id, user_id, branch, role, data_status) VALUES (?, ?, ?, ?, ?)`,
    args: ['usr-tea-001', 'usr-tea-001', 'Fen Bilimleri', 'Teacher', 'DEMO']
  });

  await db.execute({
    sql: `INSERT OR IGNORE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-001', 'sch-001', 'usr-tea-001', 'Ağaç Dedektifleri', '5-6', 'DEMO']
  });
  await db.execute({
    sql: `INSERT OR IGNORE INTO project_groups (id, school_id, teacher_id, name, grade_level, data_status) VALUES (?, ?, ?, ?, ?, ?)`,
    args: ['grp-002', 'sch-001', 'usr-tea-001', 'Doğa Gözlemcileri', '7-8', 'DEMO']
  });

  for (const s of MOCK_STUDENTS) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO students (id, user_id, group_id, display_name, grade_level, demo_flag, data_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [s.id, s.user_id || null, s.group_id, s.display_name, s.grade_level, s.demo_flag ? 1 : 0, s.data_status]
    });
  }

  console.log('Database users seeded securely with distinct role-specific passwords.');
}
