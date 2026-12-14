import { db } from '../lib/db';
import { UserProfile } from '../types';

export async function getOwnStudentId(user: UserProfile): Promise<string | null> {
  if (user.role !== 'STUDENT') return null;
  const res = await db.execute({
    sql: `SELECT id FROM students WHERE user_id = ? LIMIT 1`,
    args: [user.id]
  });
  return res.rows.length ? (res.rows[0].id as string) : null;
}

export async function getTeacherId(user: UserProfile): Promise<string | null> {
  if (user.role !== 'TEACHER') return null;
  const res = await db.execute({
    sql: `SELECT id FROM teachers WHERE user_id = ? LIMIT 1`,
    args: [user.id]
  });
  return res.rows.length ? (res.rows[0].id as string) : null;
}

export async function canTeacherAccessStudent(user: UserProfile, studentId: string): Promise<boolean> {
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'TEACHER' || !user.school_id || !studentId) return false;

  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;

  const res = await db.execute({
    sql: `
      SELECT s.id
      FROM students s
      JOIN project_groups pg ON s.group_id = pg.id
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE s.id = ? AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [studentId, user.school_id, teacherId, user.id]
  });
  return res.rows.length > 0;
}

export async function canTeacherAccessGroup(user: UserProfile, groupId: string): Promise<boolean> {
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'TEACHER' || !user.school_id || !groupId) return false;

  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;

  const res = await db.execute({
    sql: `
      SELECT pg.id
      FROM project_groups pg
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE pg.id = ? AND pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [groupId, user.school_id, teacherId, user.id]
  });
  return res.rows.length > 0;
}

export async function canTeacherAccessSchool(user: UserProfile, schoolId: string): Promise<boolean> {
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'TEACHER' || !schoolId) return false;

  const teacherId = await getTeacherId(user);
  if (!teacherId) return false;

  const res = await db.execute({
    sql: `
      SELECT pg.id
      FROM project_groups pg
      JOIN teachers t ON pg.teacher_id = t.id
      WHERE pg.school_id = ? AND t.id = ? AND t.user_id = ?
      LIMIT 1
    `,
    args: [schoolId, teacherId, user.id]
  });
  return res.rows.length > 0;
}

export async function canReadStudentData(user: UserProfile, studentId: string): Promise<boolean> {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'STUDENT') {
    const ownStudentId = await getOwnStudentId(user);
    return ownStudentId !== null && ownStudentId === studentId;
  }
  if (user.role === 'TEACHER') return canTeacherAccessStudent(user, studentId);
  return false;
}

export function isUnprivilegedRole(user: UserProfile): boolean {
  return user.role === 'DEMO_VIEWER' || user.role === 'SCHOOL_ADMIN';
}
