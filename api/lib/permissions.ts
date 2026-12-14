import { UserProfile, UserRole } from '../../src/types';

export function isManagementRole(role: UserRole): boolean {
  return ['ADMIN', 'SCHOOL_ADMIN', 'TEACHER'].includes(role);
}

export function canManageSchool(user: UserProfile, schoolId: string | null | undefined): boolean {
  if (user.role === 'ADMIN') return true;
  return user.role === 'SCHOOL_ADMIN' && Boolean(user.school_id) && user.school_id === schoolId;
}

export function canUserManageRole(actor: UserProfile, targetRole: UserRole): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role === 'SCHOOL_ADMIN') return targetRole === 'TEACHER';
  return false;
}
