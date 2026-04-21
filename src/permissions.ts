export type StaffPermission =
  | 'lessons.view'
  | 'lessons.create'
  | 'lessons.update'
  | 'lessons.delete'
  | 'lessons.publish'
  | 'exams.view'
  | 'exams.create'
  | 'exams.update'
  | 'exams.delete'
  | 'exams.publish'
  | 'students.view'
  | 'students.update'
  | 'students.delete'
  | 'students.ban'
  | 'codes.view'
  | 'codes.create'
  | 'codes.delete'
  | 'finance.view'
  | 'notifications.send'
  | 'reports.view'
  | 'comments.moderate'
  | 'supervisors.manage'
  | 'audit.view'
  | 'settings.manage'
  | 'messages.view'
  | 'reviews.manage'
  | 'export.data';

export interface StaffRoleSummary {
  id: number;
  name: string;
  code: string;
  description?: string;
  permissions: StaffPermission[];
  is_system?: number;
  is_active?: number;
}

export interface PermissionCatalogItem {
  key: StaffPermission;
  category: string;
  label: string;
  description?: string;
}

export interface AuthPermissionPayload {
  role: 'student' | 'admin' | 'supervisor';
  permissions?: StaffPermission[];
  roles?: StaffRoleSummary[];
}

export const hasPermission = (user?: AuthPermissionPayload | null, permission?: StaffPermission | null) => {
  if (!user || !permission) return false;
  if (user.role === 'admin') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
};

export const hasAnyPermission = (user?: AuthPermissionPayload | null, permissions: StaffPermission[] = []) => {
  if (!permissions.length) return false;
  return permissions.some((permission) => hasPermission(user, permission));
};
