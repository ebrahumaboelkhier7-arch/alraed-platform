export const knownTabs = new Set([
  'dashboard', 'lessons', 'exams', 'results', 'codes', 'teacher-profile', 'account', 'contact', 'settings',
  'admin-stats', 'manage-lessons', 'manage-exams', 'exam-reports', 'manage-codes', 'manage-comments', 'manage-users',
  'manage-supervisors', 'review-exams', 'broadcast-center', 'top-students', 'messages', 'landing-page-editor',
  'landing-page-editor-overview', 'landing-page-editor-identity', 'landing-page-editor-hero', 'landing-page-editor-features', 'landing-page-editor-courses',
  'landing-page-editor-lessons', 'landing-page-editor-students', 'landing-page-editor-testimonials', 'landing-page-editor-preview', 'landing-page-editor-contact-footer',
  'settings-profile', 'settings-security', 'settings-contact', 'settings-branding', 'settings-certificates', 'settings-terms', 'settings-student-reviews', 'settings-contact-messages'
]);

export const getTabFromPath = (path: string) => {
  const slug = path.replace(/^\/+/g, '').replace(/\/+$/g, '') || 'dashboard';
  return knownTabs.has(slug) ? slug : 'dashboard';
};

export const buildPublicPreviewPath = (type: 'course' | 'lesson', id: number | string) => `/${type}/${id}`;

export const getAuthModeFromPath = (path: string): 'none' | 'login' | 'register' | 'forgot-password' => {
  if (/^\/(login)$/.test(path)) return 'login';
  if (/^\/(register)$/.test(path)) return 'register';
  if (/^\/(forgot-password)$/.test(path)) return 'forgot-password';
  return 'none';
};

export const PUBLIC_PREVIEW_PATH_PATTERN = /^\/(course|lesson)\/(\d+)$/;
