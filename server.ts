import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import db from './src/db';
import { hashPassword, normalizeEmail, normalizePhone, verifyPassword, isHashedPassword } from './src/security';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const uploadsDir = path.join(process.cwd(), 'uploads');
const DEV_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const JWT_SECRET = String(process.env.JWT_SECRET || '').trim() || DEV_JWT_SECRET;
const PASSWORD_RESET_EXPIRES_MINUTES = Math.max(5, Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15));
const EXPOSE_PASSWORD_RESET_TOKEN = !IS_PRODUCTION && String(process.env.EXPOSE_PASSWORD_RESET_TOKEN || 'true').toLowerCase() !== 'false';
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg']);
const ALLOWED_FILE_EXTENSIONS = new Set([
  ...Array.from(ALLOWED_IMAGE_EXTENSIONS),
  '.mp4', '.mov', '.avi', '.mkv', '.webm',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.zip', '.rar'
]);

if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET is not set. Using temporary in-memory development secret. Set JWT_SECRET in .env before production.');
}
const MAX_JSON_BODY_SIZE = process.env.MAX_JSON_BODY_SIZE || '100mb';
const MAX_URLENCODED_BODY_SIZE = process.env.MAX_URLENCODED_BODY_SIZE || '100mb';
const MAX_IMAGE_UPLOAD_SIZE_MB = Math.max(1, Number(process.env.MAX_IMAGE_UPLOAD_SIZE_MB || 100));
const MAX_FILE_UPLOAD_SIZE_MB = Math.max(MAX_IMAGE_UPLOAD_SIZE_MB, Number(process.env.MAX_FILE_UPLOAD_SIZE_MB || 1024));
const SERVER_REQUEST_TIMEOUT_MS = Math.max(60_000, Number(process.env.SERVER_REQUEST_TIMEOUT_MS || 15 * 60 * 1000));
const SERVER_HEADERS_TIMEOUT_MS = Math.max(SERVER_REQUEST_TIMEOUT_MS + 5_000, Number(process.env.SERVER_HEADERS_TIMEOUT_MS || SERVER_REQUEST_TIMEOUT_MS + 5_000));
const GRADE_LABELS: Record<string, string> = { '1st_prep': 'أولى إعدادي', '2nd_prep': 'ثانية إعدادي', '3rd_prep': 'ثالثة إعدادي', '1st_sec': 'أولى ثانوي', '2nd_sec': 'ثانية ثانوي', '3rd_sec': 'ثالثة ثانوي' };
const getGradeLabel = (grade: string) => GRADE_LABELS[grade] || grade || 'غير محدد';

const liveClients = new Set<Response>();
const EXCLUDED_LIVE_PATHS = ['/api/presence', '/api/live', '/api/auth/login', '/api/auth/register', '/api/upload'];

function shouldBroadcastLiveUpdate(req: Request, statusCode: number) {
  const method = String(req.method || 'GET').toUpperCase();
  const path = req.path || req.originalUrl || '';
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return false;
  if (!path.startsWith('/api/')) return false;
  if (statusCode >= 400) return false;
  return !EXCLUDED_LIVE_PATHS.some((prefix) => path === prefix || path.startsWith(prefix + '/'));
}

function broadcastLiveUpdate(payload: Record<string, any>) {
  const message = `data: ${JSON.stringify({ timestamp: Date.now(), ...payload })}

`;
  for (const client of Array.from(liveClients)) {
    try {
      client.write(message);
    } catch {
      liveClients.delete(client);
    }
  }
}


function ensureUploadsDir() {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}

function sanitizeFileExtension(originalName: string, fallback = '') {
  const ext = path.extname(String(originalName || '')).toLowerCase();
  if (!ext || ext.length > 10) return fallback;
  return ext.replace(/[^a-z0-9.]/g, '') || fallback;
}

function buildSafeUploadFilename(originalName: string) {
  const ext = sanitizeFileExtension(originalName);
  return `${Date.now()}-${crypto.randomUUID()}${ext}`;
}

function isOriginAllowed(origin?: string | null) {
  if (!origin) return true;
  if (!ALLOWED_ORIGINS.length) return true;
  return ALLOWED_ORIGINS.includes(origin);
}

function createSessionId() {
  return crypto.randomUUID();
}

function recordUserLogin(userId: number, sessionId: string, source = 'platform') {
  db.prepare('INSERT INTO user_login_history (user_id, session_id, source) VALUES (?, ?, ?)').run(userId, sessionId, source);
}

function normalizeActivityType(value: any) {
  const type = String(value || 'general').trim().toLowerCase();
  return ['general', 'lesson', 'exam', 'dashboard', 'messages'].includes(type) ? type : 'general';
}

function clampActivitySeconds(value: any) {
  const seconds = Number(value || 0);
  if (!Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.min(120, Math.round(seconds)));
}

function formatDurationAr(totalSeconds: number) {
  const safe = Math.max(0, Math.round(Number(totalSeconds || 0)));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours} س ${minutes} د`;
  if (minutes > 0) return `${minutes} د ${seconds} ث`;
  return `${seconds} ث`;
}

function formatActivityDateTime(value?: string | null) {
  if (!value) return 'لا يوجد';
  return new Date(value).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
}

function buildReportStrengths(summary: any) {
  const notes: string[] = [];
  const avg = Number(summary?.average_percentage || 0);
  const completion = Number(summary?.completion_percentage || 0);
  const loginCount = Number(summary?.login_count || 0);
  const lessonsWatched = Number(summary?.lessons_watched || 0);
  const examsEntered = Number(summary?.exams_entered || 0);
  if (avg >= 85) notes.push('مستوى الأداء الأكاديمي مرتفع ويعكس استيعابًا جيدًا للمحتوى.');
  else if (avg > 0 && avg < 60) notes.push('يحتاج الطالب إلى متابعة أكاديمية أقرب لتحسين متوسط الأداء.');
  if (completion >= 80) notes.push('نسبة الإنجاز ممتازة وتدل على التزام واضح داخل المنصة.');
  else if (completion > 0 && completion < 40) notes.push('نسبة الإنجاز ما زالت منخفضة وتحتاج إلى انتظام أكبر في الدراسة.');
  if (loginCount >= 10) notes.push('معدل الدخول جيد ويشير إلى تفاعل مستمر مع المنصة.');
  if (lessonsWatched === 0 && examsEntered === 0) notes.push('لا توجد بيانات نشاط كافية حتى الآن لإصدار تقييم تفصيلي.');
  return notes.slice(0, 4);
}

function upsertActivitySession(userId: number, payload: any = {}, options: { endSession?: boolean } = {}) {
  const sessionId = String(payload?.client_session_id || payload?.session_id || '').trim() || null;
  const activityType = normalizeActivityType(payload?.activity_type);
  const activeRoute = String(payload?.active_route || '').trim().slice(0, 160) || null;
  const lessonId = parsePositiveInt(payload?.lesson_id || 0, 0) || null;
  const examId = parsePositiveInt(payload?.exam_id || 0, 0) || null;
  const activeSeconds = clampActivitySeconds(payload?.active_seconds);
  const metadata = payload?.metadata ? JSON.stringify(payload.metadata).slice(0, 2000) : null;
  const openSession = db.prepare(`
    SELECT id, duration_seconds, heartbeat_count
    FROM activity_sessions
    WHERE user_id = ?
      AND ended_at IS NULL
      AND COALESCE(session_id, '') = COALESCE(?, '')
      AND COALESCE(active_route, '') = COALESCE(?, '')
      AND COALESCE(activity_type, 'general') = ?
      AND COALESCE(lesson_id, 0) = COALESCE(?, 0)
      AND COALESCE(exam_id, 0) = COALESCE(?, 0)
    ORDER BY started_at DESC
    LIMIT 1
  `).get(userId, sessionId, activeRoute, activityType, lessonId, examId) as any;

  if (openSession) {
    db.prepare(`
      UPDATE activity_sessions
      SET duration_seconds = duration_seconds + ?,
          heartbeat_count = heartbeat_count + 1,
          last_heartbeat_at = CURRENT_TIMESTAMP,
          ended_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE ended_at END,
          metadata = COALESCE(?, metadata)
      WHERE id = ?
    `).run(activeSeconds, options.endSession ? 1 : 0, metadata, openSession.id);
    return openSession.id;
  }

  const result = db.prepare(`
    INSERT INTO activity_sessions (
      user_id, session_id, activity_type, active_route, lesson_id, exam_id,
      started_at, last_heartbeat_at, ended_at, duration_seconds, heartbeat_count, metadata
    ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?, 1, ?)
  `).run(userId, sessionId, activityType, activeRoute, lessonId, examId, options.endSession ? new Date().toISOString() : null, activeSeconds, metadata);
  return Number(result.lastInsertRowid);
}

function getStudentReportMetrics(userId: number) {
  const student = db.prepare(`SELECT id, name, grade, parent_phone, parent_report_frequency, last_login, last_seen_at FROM users WHERE id = ? AND role = 'student'`).get(userId) as any;
  if (!student) return null;

  const totals = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM lessons WHERE grade = ?) as total_lessons,
      (SELECT COUNT(*) FROM exams WHERE grade = ?) as total_exams,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?) as lessons_watched,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ? AND completed_at IS NOT NULL) as lessons_completed,
      (SELECT COUNT(*) FROM exam_attempt_history WHERE user_id = ?) as exam_attempts,
      (SELECT COUNT(DISTINCT exam_id) FROM exam_attempt_history WHERE user_id = ?) as exams_entered,
      (SELECT ROUND(AVG(CASE WHEN total_possible > 0 THEN score * 100.0 / total_possible ELSE NULL END), 1) FROM exam_attempt_history WHERE user_id = ?) as average_percentage,
      (SELECT MAX(completed_at) FROM exam_attempt_history WHERE user_id = ?) as last_exam_at,
      (SELECT MAX(last_watched_at) FROM lesson_progress WHERE user_id = ?) as last_lesson_at,
      (SELECT COUNT(*) FROM user_login_history WHERE user_id = ?) as login_count,
      (SELECT SUM(duration_seconds) FROM activity_sessions WHERE user_id = ?) as total_activity_seconds,
      (SELECT SUM(duration_seconds) FROM activity_sessions WHERE user_id = ? AND started_at >= datetime('now', '-1 day')) as daily_activity_seconds,
      (SELECT SUM(duration_seconds) FROM activity_sessions WHERE user_id = ? AND started_at >= datetime('now', '-7 day')) as weekly_activity_seconds,
      (SELECT SUM(duration_seconds) FROM activity_sessions WHERE user_id = ? AND started_at >= datetime('now', '-30 day')) as monthly_activity_seconds,
      (SELECT MAX(COALESCE(ended_at, last_heartbeat_at, started_at)) FROM activity_sessions WHERE user_id = ?) as last_activity_at
  `).get(student.grade, student.grade, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId) as any;

  const recentLessons = db.prepare(`
    SELECT l.title, lp.progress_percent, lp.completed_at, lp.last_watched_at
    FROM lesson_progress lp
    JOIN lessons l ON l.id = lp.lesson_id
    WHERE lp.user_id = ?
    ORDER BY COALESCE(lp.last_watched_at, lp.completed_at) DESC
    LIMIT 5
  `).all(userId) as any[];

  const recentExams = db.prepare(`
    SELECT e.title as exam_title, h.attempt_number, h.score, h.total_possible, h.status, h.duration_seconds, h.completed_at
    FROM exam_attempt_history h
    JOIN exams e ON e.id = h.exam_id
    WHERE h.user_id = ?
    ORDER BY h.completed_at DESC
    LIMIT 5
  `).all(userId) as any[];

  const topRoutes = db.prepare(`
    SELECT COALESCE(active_route, 'general') as active_route, SUM(duration_seconds) as duration_seconds, COUNT(*) as sessions_count
    FROM activity_sessions
    WHERE user_id = ?
    GROUP BY COALESCE(active_route, 'general')
    ORDER BY duration_seconds DESC, sessions_count DESC
    LIMIT 3
  `).all(userId) as any[];

  const lessonsCompleted = Number(totals?.lessons_completed || 0);
  const totalLessons = Number(totals?.total_lessons || 0);
  const completionPercentage = totalLessons > 0 ? Math.round((lessonsCompleted / totalLessons) * 100) : 0;
  const reportSummary = {
    student_name: student.name,
    grade: student.grade,
    lessons_watched: Number(totals?.lessons_watched || 0),
    lessons_completed: lessonsCompleted,
    exams_entered: Number(totals?.exams_entered || 0),
    exam_attempts: Number(totals?.exam_attempts || 0),
    average_percentage: Number(totals?.average_percentage || 0),
    completion_percentage: completionPercentage,
    login_count: Number(totals?.login_count || 0),
    total_activity_seconds: Number(totals?.total_activity_seconds || 0),
    daily_activity_seconds: Number(totals?.daily_activity_seconds || 0),
    weekly_activity_seconds: Number(totals?.weekly_activity_seconds || 0),
    monthly_activity_seconds: Number(totals?.monthly_activity_seconds || 0),
    last_activity_at: totals?.last_activity_at || student.last_seen_at || student.last_login || null,
    last_exam_at: totals?.last_exam_at || null,
    last_lesson_at: totals?.last_lesson_at || null,
    total_lessons: totalLessons,
    total_exams: Number(totals?.total_exams || 0),
  };

  return {
    student,
    summary: reportSummary,
    strengths: buildReportStrengths(reportSummary),
    recent_lessons: recentLessons,
    recent_exams: recentExams,
    top_routes: topRoutes,
  };
}

function buildParentReport(userId: number) {
  const metrics = getStudentReportMetrics(userId);
  if (!metrics) return null;
  const { student, summary, strengths, recent_lessons, recent_exams, top_routes } = metrics;
  const parentPhone = normalizeWhatsAppPhone(student.parent_phone || '');

  const textLines = [
    `تقرير متابعة الطالب: ${student.name}`,
    `الصف الدراسي: ${getGradeLabel(student.grade || '')}`,
    `عدد الدروس التي شاهدها: ${summary.lessons_watched}`,
    `عدد الامتحانات التي دخلها: ${summary.exams_entered}`,
    `متوسط الأداء: ${summary.average_percentage}%`,
    `نسبة الإنجاز: ${summary.completion_percentage}%`,
    `إجمالي وقت الاستخدام: ${formatDurationAr(summary.total_activity_seconds)}`,
    `استخدام اليوم: ${formatDurationAr(summary.daily_activity_seconds)}`,
    `استخدام الأسبوع: ${formatDurationAr(summary.weekly_activity_seconds)}`,
    `استخدام الشهر: ${formatDurationAr(summary.monthly_activity_seconds)}`,
    `عدد مرات تسجيل الدخول: ${summary.login_count}`,
    `آخر نشاط: ${formatActivityDateTime(summary.last_activity_at)}`,
    '',
    'أبرز الملاحظات:'
  ];

  if (strengths.length) strengths.forEach((item) => textLines.push(`- ${item}`));
  else textLines.push('- لا توجد ملاحظات كافية حتى الآن.');

  textLines.push('', 'أحدث النشاطات:');
  if (recent_lessons.length) {
    recent_lessons.forEach((lesson: any) => textLines.push(`- درس: ${lesson.title} | التقدم ${Number(lesson.progress_percent || 0)}% | ${lesson.completed_at ? 'مكتمل' : 'قيد المتابعة'}`));
  }
  if (recent_exams.length) {
    recent_exams.forEach((exam: any) => {
      const percentage = Number(exam.total_possible || 0) > 0 ? Math.round((Number(exam.score || 0) * 100) / Number(exam.total_possible || 1)) : 0;
      textLines.push(`- امتحان: ${exam.exam_title} | محاولة ${exam.attempt_number} | ${percentage}% | ${exam.status === 'pass' ? 'ناجح' : exam.status === 'pending_review' ? 'بانتظار المراجعة' : 'يحتاج دعم'}`);
    });
  }
  if (!recent_lessons.length && !recent_exams.length) textLines.push('- لا توجد بيانات نشاط تفصيلية بعد.');

  const whatsappText = textLines.join('\n');
  const whatsapp_url = parentPhone ? `https://wa.me/${parentPhone.replace(/^\+/, '')}?text=${escapeWhatsAppText(whatsappText)}` : null;

  const html = `
    <section dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;max-width:900px;margin:0 auto;">
      <div style="background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;border-radius:24px;padding:24px 28px;margin-bottom:20px;">
        <div style="font-size:14px;opacity:.85;margin-bottom:8px;">تقرير متابعة ولي الأمر</div>
        <h1 style="margin:0;font-size:30px;line-height:1.4;">${student.name}</h1>
        <div style="margin-top:10px;font-size:15px;opacity:.92;">${getGradeLabel(student.grade || '')} · آخر تحديث ${formatActivityDateTime(summary.last_activity_at)}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:20px;">
        ${[
          ['الدروس المشاهدة', summary.lessons_watched],
          ['الامتحانات المدخلة', summary.exams_entered],
          ['متوسط الأداء', `${summary.average_percentage}%`],
          ['نسبة الإنجاز', `${summary.completion_percentage}%`],
          ['إجمالي الوقت', formatDurationAr(summary.total_activity_seconds)],
          ['مرات تسجيل الدخول', summary.login_count],
        ].map(([label, value]) => `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:16px;"><div style="font-size:12px;color:#64748b;margin-bottom:8px;">${label}</div><div style="font-size:24px;font-weight:700;">${value}</div></div>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1.3fr .7fr;gap:16px;align-items:start;">
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:18px;">
          <h3 style="margin:0 0 12px 0;font-size:20px;">ملخص النشاط</h3>
          <div style="margin-bottom:14px;line-height:1.9;">
            <div>استخدام اليوم: <strong>${formatDurationAr(summary.daily_activity_seconds)}</strong></div>
            <div>استخدام الأسبوع: <strong>${formatDurationAr(summary.weekly_activity_seconds)}</strong></div>
            <div>استخدام الشهر: <strong>${formatDurationAr(summary.monthly_activity_seconds)}</strong></div>
            <div>آخر امتحان: <strong>${formatActivityDateTime(summary.last_exam_at)}</strong></div>
            <div>آخر درس: <strong>${formatActivityDateTime(summary.last_lesson_at)}</strong></div>
          </div>
          <h4 style="margin:16px 0 8px 0;">الملاحظات ونقاط القوة</h4>
          <ul style="margin:0;padding-right:18px;line-height:1.9;">${(strengths.length ? strengths : ['لا توجد ملاحظات كافية حتى الآن.']).map((item: string) => `<li>${item}</li>`).join('')}</ul>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:18px;">
          <h3 style="margin:0 0 12px 0;font-size:20px;">أكثر الأقسام استخدامًا</h3>
          <ul style="margin:0;padding-right:18px;line-height:1.9;">${(top_routes.length ? top_routes : [{ active_route: 'لا توجد بيانات', duration_seconds: 0 }]).map((item: any) => `<li>${item.active_route} — ${formatDurationAr(Number(item.duration_seconds || 0))}</li>`).join('')}</ul>
        </div>
      </div>
    </section>
  `;

  return {
    student,
    summary,
    strengths,
    recent_exams,
    recent_lessons,
    top_routes,
    text: whatsappText,
    whatsapp_url,
    html,
    generated_at: new Date().toISOString(),
  };
}

function issueToken(user: any, sessionId: string) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name, sessionId }, JWT_SECRET, { expiresIn: '7d' });
}

function getUserAssignedRoles(userId: number) {
  return db.prepare(`
    SELECT r.id, r.name, r.code, r.description, r.is_system, r.is_active
    FROM staff_user_roles ur
    JOIN staff_roles r ON r.id = ur.role_id
    WHERE ur.user_id = ? AND r.is_active = 1
    ORDER BY r.name ASC
  `).all(userId) as any[];
}

function getUserPermissionKeys(userId: number) {
  const rows = db.prepare(`
    SELECT DISTINCT p.key
    FROM staff_user_roles ur
    JOIN staff_roles r ON r.id = ur.role_id AND r.is_active = 1
    JOIN staff_role_permissions rp ON rp.role_id = r.id
    JOIN staff_permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = ?
    ORDER BY p.key ASC
  `).all(userId) as Array<{ key: string }>;
  return rows.map((row) => row.key);
}

function enrichStaffUser(user: any) {
  const roles = user?.role === 'supervisor' ? getUserAssignedRoles(Number(user.id)) : [];
  const permissions = user?.role === 'admin' ? ['*'] : user?.role === 'supervisor' ? getUserPermissionKeys(Number(user.id)) : [];
  return { ...user, roles, permissions };
}

function publicUser(user: any) {
  const enriched = enrichStaffUser(user);
  return { id: enriched.id, name: enriched.name, first_name: enriched.first_name || '', second_name: enriched.second_name || '', third_name: enriched.third_name || '', email: enriched.email, phone: enriched.phone, parent_phone: enriched.parent_phone || '', role: enriched.role, grade: enriched.grade, birth_date: enriched.birth_date || '', governorate: enriched.governorate || '', study_track: enriched.study_track || '', avatar: enriched.avatar || null, gender: enriched.gender || 'male', created_at: enriched.created_at, last_seen_at: enriched.last_seen_at || null, permissions: enriched.role === 'admin' ? [] : enriched.permissions || [], roles: enriched.roles || [] };
}

function hasPermission(user: any, permissionKey: string) {
  if (!user || !permissionKey) return false;
  if (user.role === 'admin') return true;
  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  return permissions.includes(permissionKey);
}

function requirePermission(permissionKey: string) {
  return (req: any, res: any, next: any) => {
    if (!req.user || !hasPermission(req.user, permissionKey)) {
      return res.status(403).json({ error: 'لا تملك الصلاحية المطلوبة لتنفيذ هذه العملية', permission: permissionKey });
    }
    next();
  };
}

function getRequestIp(req: any) {
  return String(req.headers['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || '').split(',')[0].trim().slice(0, 120);
}

function serializeSafeMetadata(metadata: any) {
  if (!metadata) return null;
  try {
    return JSON.stringify(metadata).slice(0, 4000);
  } catch {
    return null;
  }
}

function logAdminActivity(req: any, payload: {
  action: string;
  entityType: string;
  entityId?: string | number | null;
  entityTitle?: string | null;
  section?: string | null;
  targetUserId?: number | null;
  targetRole?: string | null;
  metadata?: Record<string, any> | null;
}) {
  if (!req?.user || !isStaffRole(req.user.role)) return;
  db.prepare(`
    INSERT INTO admin_activity_logs (
      actor_user_id, actor_role, action, entity_type, entity_id, entity_title,
      section, target_user_id, target_role, metadata, ip_address, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    req.user.role,
    String(payload.action || 'general').slice(0, 80),
    String(payload.entityType || 'general').slice(0, 80),
    payload.entityId == null ? null : String(payload.entityId).slice(0, 120),
    payload.entityTitle ? String(payload.entityTitle).slice(0, 180) : null,
    payload.section ? String(payload.section).slice(0, 120) : null,
    payload.targetUserId || null,
    payload.targetRole ? String(payload.targetRole).slice(0, 50) : null,
    serializeSafeMetadata(payload.metadata || null),
    getRequestIp(req),
    String(req.headers['user-agent'] || '').slice(0, 500),
  );
}

function getSupervisorActivitySummary(options: {
  actorUserId?: number | null;
  action?: string | null;
  section?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  limit?: number;
  offset?: number;
} = {}) {
  const where: string[] = ["l.actor_role IN ('admin', 'supervisor')"];
  const params: any[] = [];
  if (options.actorUserId) { where.push('l.actor_user_id = ?'); params.push(options.actorUserId); }
  if (options.action) { where.push('l.action = ?'); params.push(options.action); }
  if (options.section) { where.push('l.section = ?'); params.push(options.section); }
  if (options.dateFrom) { where.push('datetime(l.created_at) >= datetime(?)'); params.push(options.dateFrom); }
  if (options.dateTo) { where.push('datetime(l.created_at) <= datetime(?)'); params.push(options.dateTo); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(200, Number(options.limit || 50)));
  const offset = Math.max(0, Number(options.offset || 0));

  const logs = db.prepare(`
    SELECT l.*, u.name as actor_name, t.name as target_user_name
    FROM admin_activity_logs l
    JOIN users u ON u.id = l.actor_user_id
    LEFT JOIN users t ON t.id = l.target_user_id
    ${whereSql}
    ORDER BY l.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as any[];

  const totals = db.prepare(`
    SELECT COUNT(*) as total_logs, COUNT(DISTINCT actor_user_id) as active_staff
    FROM admin_activity_logs l
    ${whereSql}
  `).get(...params) as any;

  const bySupervisor = db.prepare(`
    SELECT l.actor_user_id, u.name as actor_name, u.email, u.phone, u.role, COUNT(*) as actions_count, MAX(l.created_at) as last_activity_at
    FROM admin_activity_logs l
    JOIN users u ON u.id = l.actor_user_id
    ${whereSql}
    GROUP BY l.actor_user_id, u.name, u.email, u.phone, u.role
    ORDER BY actions_count DESC, last_activity_at DESC
    LIMIT 25
  `).all(...params) as any[];

  const byAction = db.prepare(`
    SELECT l.action, COUNT(*) as total
    FROM admin_activity_logs l
    ${whereSql}
    GROUP BY l.action
    ORDER BY total DESC, l.action ASC
    LIMIT 20
  `).all(...params) as any[];

  const inactiveSupervisors = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.last_login, MAX(l.created_at) as last_activity_at
    FROM users u
    LEFT JOIN admin_activity_logs l ON l.actor_user_id = u.id
    WHERE u.role = 'supervisor'
    GROUP BY u.id, u.name, u.email, u.phone, u.last_login
    HAVING MAX(l.created_at) IS NULL OR datetime(MAX(l.created_at)) < datetime('now', '-7 day')
    ORDER BY COALESCE(MAX(l.created_at), '1970-01-01') ASC
    LIMIT 20
  `).all() as any[];

  return { logs, totals, by_supervisor: bySupervisor, by_action: byAction, inactive_supervisors: inactiveSupervisors };
}

function shouldRunSchedule(schedule: any) {
  if (!schedule || !schedule.is_enabled) return false;
  const now = new Date();
  const currentHour = now.getHours();
  if (currentHour < Number(schedule.hour_of_day || 0)) return false;
  const lastSent = schedule.last_sent_at ? new Date(schedule.last_sent_at) : null;
  const diffMs = lastSent ? now.getTime() - lastSent.getTime() : Number.POSITIVE_INFINITY;
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = diffHours / 24;
  if (schedule.frequency === 'hourly') return diffHours >= 1;
  if (schedule.frequency === 'weekly') {
    const day = now.getDay() === 0 ? 7 : now.getDay();
    return day === Number(schedule.day_of_week || 1) && diffDays >= 6.5;
  }
  return diffDays >= 0.9;
}

function dispatchScheduledSupervisorReports() {
  const schedules = db.prepare(`
    SELECT s.*, u.name as admin_name
    FROM admin_report_schedules s
    JOIN users u ON u.id = s.admin_user_id
    WHERE s.is_enabled = 1
  `).all() as any[];
  for (const schedule of schedules) {
    if (!shouldRunSchedule(schedule)) continue;
    const summary = getSupervisorActivitySummary({ limit: 10 });
    const top = (summary.by_supervisor || []).slice(0, 3).map((item: any) => `${item.actor_name}: ${item.actions_count} عملية`).join(' • ');
    const inactive = (summary.inactive_supervisors || []).slice(0, 3).map((item: any) => item.name).join('، ');
    const message = [
      `نشاط المشرفين خلال آخر متابعة: ${Number(summary.totals?.total_logs || 0)} عملية.`,
      top ? `الأكثر نشاطاً: ${top}.` : 'لا توجد عمليات مسجلة بعد.',
      inactive ? `يحتاجون متابعة: ${inactive}.` : 'لا يوجد مشرفون غير نشطين حالياً.'
    ].join(' ');
    db.prepare(`
      INSERT INTO notifications (user_id, type, title, message, target_type, target_route, metadata)
      VALUES (?, 'admin_supervisor_report', 'متابعة المشرفين', ?, 'internal_report', 'manage-supervisors', ?)
    `).run(schedule.admin_user_id, message, serializeSafeMetadata({ schedule_id: schedule.id, total_logs: summary.totals?.total_logs || 0 }));
    db.prepare('UPDATE admin_report_schedules SET last_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(schedule.id);
  }
}

function parseJsonArray(value: any) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isUnlimitedAttempts(exam: any) {
  return String(exam?.attempts_mode || 'limited') === 'unlimited';
}

function getAttemptsAllowed(exam: any) {
  if (isUnlimitedAttempts(exam)) return Number.POSITIVE_INFINITY;
  return Math.max(1, Number(exam?.attempts_allowed || 1));
}

function getAttemptsLabel(exam: any) {
  return isUnlimitedAttempts(exam) ? 'غير محدود' : String(Math.max(1, Number(exam?.attempts_allowed || 1)));
}

function getAttemptsUsed(userId: number, examId: number) {
  const row = db.prepare('SELECT attempts_used FROM exam_attempt_trackers WHERE user_id = ? AND exam_id = ?').get(userId, examId) as any;
  return Number(row?.attempts_used || 0);
}

function touchAttempt(userId: number, examId: number) {
  db.prepare(`
    INSERT INTO exam_attempt_trackers (user_id, exam_id, attempts_used, updated_at)
    VALUES (?, ?, 1, CURRENT_TIMESTAMP)
    ON CONFLICT(user_id, exam_id) DO UPDATE SET
      attempts_used = attempts_used + 1,
      updated_at = CURRENT_TIMESTAMP
  `).run(userId, examId);
}

function getNextAttemptNumber(userId: number, examId: number) {
  return getAttemptsUsed(userId, examId) + 1;
}

function resolveExamLessonIds(exam: any) {
  const ids = parseJsonArray(exam?.related_lesson_ids).map((item: any) => Number(item)).filter((item: number) => item > 0);
  if (exam?.lesson_id && !ids.includes(Number(exam.lesson_id))) ids.unshift(Number(exam.lesson_id));
  return ids;
}

function resolveExamLessonTitles(exam: any) {
  const ids = resolveExamLessonIds(exam);
  if (!ids.length) return [];
  const stmt = db.prepare(`SELECT id, title FROM lessons WHERE id IN (${ids.map(() => '?').join(',')})`);
  const rows = stmt.all(...ids) as any[];
  const byId = new Map(rows.map((row) => [Number(row.id), row.title]));
  return ids.map((id) => byId.get(Number(id))).filter(Boolean);
}

function normalizeWhatsAppPhone(phone: string) {
  return String(phone || '').replace(/[^0-9+]/g, '').trim();
}

function escapeWhatsAppText(text: string) {
  return encodeURIComponent(text);
}

function isUserOnline(lastSeenAt?: string | null) {
  if (!lastSeenAt) return false;
  return Date.now() - new Date(lastSeenAt).getTime() <= 2 * 60 * 1000;
}

function getOrCreateConversation(studentId: number) {
  let conversation = db.prepare('SELECT * FROM chat_conversations WHERE student_id = ?').get(studentId) as any;
  if (!conversation) {
    const result = db.prepare('INSERT INTO chat_conversations (student_id, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)').run(studentId);
    conversation = db.prepare('SELECT * FROM chat_conversations WHERE id = ?').get(result.lastInsertRowid) as any;
  }
  return conversation;
}

function assertConversationAccess(reqUser: any, conversationId: number) {
  const conversation = db.prepare('SELECT * FROM chat_conversations WHERE id = ?').get(conversationId) as any;
  if (!conversation) return { error: 'المحادثة غير موجودة' };
  if (!isStaffRole(reqUser?.role) && Number(conversation.student_id) !== Number(reqUser?.id)) return { error: 'غير مصرح لك بهذه المحادثة' };
  return { conversation };
}

function getConversationMeta(conversationId: number) {
  return db.prepare(`
    SELECT c.*, u.id as student_id, u.name as student_name, u.phone as student_phone, u.grade as student_grade, u.avatar as student_avatar, u.last_seen_at as student_last_seen_at,
      (
        SELECT cm.body FROM chat_messages cm
        WHERE cm.conversation_id = c.id AND cm.is_deleted_for_student = 0 AND cm.is_deleted_for_staff = 0
        ORDER BY cm.created_at DESC, cm.id DESC LIMIT 1
      ) as last_message_body,
      (
        SELECT cm.message_type FROM chat_messages cm
        WHERE cm.conversation_id = c.id AND cm.is_deleted_for_student = 0 AND cm.is_deleted_for_staff = 0
        ORDER BY cm.created_at DESC, cm.id DESC LIMIT 1
      ) as last_message_type,
      (
        SELECT cm.attachment_name FROM chat_messages cm
        WHERE cm.conversation_id = c.id AND cm.is_deleted_for_student = 0 AND cm.is_deleted_for_staff = 0
        ORDER BY cm.created_at DESC, cm.id DESC LIMIT 1
      ) as last_attachment_name,
      (
        SELECT cm.created_at FROM chat_messages cm
        WHERE cm.conversation_id = c.id AND cm.is_deleted_for_student = 0 AND cm.is_deleted_for_staff = 0
        ORDER BY cm.created_at DESC, cm.id DESC LIMIT 1
      ) as last_message_at,
      EXISTS(SELECT 1 FROM chat_blocks b WHERE b.student_id = c.student_id) as is_blocked
    FROM chat_conversations c
    JOIN users u ON u.id = c.student_id
    WHERE c.id = ?
  `).get(conversationId) as any;
}

function mapConversationForViewer(conversation: any, viewerRole: string) {
  if (!conversation) return null;
  const unreadCount = Number((db.prepare(`
    SELECT COUNT(*) as count
    FROM chat_messages
    WHERE conversation_id = ?
      AND sender_role ${viewerRole === 'student' ? '!= ?' : '= ?'}
      AND ${viewerRole === 'student' ? 'is_deleted_for_student = 0' : 'is_deleted_for_staff = 0'}
      AND ${viewerRole === 'student' ? 'read_by_student_at IS NULL' : 'read_by_staff_at IS NULL'}
  `).get(conversation.id, viewerRole === 'student' ? 'student' : 'student') as any)?.count || 0);
  return {
    id: conversation.id,
    student_id: conversation.student_id,
    student_name: conversation.student_name,
    student_phone: conversation.student_phone,
    student_grade: conversation.student_grade,
    student_avatar: conversation.student_avatar,
    last_message: conversation.last_message_type === 'file' ? (conversation.last_attachment_name || 'مرفق') : (conversation.last_message_body || ''),
    last_message_type: conversation.last_message_type || 'text',
    last_message_at: conversation.last_message_at || conversation.updated_at,
    unread_count: unreadCount,
    is_blocked: !!conversation.is_blocked,
    student_online: isUserOnline(conversation.student_last_seen_at),
    student_last_seen_at: conversation.student_last_seen_at || null,
  };
}

function markConversationRead(conversationId: number, viewerRole: string) {
  if (viewerRole === 'student') {
    db.prepare("UPDATE chat_messages SET read_by_student_at = COALESCE(read_by_student_at, CURRENT_TIMESTAMP) WHERE conversation_id = ? AND sender_role != 'student' AND is_deleted_for_student = 0").run(conversationId);
  } else {
    db.prepare("UPDATE chat_messages SET read_by_staff_at = COALESCE(read_by_staff_at, CURRENT_TIMESTAMP) WHERE conversation_id = ? AND sender_role = 'student' AND is_deleted_for_staff = 0").run(conversationId);
  }
}

function getCertificateRewardLabel(rank: number | null | undefined) {
  const settings = getPlatformSettings();
  if (Number(rank) === 1) return settings.certificate_reward_first || DEFAULT_PLATFORM_SETTINGS.certificate_reward_first;
  if (Number(rank) === 2) return settings.certificate_reward_second || DEFAULT_PLATFORM_SETTINGS.certificate_reward_second;
  if (Number(rank) === 3) return settings.certificate_reward_third || DEFAULT_PLATFORM_SETTINGS.certificate_reward_third;
  return settings.certificate_reward_default || DEFAULT_PLATFORM_SETTINGS.certificate_reward_default;
}

function buildCertificateData(result: any, userName: string, certificateSubject: string, leaderboardRank?: number | null) {
  const total = Number(result.total_possible || result.totalPossible || 0);
  const score = Number(result.score || 0);
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  return {
    student_name: userName,
    certificate_subject: certificateSubject,
    score,
    total,
    percentage,
    leaderboard_rank: leaderboardRank || null,
    reward_label: getCertificateRewardLabel(leaderboardRank),
    issued_at: new Date().toISOString()
  };
}

function getExamFeedback(result: any) {
  const total = Number(result.total_possible || result.totalPossible || 0);
  const score = Number(result.score || 0);
  const percentage = total > 0 ? (score / total) * 100 : 0;
  if (result.status === 'pending_review') {
    return 'تم استلام إجاباتك، وسيتم إشعارك فور انتهاء المراجعة.';
  }
  if (result.status === 'pass') {
    if (percentage >= 95) return 'أداء ممتاز جداً، استمر بنفس القوة.';
    const missing = Math.max(0, total - score);
    return missing > 0 ? `مبروك، أنت نجحت! كنت تحتاج فقط ${missing} درجة إضافية للوصول للدرجة النهائية.` : 'مبروك، حصلت على الدرجة النهائية.';
  }
  return 'لا تقلق، هذه ليست النهاية. راجع الدرس جيداً ثم أعد المحاولة بثقة.';
}

function getLeaderboardForGrade(grade: string, limit = 3) {
  const automatic = db.prepare(`
    SELECT u.id, u.name, u.avatar, u.grade,
           ROUND(AVG(CASE WHEN er.total_possible > 0 THEN (er.score * 100.0 / er.total_possible) ELSE 0 END), 2) as avg_percentage,
           MIN(CASE WHEN er.duration_seconds > 0 THEN er.duration_seconds ELSE 999999 END) as best_duration_seconds,
           COUNT(er.id) as exams_count
    FROM exam_results er
    JOIN exams e ON e.id = er.exam_id
    JOIN users u ON u.id = er.user_id
    WHERE u.role = 'student' AND u.grade = ? AND er.status IN ('pass', 'pending_review')
    GROUP BY u.id
    HAVING exams_count > 0
    ORDER BY avg_percentage DESC, best_duration_seconds ASC, MAX(er.completed_at) ASC
    LIMIT ?
  `).all(grade, limit) as any[];

  const highlighted = db.prepare(`
    SELECT u.id, u.name, u.avatar, u.grade, 100 as avg_percentage, 0 as best_duration_seconds, 0 as exams_count, 1 as is_manual
    FROM leaderboard_highlights lh
    JOIN users u ON u.id = lh.user_id
    WHERE lh.grade = ? AND lh.is_active = 1
    ORDER BY lh.created_at DESC
  `).all(grade) as any[];

  const merged: any[] = [];
  const seen = new Set<number>();
  [...highlighted, ...automatic].forEach((item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push(item);
  });
  return merged.slice(0, limit).map((item, index) => ({ ...item, rank: index + 1 }));
}

function getExamLeaderboard(examId: number, limit = 3) {
  return db.prepare(`
    SELECT er.user_id as id,
           u.name,
           u.avatar,
           u.grade,
           ROUND(CASE WHEN er.total_possible > 0 THEN (er.score * 100.0 / er.total_possible) ELSE 0 END, 2) as percentage,
           CASE WHEN er.duration_seconds > 0 THEN er.duration_seconds ELSE 999999 END as duration_seconds,
           er.completed_at
    FROM exam_results er
    JOIN users u ON u.id = er.user_id
    WHERE er.exam_id = ?
      AND u.role = 'student'
      AND er.status = 'pass'
    ORDER BY percentage DESC, duration_seconds ASC, er.completed_at ASC, er.id ASC
    LIMIT ?
  `).all(examId, limit) as any[];
}

function getExamRankForUser(examId: number, userId: number, limit = 3) {
  const leaderboard = getExamLeaderboard(examId, Math.max(limit, 10));
  const match = leaderboard.find((item: any) => Number(item.id) === Number(userId));
  return match ? (leaderboard.findIndex((item: any) => Number(item.id) === Number(userId)) + 1) : null;
}

function notifyUser(
  userId: number,
  type: string,
  title: string,
  message: string,
  options: { target_type?: string; target_id?: number; target_route?: string; metadata?: any } = {}
) {
  const { target_type = null, target_id = null, target_route = null, metadata = null } = options;
  const insert = db.prepare(
    'INSERT INTO notifications (user_id, type, title, message, target_type, target_id, target_route, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, type, title, message, target_type, target_id, target_route, metadata ? JSON.stringify(metadata) : null);

  const created = db.prepare('SELECT * FROM notifications WHERE id = ?').get(insert.lastInsertRowid) as any;
  if (created && String(type || '') !== 'new_message') {
    broadcastLiveUpdate({
      method: 'POST',
      path: '/api/notifications',
      user_id: userId,
      notification: created,
      event_key: `notification:${created.id}`
    });
  }
}

function notifyStaff(
  type: string,
  title: string,
  message: string,
  options: { target_type?: string; target_id?: number; target_route?: string; metadata?: any } = {}
) {
  const staff = db.prepare("SELECT id FROM users WHERE role IN ('admin', 'supervisor')").all() as any[];
  staff.forEach((member) => notifyUser(member.id, type, title, message, options));
}

function getUnreadMessagesSummary(reqUser: any) {
  if (!reqUser?.id) return { unread_count: 0, unread_conversations: 0 };
  const isStaff = isStaffRole(reqUser.role);
  const unreadCondition = isStaff
    ? "m.sender_role = 'student' AND m.is_deleted_for_staff = 0 AND m.read_by_staff_at IS NULL AND c.deleted_by_staff = 0"
    : "m.sender_role != 'student' AND m.is_deleted_for_student = 0 AND m.read_by_student_at IS NULL AND c.deleted_by_student = 0";
  const studentScope = isStaff ? '' : 'AND c.student_id = ?';
  const params = isStaff ? [] : [reqUser.id];

  const unreadCount = Number(
    (db.prepare(`
      SELECT COUNT(*) as count
      FROM chat_messages m
      JOIN chat_conversations c ON c.id = m.conversation_id
      WHERE ${unreadCondition} ${studentScope}
    `).get(...params) as any)?.count || 0
  );

  const unreadConversations = Number(
    (db.prepare(`
      SELECT COUNT(DISTINCT c.id) as count
      FROM chat_messages m
      JOIN chat_conversations c ON c.id = m.conversation_id
      WHERE ${unreadCondition} ${studentScope}
    `).get(...params) as any)?.count || 0
  );

  return { unread_count: unreadCount, unread_conversations: unreadConversations };
}

function isStaffRole(role?: string) {
  return role === 'admin' || role === 'supervisor';
}

const VALID_GRADES = ['1st_prep', '2nd_prep', '3rd_prep', '1st_sec', '2nd_sec', '3rd_sec'];
const VALID_LESSON_TYPES = ['free', 'paid', 'code'];
const VALID_CONTENT_CATEGORIES = ['بلاغة', 'أدب', 'نحو', 'نصوص', 'قراءة متحررة', 'نصوص متحررة', 'تعبير', 'قصة'];
const VALID_CODE_TYPES = ['lesson', 'single_lesson', 'lessons_bundle', 'courses_bundle', 'term', 'annual'];
const TERM_SCOPES = ['term_1', 'term_2'];
const VALID_QUESTION_TYPES = ['mcq', 'true_false', 'essay'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EGYPT_MOBILE_REGEX = /^(?:\+20|20|0)?1[0125][0-9]{8}$/;
const NAME_PART_REGEX = /^[A-Za-z\u0600-\u06FF]+(?:[ '-][A-Za-z\u0600-\u06FF]+)*$/;
const PASSWORD_LOWER_REGEX = /[a-z]/;
const PASSWORD_UPPER_REGEX = /[A-Z]/;
const PASSWORD_DIGIT_REGEX = /\d/;

interface LessonAttachmentPayload {
  url: string;
  name: string;
}

interface LessonPayload {
  title: string;
  description: string;
  video_url: string;
  uploaded_video_url?: string;
  image_url: string;
  grade: string;
  type: string;
  price: number;
  course_id?: number | null;
  exam_id?: number | null;
  attachments?: LessonAttachmentPayload[];
  term_scope?: string;
  category?: string;
}

interface TeacherPostPayload {
  content: string;
  image_url: string;
  attachment_url: string;
  attachment_name: string;
  target_grade: string;
}

interface ExamPayload {
  lesson_id: number | null;
  title: string;
  grade: string;
  time_limit: number;
  pass_mark: number;
  start_date: string | null;
  end_date: string | null;
  status?: string;
  exam_type?: string;
  related_lesson_ids?: number[];
  attempts_allowed?: number | null;
  attempts_mode?: 'limited' | 'unlimited';
  show_certificates?: boolean;
  show_ranking?: boolean;
  term_scope?: string;
  certificate_subject?: string;
  category?: string;
}

interface CoursePayload {
  name: string;
  grade: string;
  image_url: string;
}

interface QuestionPayload {
  type: string;
  content: string;
  points: number;
  options: { text: string; isCorrect: boolean }[];
}

type ValidationResult<T> = { error: string } | { value: T };

function isValidGrade(grade?: string) {
  return VALID_GRADES.includes(String(grade || '').trim());
}

const VALID_GOVERNORATES = ['alexandria','cairo','giza','beheira','dakahlia','gharbia','kafr_el_sheikh','sharqia','monufia','qalyubia','port_said','ismailia','suez','damietta','minya','assiut','sohag','qena','luxor','aswan'];
const VALID_STUDY_TRACKS = ['scientific', 'literary'];
function isSecondaryGrade(grade?: string) { return String(grade || '').includes('_sec'); }
function isValidGovernorate(governorate?: string) { return VALID_GOVERNORATES.includes(String(governorate || '').trim()); }
function normalizeStudyTrack(value: unknown) { const track = String(value || '').trim(); return VALID_STUDY_TRACKS.includes(track) ? track : ''; }
function isValidBirthDate(value?: string) { if (!value) return false; const parsed = new Date(String(value)); if (Number.isNaN(parsed.getTime())) return false; return parsed.getTime() <= Date.now(); }

function isValidLessonType(type?: string) {
  return VALID_LESSON_TYPES.includes(String(type || '').trim());
}

function isValidQuestionType(type?: string) {
  return VALID_QUESTION_TYPES.includes(String(type || '').trim());
}

function clampText(value: unknown, maxLength: number) {
  return String(value || '').trim().slice(0, maxLength);
}

function parsePositiveInt(value: unknown, fallback = 0) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.floor(parsed));
}

function parsePrice(value: unknown) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Number(parsed.toFixed(2));
}

function parseIsoDate(value: unknown) {
  if (!value) return null;
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function isValidEmail(email: string) {
  return EMAIL_REGEX.test(email);
}

function normalizeEgyptPhone(phone: string) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.length === 11 && digits.startsWith('01')) return digits;
  return digits;
}

function isValidPhone(phone: string) {
  return EGYPT_MOBILE_REGEX.test(String(phone || '').trim());
}

function isStrongPassword(password: string) {
  const value = String(password || '');
  return value.length >= 8 && PASSWORD_LOWER_REGEX.test(value) && PASSWORD_UPPER_REGEX.test(value) && PASSWORD_DIGIT_REGEX.test(value);
}

function getPasswordValidationMessage(password: string) {
  if (String(password || '').length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
  if (!PASSWORD_LOWER_REGEX.test(password) || !PASSWORD_UPPER_REGEX.test(password) || !PASSWORD_DIGIT_REGEX.test(password)) {
    return 'كلمة المرور يجب أن تحتوي على حرف كبير وحرف صغير ورقم واحد على الأقل';
  }
  return '';
}

function isValidNamePart(value: string) {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 30) return false;
  return NAME_PART_REGEX.test(trimmed);
}

function isValidFullNameParts(parts: string[]) {
  return Array.isArray(parts) && parts.length >= 3 && parts.every(isValidNamePart);
}

function getClientKey(req: any) {
  return String(req.ip || req.headers['x-forwarded-for'] || 'global');
}

function validateContactMessagePayload(body: any) {
  const name = clampText(body?.name, 120);
  const email = normalizeEmail(body?.email);
  const phone = normalizeEgyptPhone(body?.phone || '');
  const message = clampText(body?.message, 2000);
  if (!name || name.length < 3) return { error: 'الاسم مطلوب بشكل صحيح' };
  if (!isValidEmail(email)) return { error: 'البريد الإلكتروني غير صحيح' };
  if (phone && !isValidPhone(phone)) return { error: 'رقم الهاتف غير صحيح' };
  if (!message || message.length < 10) return { error: 'الرسالة قصيرة جداً' };
  return { value: { name, email, phone, message } };
}

const requestBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(options: { windowMs: number; max: number; keyPrefix: string }) {
  return (req: any, res: any, next: any) => {
    const now = Date.now();
    const key = `${options.keyPrefix}:${getClientKey(req)}`;
    const current = requestBuckets.get(key);
    if (!current || current.resetAt <= now) {
      requestBuckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }
    if (current.count >= options.max) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً، حاول لاحقاً' });
    }
    current.count += 1;
    requestBuckets.set(key, current);
    next();
  };
}

function validateLessonPayload(body: any): ValidationResult<LessonPayload> {
  const title = clampText(body?.title, 180);
  const description = clampText(body?.description, 2000);
  const video_url = clampText(body?.video_url, 1000);
  const uploaded_video_url = body?.uploaded_video_url ? validateProfileMediaPath(body.uploaded_video_url) : '';
  const image_url = validateProfileMediaPath(body?.image_url);
  const grade = clampText(body?.grade, 50);
  const type = clampText(body?.type || 'free', 20).toLowerCase();
  const price = parsePrice(body?.price || 0);
  const course_id = body?.course_id ? parsePositiveInt(body.course_id) : null;
  const category = VALID_CONTENT_CATEGORIES.includes(String(body?.category || '').trim()) ? String(body?.category).trim() : 'نحو';
  const term_scope = TERM_SCOPES.includes(String(body?.term_scope || 'term_1')) ? String(body?.term_scope || 'term_1') : 'term_1';
  const rawExamId = body?.exam_id !== undefined && body?.exam_id !== null && String(body?.exam_id).trim() !== ''
    ? parsePositiveInt(body.exam_id)
    : 0;
  const exam_id = rawExamId > 0 ? rawExamId : null;
  const attachments = Array.isArray(body?.attachments)
    ? body.attachments
        .map((attachment: any) => ({
          url: validateProfileMediaPath(attachment?.url),
          name: clampText(attachment?.name, 255),
        }))
        .filter((attachment: any) => attachment.url && attachment.name)
    : [];

  if (!title) return { error: 'عنوان الدرس مطلوب' };
  if (!isValidGrade(grade)) return { error: 'الصف الدراسي غير صالح' };
  if (!isValidLessonType(type)) return { error: 'نوع الدرس غير صالح' };
  if ((type === 'paid' || type === 'code') && price <= 0) return { error: 'سعر الدرس يجب أن يكون أكبر من صفر للدروس المدفوعة أو بالكود' };
  if (exam_id) {
    const examExists = db.prepare('SELECT id FROM exams WHERE id = ?').get(exam_id) as any;
    if (!examExists) return { error: 'الامتحان المختار غير صالح' };
  }
  return { value: { title, description, video_url, uploaded_video_url, image_url, grade, type, price, course_id, exam_id, attachments, term_scope, category } };
}


function validateTeacherPostPayload(body: any): ValidationResult<TeacherPostPayload> {
  const content = clampText(body?.content, 2000);
  const image_url = validateProfileMediaPath(body?.image_url);
  const attachment_url = validateProfileMediaPath(body?.attachment_url);
  const attachment_name = clampText(body?.attachment_name, 255);
  const target_grade = body?.target_grade === 'all' ? 'all' : clampText(body?.target_grade, 50);

  if (!content) return { error: 'نص المنشور مطلوب' };
  if (target_grade !== 'all' && !isValidGrade(target_grade)) return { error: 'المرحلة المستهدفة غير صالحة' };

  return { value: { content, image_url, attachment_url, attachment_name, target_grade } };
}

function validateCoursePayload(body: any): ValidationResult<CoursePayload> {
  const name = clampText(body?.name, 180);
  const grade = clampText(body?.grade, 50);
  const image_url = validateProfileMediaPath(body?.image_url);

  if (!name) return { error: 'اسم الكورس مطلوب' };
  if (!isValidGrade(grade)) return { error: 'الصف الدراسي غير صالح' };

  return { value: { name, grade, image_url } };
}

function validateExamPayload(body: any, linkedLessonGrade?: string | null): ValidationResult<ExamPayload> {
  const title = clampText(body?.title, 180);
  const certificate_subject = clampText(body?.certificate_subject, 80);
  const grade = clampText(linkedLessonGrade || body?.grade, 50);
  const time_limit = parsePositiveInt(body?.time_limit || 0);
  const pass_mark = Math.min(100, Math.max(0, parsePositiveInt(body?.pass_mark || 50)));
  const start_date = parseIsoDate(body?.start_date);
  const end_date = parseIsoDate(body?.end_date);
  const lesson_id = body?.lesson_id ? parsePositiveInt(body.lesson_id) : null;
  const exam_type = ['lesson', 'comprehensive'].includes(String(body?.exam_type || 'lesson')) ? String(body?.exam_type || 'lesson') : 'lesson';
  const related_lesson_ids = Array.isArray(body?.related_lesson_ids) ? body.related_lesson_ids.map((item: any) => parsePositiveInt(item)).filter((item: number) => item > 0) : [];
  const attempts_mode = String(body?.attempts_mode || 'limited') === 'unlimited' ? 'unlimited' : 'limited';
  const attempts_allowed = attempts_mode === 'unlimited' ? null : Math.max(1, parsePositiveInt(body?.attempts_allowed || 1, 1));
  const show_certificates = !!body?.show_certificates;
  const show_ranking = !!body?.show_ranking;
  const term_scope = TERM_SCOPES.includes(String(body?.term_scope || 'term_1')) ? String(body?.term_scope || 'term_1') : 'term_1';
  const category = VALID_CONTENT_CATEGORIES.includes(String(body?.category || '').trim()) ? String(body?.category).trim() : 'نحو';

  if (!title) return { error: 'عنوان الامتحان مطلوب' };
  if (!isValidGrade(grade)) return { error: 'يجب اختيار الصف الدراسي للامتحان' };
  if (start_date && end_date && new Date(start_date) > new Date(end_date)) return { error: 'تاريخ بداية الامتحان يجب أن يسبق تاريخ النهاية' };
  if (exam_type === 'lesson' && !lesson_id) return { error: 'اختر درساً مرتبطاً أو حدد الامتحان الشامل' };
  if (exam_type === 'comprehensive' && !related_lesson_ids.length && !lesson_id) return { error: 'اختر درساً واحداً على الأقل للامتحان الشامل' };

  const status = String(body?.status || '').trim().toLowerCase();
  return { value: { lesson_id, title, grade, time_limit, pass_mark, start_date, end_date, status, exam_type, related_lesson_ids, attempts_allowed, attempts_mode, show_certificates, show_ranking, term_scope, certificate_subject, category } };
}


function validateQuestionPayload(body: any): ValidationResult<QuestionPayload> {
  const type = clampText(body?.type, 30);
  const content = clampText(body?.content, 5000);
  const points = Math.max(1, parsePositiveInt(body?.points || 1, 1));
  const options = Array.isArray(body?.options)
    ? body.options
        .map((opt: any) => ({ text: clampText(opt?.text, 500), isCorrect: !!opt?.isCorrect }))
        .filter((opt: any) => opt.text)
    : [];

  if (!isValidQuestionType(type)) return { error: 'نوع السؤال غير صالح' };
  if (!content) return { error: 'نص السؤال مطلوب' };
  if (type !== 'essay') {
    if (options.length < 2) return { error: 'يجب إضافة خيارين على الأقل' };
    if (!options.some((opt: any) => opt.isCorrect)) return { error: 'يجب تحديد إجابة صحيحة واحدة على الأقل' };
  }

  return { value: { type, content, points, options } };
}

function validateProfileMediaPath(value: unknown) {
  const normalized = clampText(value, 300);
  if (!normalized) return '';
  if (normalized.startsWith('/uploads/')) return normalized;
  return '';
}

function saveLessonAttachments(lessonId: number, attachments: LessonAttachmentPayload[]) {
  db.prepare('DELETE FROM lesson_attachments WHERE lesson_id = ?').run(lessonId);
  const insert = db.prepare('INSERT INTO lesson_attachments (lesson_id, url, file_name) VALUES (?, ?, ?)');
  attachments
    .filter((attachment) => attachment.url && attachment.name)
    .forEach((attachment) => insert.run(lessonId, attachment.url, attachment.name));
}

function detectLessonVideoProvider(rawUrl: string) {
  const url = String(rawUrl || '').trim().toLowerCase();
  if (!url) return 'unknown';
  if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('youtube-nocookie.com')) return 'youtube';
  if (url.endsWith('.m3u8')) return 'hls';
  if (url.endsWith('.mp4') || url.endsWith('.webm') || url.endsWith('.ogg')) return 'html5';
  if (url.startsWith('/uploads/')) return 'html5';
  return 'external';
}

function extractYouTubeVideoId(rawUrl: string) {
  const input = String(rawUrl || '').trim();
  if (!input) return '';
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{6,})/i,
    /[?&]v=([A-Za-z0-9_-]{6,})/i,
  ];
  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match?.[1]) return match[1];
  }
  return '';
}

function buildLessonPlaybackPayload(lesson: any, user: any) {
  const provider = detectLessonVideoProvider(lesson?.video_url || '');
  const watermarkText = `${user?.name || 'طالب'} • ${user?.grade || ''} • ${new Date().toLocaleString('ar-EG')}`.trim();
  if (provider === 'youtube') {
    const videoId = extractYouTubeVideoId(lesson.video_url || '');
    if (!videoId) {
      return {
        provider: 'invalid',
        title: lesson.title,
        description: lesson.description || '',
        message: 'رابط فيديو يوتيوب غير صالح',
        watermark_text: watermarkText,
      };
    }
    return {
      provider: 'youtube',
      title: lesson.title,
      description: lesson.description || '',
      embed_url: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&enablejsapi=1&controls=1`,
      protection: {
        disable_download: true,
        disable_context_menu: true,
        watermark: true,
        provider_branding_controlled_by_source: true,
      },
      watermark_text: watermarkText,
    };
  }

  return {
    provider: provider === 'unknown' ? 'external' : provider,
    title: lesson.title,
    description: lesson.description || '',
    stream_url: lesson.video_url || '',
    protection: {
      disable_download: true,
      disable_context_menu: true,
      disable_picture_in_picture: true,
      disable_remote_playback: true,
      watermark: true,
    },
    watermark_text: watermarkText,
  };
}

function getActiveSubscription(userId: number, lessonId: number) {
  return db.prepare(`
    SELECT * FROM subscriptions
    WHERE user_id = ? AND lesson_id = ?
      AND (expires_at IS NULL OR datetime(expires_at) >= datetime('now'))
    ORDER BY activated_at DESC
    LIMIT 1
  `).get(userId, lessonId) as any;
}

function getLessonAccess(userId: number, lesson: any) {
  if (!lesson) return { canAccess: false, reason: 'الدرس غير موجود', subscription: null };
  if (lesson.type === 'free') return { canAccess: true, reason: '', subscription: null };

  const subscription = getActiveSubscription(userId, lesson.id);
  if (!subscription) {
    return {
      canAccess: false,
      reason: lesson.type === 'paid' ? 'يتطلب هذا الدرس اشتراكاً أو تفعيل وصول يدوي من المدرس' : 'يتطلب هذا الدرس كود تفعيل صالح',
      subscription: null,
    };
  }

  return { canAccess: true, reason: '', subscription };
}

function mapLessonForStudent(lesson: any, userId: number) {
  const access = getLessonAccess(userId, lesson);
  const saved = db.prepare('SELECT 1 FROM saved_lessons WHERE user_id = ? AND lesson_id = ?').get(userId, lesson.id) as any;
  const progress = db.prepare('SELECT progress_percent, completed_at, last_watched_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?').get(userId, lesson.id) as any;
  return {
    ...lesson,
    can_access: access.canAccess,
    access_reason: access.reason,
    is_saved: !!saved,
    is_subscribed: !!access.subscription,
    progress_percent: progress?.progress_percent || 0,
    is_completed: !!progress?.completed_at,
    has_video: !!lesson.video_url,
    video_provider: access.canAccess ? detectLessonVideoProvider(lesson.video_url || '') : null,
    video_url: null,
  };
}

const DEFAULT_PLATFORM_SETTINGS: Record<string, string> = {
  platform_name: 'الدكتور في اللغة العربية',
  platform_tagline: 'تجربة تعليمية حديثة بخلفيات متحركة وألوان مريحة للعين',
  platform_owner_name: 'الدكتور إسماعيل أحمد',
  platform_owner_title: 'الدكتور في اللغة العربية',
  primary_color: '#2563eb',
  secondary_color: '#06b6d4',
  accent_color: '#60a5fa',
  background_image_url: '',
  logo_image_url: '',
  certificate_template_url: '/exam-reward-certificate.jpg',
  certificate_reward_first: 'مكافأة المركز الأول',
  certificate_reward_second: 'مكافأة المركز الثاني',
  certificate_reward_third: 'مكافأة المركز الثالث',
  certificate_reward_default: 'مكافأة الامتحان',
  contact_phone: '+201000000000',
  contact_whatsapp: 'https://wa.me/201000000000',
  contact_facebook: 'https://facebook.com/',
  contact_instagram: 'https://instagram.com/',
  contact_youtube: 'https://youtube.com/',
  contact_email: 'support@alraed.com',
  active_term_mode: 'all',
  featured_login_course_id: '',
  home_page_content: '',
  theme_preset: 'royal-sapphire',
  theme_default_mode: 'dark'
};

function getPlatformSettings() {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{ key: string; value: string }>;
  return rows.reduce((acc, row) => {
    acc[row.key] = row.value;
    return acc;
  }, { ...DEFAULT_PLATFORM_SETTINGS } as Record<string, string>);
}

function getActiveTermMode() {
  const mode = String(getPlatformSettings().active_term_mode || 'all');
  return ['all', 'term_1', 'term_2'].includes(mode) ? mode : 'all';
}

function shouldIncludeByActiveTerm(termScope?: string | null) {
  const activeMode = getActiveTermMode();
  if (activeMode === 'all') return true;
  return String(termScope || 'term_1') === activeMode;
}

function savePlatformSettings(payload: Record<string, unknown>) {
  const allowedKeys = Object.keys(DEFAULT_PLATFORM_SETTINGS);
  const insert = db.prepare(`
    INSERT INTO platform_settings (key, value, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
  `);
  allowedKeys.forEach((key) => {
    if (payload[key] !== undefined) {
      const maxLength = key === 'home_page_content' ? 50000 : ['background_image_url', 'logo_image_url', 'certificate_template_url'].includes(key) ? 2000 : 500;
      insert.run(key, clampText(payload[key], maxLength));
    }
  });
}

async function startServer() {
  const app = express();
  ensureUploadsDir();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: MAX_JSON_BODY_SIZE }));
  app.use(express.urlencoded({ extended: true, limit: MAX_URLENCODED_BODY_SIZE }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (IS_PRODUCTION) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
  app.use(cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }));
  app.use('/uploads', express.static(uploadsDir, { maxAge: '1d' }));


  app.get('/api/live', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}

`);
    liveClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(keepAlive);
        liveClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(keepAlive);
      liveClients.delete(res);
      res.end();
    });
  });

  app.use((req, res, next) => {
    res.on('finish', () => {
      if (shouldBroadcastLiveUpdate(req, res.statusCode)) {
        broadcastLiveUpdate({ method: req.method, path: req.path || req.originalUrl || '' });
      }
    });
    next();
  });

  app.get('/api/public/platform', (_req, res) => {
    const settings = getPlatformSettings();
    const studentCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get() as any)?.count || 0;
    const lessonCount = (db.prepare('SELECT COUNT(*) as count FROM lessons').get() as any)?.count || 0;
    const examCount = (db.prepare("SELECT COUNT(*) as count FROM exams WHERE status = 'published'").get() as any)?.count || 0;
    const courseCount = (db.prepare('SELECT COUNT(*) as count FROM courses').get() as any)?.count || 0;
    res.json({
      settings,
      stats: { studentCount, lessonCount, examCount, courseCount }
    });
  });

  app.get('/api/public/homepage-feed', (_req, res) => {
    const platformSettings = getPlatformSettings();
    const featuredLoginCourseId = Number(platformSettings.featured_login_course_id || 0);
    const courses = db.prepare(`
      SELECT c.id, c.name as title, c.grade, c.image_url, c.created_at,
        COALESCE((SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id), 0) AS lesson_count,
        COALESCE((SELECT COUNT(DISTINCT s.user_id) FROM subscriptions s WHERE s.lesson_id IN (SELECT id FROM lessons WHERE course_id = c.id)), 0) AS student_count
      FROM courses c
      ORDER BY CASE WHEN c.id = ? THEN 0 ELSE 1 END, c.created_at DESC
      LIMIT 6
    `).all(featuredLoginCourseId) as any[];

    const lessons = db.prepare(`
      SELECT l.id, l.title, l.description, l.image_url, l.grade, l.created_at, l.type,
        c.name AS course_name,
        COALESCE((SELECT COUNT(*) FROM comments cm WHERE cm.lesson_id = l.id), 0) AS comments_count
      FROM lessons l
      LEFT JOIN courses c ON c.id = l.course_id
      ORDER BY l.created_at DESC
      LIMIT 8
    `).all() as any[];

    const testimonials = db.prepare(`
      SELECT sr.id, sr.student_name, sr.rating, sr.content, sr.is_pinned, sr.created_at, COALESCE(u.avatar, '') AS avatar
      FROM student_reviews sr
      LEFT JOIN users u ON u.id = sr.user_id
      WHERE sr.status = 'approved'
      ORDER BY CASE WHEN sr.is_pinned = 1 THEN 0 ELSE 1 END, CASE WHEN sr.is_pinned = 1 THEN datetime(sr.updated_at) END DESC, RANDOM()
      LIMIT 6
    `).all() as any[];

    res.json({
      courses: courses.map((course) => ({
        id: course.id,
        title: course.title,
        description: `كورس ${course.title} متاح الآن داخل المنصة لطلاب ${course.grade || 'جميع الصفوف'}.`,
        imageUrl: course.image_url || '',
        lessonCount: Number(course.lesson_count || 0),
        studentCount: Number(course.student_count || 0),
        badge: featuredLoginCourseId && Number(course.id) === featuredLoginCourseId ? 'الكورس المختار' : 'أحدث الكورسات',
        ctaLabel: 'اشترك الآن'
      })),
      lessons: lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        duration: lesson.comments_count ? `${lesson.comments_count} تعليق` : 'درس جديد',
        courseTitle: lesson.course_name || 'بدون كورس',
        thumbnailUrl: lesson.image_url || '',
      })),
      testimonials: testimonials.map((item) => ({
        id: item.id,
        name: item.student_name,
        role: item.is_pinned ? 'رأي مثبت' : 'طالب داخل المنصة',
        imageUrl: item.avatar || '',
        quote: item.content,
        rating: Math.max(1, Math.min(5, Number(item.rating || 5)))
      }))
    });
  });

  app.post('/api/public/student-reviews', (req, res) => {
    const studentName = clampText(req.body?.student_name || req.body?.name, 120);
    const content = clampText(req.body?.content, 1000);
    const rating = Math.max(1, Math.min(5, Number(req.body?.rating || 5)));
    if (!studentName) return res.status(400).json({ error: 'اكتب اسم الطالب' });
    if (!content || content.length < 10) return res.status(400).json({ error: 'اكتب رأيًا أوضح لا يقل عن 10 أحرف' });
    db.prepare(`
      INSERT INTO student_reviews (student_name, rating, content, status, source, updated_at)
      VALUES (?, ?, ?, 'pending', 'homepage', CURRENT_TIMESTAMP)
    `).run(studentName, rating, content);
    res.json({ success: true, message: 'تم استلام رأيك وسيظهر بعد مراجعته من الإدارة' });
  });

  app.get('/api/public/courses/:id', (req, res) => {
    const course = db.prepare(`
      SELECT c.id, c.name as title, c.grade, c.image_url, c.created_at,
        COALESCE((SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id), 0) AS lesson_count,
        COALESCE((SELECT COUNT(DISTINCT s.user_id) FROM subscriptions s WHERE s.lesson_id IN (SELECT id FROM lessons WHERE course_id = c.id)), 0) AS student_count
      FROM courses c
      WHERE c.id = ?
    `).get(req.params.id) as any;

    if (!course) return res.status(404).json({ error: 'الكورس غير موجود' });

    res.json({
      id: course.id,
      title: course.title,
      description: `هذا الكورس متاح فعلياً داخل المنصة ويمكنك الوصول له بعد إنشاء حساب أو تسجيل الدخول.`,
      grade: course.grade,
      image_url: course.image_url || '',
      lesson_count: Number(course.lesson_count || 0),
      student_count: Number(course.student_count || 0),
    });
  });

  app.get('/api/public/lessons/:id', (req, res) => {
    const lesson = db.prepare(`
      SELECT l.id, l.title, l.description, l.grade, l.image_url, l.type, l.price,
        c.name AS course_name,
        COALESCE((SELECT COUNT(*) FROM comments cm WHERE cm.lesson_id = l.id), 0) AS comments_count
      FROM lessons l
      LEFT JOIN courses c ON c.id = l.course_id
      WHERE l.id = ?
    `).get(req.params.id) as any;

    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود' });

    res.json({
      id: lesson.id,
      title: lesson.title,
      description: lesson.description || 'هذا الدرس جزء من محتوى المنصة الحقيقي ومتاح بعد التسجيل.',
      grade: lesson.grade,
      image_url: lesson.image_url || '',
      lesson_count: 1,
      student_count: Number(lesson.comments_count || 0),
      course_name: lesson.course_name || '',
      access_type: lesson.type || 'free',
      price: lesson.price || 0,
    });
  });

  app.post('/api/public/contact-messages', rateLimit({ windowMs: 15 * 60 * 1000, max: 5, keyPrefix: 'public-contact' }), (req, res) => {
    const validation = validateContactMessagePayload(req.body);
    if ('error' in validation) return res.status(400).json({ error: validation.error });
    const result = db.prepare('INSERT INTO contact_messages (name, email, phone, message, status, is_read) VALUES (?, ?, ?, ?, ?, 0)').run(validation.value.name, validation.value.email, validation.value.phone || null, validation.value.message, 'new');
    notifyStaff('public_contact', 'رسالة جديدة من صفحة تواصل معنا', `${validation.value.name}: ${validation.value.message.slice(0, 90)}`, { target_route: 'settings-contact-messages', target_id: Number(result.lastInsertRowid) });
    res.json({ success: true, message: 'تم إرسال رسالتك بنجاح وسيتم مراجعتها قريباً' });
  });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => cb(null, buildSafeUploadFilename(file.originalname)),
  });

  const upload = multer({
    storage,
    limits: { fileSize: MAX_IMAGE_UPLOAD_SIZE_MB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const extension = sanitizeFileExtension(file.originalname);
      if (file.mimetype.startsWith('image/') && ALLOWED_IMAGE_EXTENSIONS.has(extension)) return cb(null, true);
      cb(new Error('Only safe image files are allowed'));
    },
  });

  const uploadAny = multer({
    storage,
    limits: { fileSize: MAX_FILE_UPLOAD_SIZE_MB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'application/zip',
        'application/x-rar-compressed'
      ];
      const extension = sanitizeFileExtension(file.originalname);
      if ((file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/') || allowed.includes(file.mimetype)) && ALLOWED_FILE_EXTENSIONS.has(extension)) return cb(null, true);
      cb(new Error('Only safe images, videos, documents and PDFs are allowed'));
    },
  });

  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });

    jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
      if (err || !decoded?.id) return res.status(401).json({ error: 'الجلسة غير صالحة' });

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.id) as any;
      if (!user) return res.status(401).json({ error: 'المستخدم غير موجود' });

      if (user.banned_until && new Date(user.banned_until) > new Date()) {
        return res.status(403).json({
          error: 'تم حظرك من المنصة',
          banned_until: user.banned_until,
          message: user.status_message || 'يرجى التواصل مع المدرس',
        });
      }

      if (decoded.sessionId && user.current_session_id && user.current_session_id !== decoded.sessionId) {
        return res.status(401).json({ error: 'تم تسجيل الدخول من جهاز آخر' });
      }

      db.prepare('UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
      const enrichedUser = enrichStaffUser(user);
      req.user = { id: enrichedUser.id, role: enrichedUser.role, name: enrichedUser.name, grade: enrichedUser.grade, last_seen_at: enrichedUser.last_seen_at || null, permissions: enrichedUser.role === 'admin' ? [] : enrichedUser.permissions || [], roles: enrichedUser.roles || [] };
      if (req.user.role === 'admin') {
        try {
          dispatchScheduledSupervisorReports();
        } catch (scheduleError) {
          console.error('Scheduled supervisor report failed:', scheduleError);
        }
      }
      next();
    });
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'admin') return res.status(403).json({ error: 'هذه الصلاحية متاحة للأدمن فقط' });
    next();
  };

  const isStaff = (req: any, res: any, next: any) => {
    if (!isStaffRole(req.user?.role)) return res.status(403).json({ error: 'غير مصرح لك' });
    next();
  };

  app.get('/api/public/top-students', (_req, res) => {
    const data = VALID_GRADES.map((grade) => ({
      grade,
      grade_label: grade,
      students: getLeaderboardForGrade(grade, 3),
    })).filter((item) => item.students.length > 0);
    res.json(data);
  });

  app.get('/api/admin/leaderboard/highlights', authenticateToken, requirePermission('reports.view'), (_req, res) => {
    const rows = db.prepare(`SELECT lh.id, lh.grade, lh.is_active, lh.created_at, u.id as user_id, u.name, u.avatar FROM leaderboard_highlights lh JOIN users u ON u.id = lh.user_id ORDER BY lh.created_at DESC`).all();
    res.json(rows);
  });

  app.post('/api/admin/leaderboard/highlights', authenticateToken, requirePermission('reports.view'), (req, res) => {
    const userId = parsePositiveInt(req.body?.user_id || 0);
    const grade = clampText(req.body?.grade, 50);
    if (!userId || !isValidGrade(grade)) return res.status(400).json({ error: 'بيانات الطالب أو الصف غير صالحة' });
    const exists = db.prepare('SELECT id FROM users WHERE id = ? AND role = ?').get(userId, 'student') as any;
    if (!exists) return res.status(404).json({ error: 'الطالب غير موجود' });
    const result = db.prepare('INSERT INTO leaderboard_highlights (user_id, grade, is_active) VALUES (?, ?, 1)').run(userId, grade);
    logAdminActivity(req, { action: 'publish', entityType: 'leaderboard_highlight', entityId: Number(result.lastInsertRowid), entityTitle: `Highlight ${grade}`, section: 'reports', targetUserId: userId, targetRole: 'student' });
    res.json({ id: Number(result.lastInsertRowid) });
  });

  app.delete('/api/admin/leaderboard/highlights/:id', authenticateToken, requirePermission('reports.view'), (req, res) => {
    db.prepare('DELETE FROM leaderboard_highlights WHERE id = ?').run(req.params.id);
    logAdminActivity(req, { action: 'delete', entityType: 'leaderboard_highlight', entityId: req.params.id, entityTitle: 'Leaderboard highlight', section: 'reports' });
    res.json({ success: true });
  });

  // Auth
  app.post('/api/auth/login', rateLimit({ windowMs: 10 * 60 * 1000, max: 10, keyPrefix: 'login' }), (req, res) => {
    try {
      const identifier = (req.body?.email || '').trim();
      const password = String(req.body?.password || '');
      if (!identifier || !password) return res.status(400).json({ error: 'يرجى إدخال البريد أو الهاتف وكلمة المرور' });

      const email = normalizeEmail(identifier);
      const phone = normalizeEgyptPhone(normalizePhone(identifier));
      if (!isValidEmail(email) && !isValidPhone(phone)) {
        return res.status(400).json({ error: 'صيغة البريد الإلكتروني أو رقم الهاتف غير صحيحة' });
      }
      const user = db.prepare('SELECT * FROM users WHERE email = ? OR phone = ? LIMIT 1').get(email, phone) as any;
      if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
      }

      if (!isHashedPassword(user.password)) {
        db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(password), user.id);
      }

      if (user.banned_until && new Date(user.banned_until) > new Date()) {
        return res.status(403).json({
          error: 'تم حظرك من المنصة',
          banned_until: user.banned_until,
          message: user.status_message || 'يرجى التواصل مع المدرس',
        });
      }

      const sessionId = createSessionId();
      db.prepare('UPDATE users SET current_session_id = ?, last_login = CURRENT_TIMESTAMP WHERE id = ?').run(sessionId, user.id);
      recordUserLogin(user.id, sessionId, 'login');
      if (isStaffRole(user.role)) {
        db.prepare(`INSERT INTO admin_activity_logs (actor_user_id, actor_role, action, entity_type, entity_title, section, ip_address, user_agent) VALUES (?, ?, 'login', 'auth', ?, 'auth', ?, ?)` ).run(user.id, user.role, user.name, getRequestIp(req), String(req.headers['user-agent'] || '').slice(0, 500));
      }
      const token = issueToken(user, sessionId);
      return res.json({ token, user: publicUser(user) });
    } catch (error: any) {
      console.error('Login error:', error);
      return res.status(500).json({ error: error.message || 'حدث خطأ في تسجيل الدخول' });
    }
  });

  app.post('/api/auth/register', rateLimit({ windowMs: 10 * 60 * 1000, max: 8, keyPrefix: 'register' }), (req, res) => {
    try {
      const firstName = clampText(req.body?.first_name, 60);
      const secondName = clampText(req.body?.second_name, 60);
      const thirdName = clampText(req.body?.third_name, 60);
      const name = [firstName, secondName, thirdName].filter(Boolean).join(' ').trim();
      const email = normalizeEmail(req.body?.email);
      const phone = normalizeEgyptPhone(normalizePhone(req.body?.phone));
      const password = String(req.body?.password || '');
      const grade = String(req.body?.grade || '').trim();
      const parentPhone = normalizeEgyptPhone(normalizePhone(req.body?.parent_phone));
      const birthDate = String(req.body?.birth_date || '').trim();
      const governorate = String(req.body?.governorate || '').trim();
      const studyTrack = normalizeStudyTrack(req.body?.study_track);
      const gender = ['male', 'female'].includes(String(req.body?.gender || 'male')) ? String(req.body?.gender) : 'male';

      if (!name || !firstName || !secondName || !thirdName || !email || !phone || !password || !grade || !parentPhone || !birthDate || !governorate) return res.status(400).json({ error: 'يرجى استكمال جميع البيانات المطلوبة' });
      if (!isValidFullNameParts([firstName, secondName, thirdName])) return res.status(400).json({ error: 'يرجى كتابة اسم حقيقي صحيح لكل جزء من الاسم' });
      if (!isValidEmail(email)) return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
      if (!isValidPhone(phone)) return res.status(400).json({ error: 'يجب إدخال رقم هاتف مصري صحيح مكوّن من 11 رقمًا' });
      if (!isValidGrade(grade)) return res.status(400).json({ error: 'الصف الدراسي غير صالح' });
      if (!isValidPhone(parentPhone)) return res.status(400).json({ error: 'رقم ولي الأمر غير صحيح' });
      if (phone === parentPhone) return res.status(400).json({ error: 'رقم الطالب يجب أن يختلف عن رقم ولي الأمر' });
      if (!isValidGovernorate(governorate)) return res.status(400).json({ error: 'المحافظة غير صالحة' });
      if (!isValidBirthDate(birthDate)) return res.status(400).json({ error: 'تاريخ الميلاد غير صالح' });
      if (isSecondaryGrade(grade) && !studyTrack) return res.status(400).json({ error: 'يجب اختيار الشعبة لطلاب المرحلة الثانوية' });
      const passwordError = getPasswordValidationMessage(password);
      if (passwordError) return res.status(400).json({ error: passwordError });

      const emailExists = db.prepare('SELECT id FROM users WHERE email = ? LIMIT 1').get(email) as any;
      if (emailExists) return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
      const phoneExists = db.prepare('SELECT id FROM users WHERE phone = ? LIMIT 1').get(phone) as any;
      if (phoneExists) return res.status(400).json({ error: 'رقم الهاتف مستخدم بالفعل' });
      const parentPhoneExists = db.prepare('SELECT id FROM users WHERE phone = ? LIMIT 1').get(parentPhone) as any;
      if (parentPhoneExists) return res.status(400).json({ error: 'رقم ولي الأمر مستخدم كرقم حساب لطالب آخر' });

      const sessionId = createSessionId();
      const result = db.prepare(`
        INSERT INTO users (name, first_name, second_name, third_name, email, phone, password, grade, parent_phone, birth_date, governorate, study_track, current_session_id, role, gender)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'student', ?)
      `).run(name, firstName, secondName, thirdName, email, phone, hashPassword(password), grade, parentPhone, birthDate, governorate, isSecondaryGrade(grade) ? studyTrack : '', sessionId, gender);

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as any;
      recordUserLogin(user.id, sessionId, 'register');
      const token = issueToken(user, sessionId);
      notifyStaff('new_student', 'طالب جديد', `تم إنشاء حساب جديد باسم ${user.name}`, { target_route: 'manage-users' });
      return res.json({ token, user: publicUser(user) });
    } catch (error: any) {
      console.error('Registration error:', error);
      return res.status(500).json({ error: 'تعذر إنشاء الحساب حالياً' });
    }
  });

  app.post('/api/auth/forgot-password/start', rateLimit({ windowMs: 15 * 60 * 1000, max: 6, keyPrefix: 'forgot-password' }), (req, res) => {
    try {
      const identifier = String(req.body?.identifier || '').trim();
      const birthDate = String(req.body?.birth_date || '').trim();
      if (!identifier || !birthDate) return res.status(400).json({ error: 'يرجى إدخال البريد أو الهاتف وتاريخ الميلاد' });
      const email = normalizeEmail(identifier);
      const phone = normalizeEgyptPhone(normalizePhone(identifier));
      if (!isValidEmail(email) && !isValidPhone(phone)) return res.status(400).json({ error: 'أدخل بريدًا إلكترونيًا أو رقم هاتف صحيحًا' });
      if (!isValidBirthDate(birthDate)) return res.status(400).json({ error: 'تاريخ الميلاد غير صالح' });
      const user = db.prepare('SELECT id, email, phone, birth_date FROM users WHERE role = ? AND (email = ? OR phone = ?) LIMIT 1').get('student', email, phone) as any;
      if (!user || String(user.birth_date || '').trim() !== birthDate) return res.status(400).json({ error: 'تعذر التحقق من بيانات الحساب' });

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ? OR expires_at < CURRENT_TIMESTAMP OR used_at IS NOT NULL').run(user.id);
      db.prepare("INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATETIME('now', '+' || ? || ' minutes'))").run(user.id, tokenHash, PASSWORD_RESET_EXPIRES_MINUTES);
      return res.json({
        success: true,
        expires_in_minutes: PASSWORD_RESET_EXPIRES_MINUTES,
        ...(EXPOSE_PASSWORD_RESET_TOKEN ? { reset_token: rawToken } : {}),
      });
    } catch (error: any) {
      console.error('Forgot password start error:', error);
      return res.status(500).json({ error: 'تعذر بدء استعادة كلمة المرور حالياً' });
    }
  });

  app.post('/api/auth/forgot-password/complete', rateLimit({ windowMs: 15 * 60 * 1000, max: 8, keyPrefix: 'forgot-password-complete' }), (req, res) => {
    try {
      const token = String(req.body?.reset_token || '').trim();
      const password = String(req.body?.password || '');
      if (!token) return res.status(400).json({ error: 'رمز الاستعادة غير صالح' });
      const passwordError = getPasswordValidationMessage(password);
      if (passwordError) return res.status(400).json({ error: passwordError });

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const record = db.prepare(`
        SELECT prt.*, u.password as current_password
        FROM password_reset_tokens prt
        JOIN users u ON u.id = prt.user_id
        WHERE prt.token_hash = ? AND prt.used_at IS NULL AND prt.expires_at > CURRENT_TIMESTAMP
        LIMIT 1
      `).get(tokenHash) as any;
      if (!record) return res.status(400).json({ error: 'انتهت صلاحية طلب الاستعادة أو أنه غير صالح' });
      if (verifyPassword(password, record.current_password)) return res.status(400).json({ error: 'اختر كلمة مرور جديدة مختلفة عن الحالية' });

      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(password), record.user_id);
      db.prepare('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?').run(record.id);
      return res.json({ success: true, message: 'تم تحديث كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن' });
    } catch (error: any) {
      console.error('Forgot password complete error:', error);
      return res.status(500).json({ error: 'تعذر تحديث كلمة المرور حالياً' });
    }
  });

  app.post('/api/upload', authenticateToken, (req: any, res: any, next: any) => {
    upload.single('file')(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      if (!req.file) return res.status(400).json({ error: 'لم يتم رفع ملف' });
      res.json({ url: `/uploads/${req.file.filename}` });
    });
  });

  app.post('/api/upload/file', authenticateToken, (req: any, res: any, next: any) => {
    uploadAny.single('file')(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      if (!req.file) return res.status(400).json({ error: 'لم يتم رفع ملف' });
      res.json({ url: `/uploads/${req.file.filename}` });
    });
  });

  // Lessons
  app.get('/api/lessons', authenticateToken, (req: any, res) => {
    const requestedGrade = String(req.query?.grade || '').trim();
    const effectiveGrade = !isStaffRole(req.user.role)
      ? String(req.user.grade || '').trim()
      : (isValidGrade(requestedGrade) ? requestedGrade : '');

    const params: any[] = [];
    let query = `SELECT l.*, c.name AS course_name, e.title AS exam_title
      FROM lessons l
      LEFT JOIN courses c ON l.course_id = c.id
      LEFT JOIN exams e ON l.exam_id = e.id`;
    if (effectiveGrade) {
      query += ' WHERE l.grade = ?';
      params.push(effectiveGrade);
    }
    query += ' ORDER BY l.created_at DESC';

    const lessons = db.prepare(query).all(...params) as any[];
    const lessonIds = lessons.map((lesson) => lesson.id);
    let attachmentsByLesson: Record<number, any[]> = {};
    if (lessonIds.length > 0) {
      const attachments = db.prepare(`SELECT lesson_id, url, file_name FROM lesson_attachments WHERE lesson_id IN (${lessonIds.map(() => '?').join(',')}) ORDER BY created_at ASC`).all(...lessonIds) as any[];
      attachmentsByLesson = attachments.reduce((acc: any, attachment: any) => {
        acc[attachment.lesson_id] = acc[attachment.lesson_id] || [];
        acc[attachment.lesson_id].push({ url: attachment.url, name: attachment.file_name });
        return acc;
      }, {} as Record<number, any[]>);
    }
    const lessonsWithAttachments = lessons.map((lesson) => ({
      ...lesson,
      attachments: attachmentsByLesson[lesson.id] || [],
    })).filter((lesson) => shouldIncludeByActiveTerm(lesson.term_scope));

    if (isStaffRole(req.user.role)) return res.json(lessonsWithAttachments);
    return res.json(lessonsWithAttachments.map((lesson) => mapLessonForStudent(lesson, req.user.id)));
  });

  app.post('/api/lessons', authenticateToken, requirePermission('lessons.create'), (req, res) => {
    const payload = validateLessonPayload(req.body);
    if ('error' in payload) return res.status(400).json({ error: payload.error });
    const { title, description, video_url, uploaded_video_url, image_url, grade, type, price, course_id, exam_id, term_scope, category } = payload.value;
    const result = db.prepare(`
      INSERT INTO lessons (title, description, video_url, uploaded_video_url, image_url, grade, term_scope, type, price, course_id, exam_id, category)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, description, video_url, uploaded_video_url || null, image_url, grade, term_scope || 'term_1', type, price, course_id || null, exam_id || null, category || 'نحو');

    const lessonId = Number(result.lastInsertRowid);
    saveLessonAttachments(lessonId, payload.value.attachments || []);
    const students = db.prepare('SELECT id FROM users WHERE role = ? AND grade = ?').all('student', grade) as any[];
    students.forEach((student) => {
      notifyUser(student.id, 'new_lesson', 'درس جديد متاح', `تم إضافة درس جديد لصفك في ${category || 'نحو'}: ${title}`, {
        target_type: 'lesson',
        target_id: lessonId,
        target_route: 'lessons',
      });
    });

    logAdminActivity(req, { action: 'create', entityType: 'lesson', entityId: Number(result.lastInsertRowid), entityTitle: title, section: 'lessons', metadata: { grade, category, type } });
    res.json({ id: Number(result.lastInsertRowid) });
  });

  app.put('/api/lessons/:id', authenticateToken, requirePermission('lessons.update'), (req, res) => {
    const payload = validateLessonPayload(req.body);
    if ('error' in payload) return res.status(400).json({ error: payload.error });
    const { title, description, video_url, uploaded_video_url, image_url, grade, type, price, course_id, exam_id, term_scope, category } = payload.value;
    db.prepare(`
      UPDATE lessons SET title = ?, description = ?, video_url = ?, uploaded_video_url = ?, image_url = ?, grade = ?, term_scope = ?, type = ?, price = ?, course_id = ?, exam_id = ?, category = ?
      WHERE id = ?
    `).run(title, description, video_url, uploaded_video_url || null, image_url, grade, term_scope || 'term_1', type, price, course_id || null, exam_id || null, category || 'نحو', req.params.id);
    saveLessonAttachments(Number(req.params.id), payload.value.attachments || []);
    logAdminActivity(req, { action: 'update', entityType: 'lesson', entityId: req.params.id, entityTitle: title, section: 'lessons', metadata: { grade, category, type } });
    res.json({ success: true });
  });


  app.delete('/api/lessons/:id', authenticateToken, requirePermission('lessons.delete'), (req, res) => {
    db.prepare('DELETE FROM lessons WHERE id = ?').run(req.params.id);
    logAdminActivity(req, { action: 'delete', entityType: 'lesson', entityId: req.params.id, entityTitle: `lesson:${req.params.id}`, section: 'lessons' });
    res.json({ success: true });
  });

  app.get('/api/lessons/:id/playback', authenticateToken, (req: any, res) => {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id) as any;
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود' });
    if (!isStaffRole(req.user.role)) {
      const access = getLessonAccess(req.user.id, lesson);
      if (!access.canAccess) return res.status(403).json({ error: access.reason || 'هذا الدرس غير متاح حالياً' });
    }
    if (!lesson.video_url) {
      return res.status(400).json({ error: 'لا يوجد فيديو مضاف لهذا الدرس بعد' });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildLessonPlaybackPayload(lesson, req.user));
  });

  app.post('/api/lessons/:id/progress', authenticateToken, (req: any, res) => {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id) as any;
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود' });
    const access = getLessonAccess(req.user.id, lesson);
    if (!isStaffRole(req.user.role) && !access.canAccess) {
      return res.status(403).json({ error: access.reason });
    }

    const progress = Math.max(0, Math.min(100, Number(req.body?.progress_percent || 0)));
    db.prepare(`
      INSERT INTO lesson_progress (user_id, lesson_id, progress_percent, last_watched_at, completed_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?)
      ON CONFLICT(user_id, lesson_id) DO UPDATE SET
        progress_percent = excluded.progress_percent,
        last_watched_at = CURRENT_TIMESTAMP,
        completed_at = CASE WHEN excluded.progress_percent >= 100 THEN CURRENT_TIMESTAMP ELSE lesson_progress.completed_at END
    `).run(req.user.id, lesson.id, progress, progress >= 100 ? new Date().toISOString() : null);

    res.json({ success: true });
  });

  // Courses
  app.get('/api/courses', authenticateToken, (req: any, res) => {
    try {
      const requestedGrade = String(req.query?.grade || '').trim();
      const effectiveGrade = !isStaffRole(req.user.role)
        ? String(req.user.grade || '').trim()
        : (isValidGrade(requestedGrade) ? requestedGrade : '');

      let query = 'SELECT * FROM courses ORDER BY created_at DESC';
      const params: any[] = [];
      if (effectiveGrade) {
        query = 'SELECT * FROM courses WHERE grade = ? ORDER BY created_at DESC';
        params.push(effectiveGrade);
      }

      const courses = db.prepare(query).all(...params) as any[];
      return res.json(courses);
    } catch (error: any) {
      console.error('Error fetching courses:', error);
      return res.status(500).json({ error: error.message || 'حدث خطأ أثناء تحميل المقررات' });
    }
  });

  app.post('/api/courses', authenticateToken, requirePermission('lessons.create'), (req, res) => {
    try {
      const payload = validateCoursePayload(req.body);
      if ('error' in payload) return res.status(400).json({ error: payload.error });
      const { name, grade, image_url } = payload.value;

      const result = db.prepare(`
        INSERT INTO courses (name, grade, image_url)
        VALUES (?, ?, ?)
      `).run(name, grade, image_url || null);

      const courseId = Number(result.lastInsertRowid);
      const students = db.prepare('SELECT id FROM users WHERE role = ? AND grade = ?').all('student', grade) as any[];
      students.forEach((student) => {
        notifyUser(student.id, 'new_course', 'كورس جديد متاح', `تم إضافة كورس جديد لصفك: ${name}`, {
          target_type: 'course',
          target_id: courseId,
          target_route: 'courses',
        });
      });

      res.json({ id: courseId, image_url });
    } catch (error: any) {
      console.error('Error creating course:', error);
      return res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الكورس' });
    }
  });

  // Exams
  app.get('/api/exams', authenticateToken, (req: any, res) => {
    try {
      const requestedGrade = String(req.query?.grade || '').trim();
      const effectiveGrade = !isStaffRole(req.user.role)
        ? String(req.user.grade || '').trim()
        : (isValidGrade(requestedGrade) ? requestedGrade : '');

      const examsQuery = `
        SELECT e.*, COALESCE(e.grade, l.grade) as exam_grade,
               COALESCE(e.category, l.category, 'نحو') as exam_category,
               l.title as lesson_title, l.grade as lesson_grade, l.term_scope as lesson_term_scope, l.type as lesson_type,
               e.exam_type, e.related_lesson_ids, e.attempts_allowed, e.attempts_mode, e.show_certificates, e.show_ranking,
               (SELECT COUNT(*) FROM exam_results WHERE exam_id = e.id) as results_count,
               (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as questions_count
        FROM exams e
        LEFT JOIN lessons l ON e.lesson_id = l.id
        ${effectiveGrade ? 'WHERE COALESCE(e.grade, l.grade) = ?' : ''}
        ORDER BY e.created_at DESC
      `;
      const exams = (db.prepare(examsQuery).all(...(effectiveGrade ? [effectiveGrade] : [])) as any[])
        .filter((exam) => shouldIncludeByActiveTerm(exam.term_scope || exam.lesson_term_scope));

      if (isStaffRole(req.user.role)) return res.json(exams);

      const filtered = exams
        .filter((exam) => exam.exam_grade === req.user.grade && String(exam.status || 'published') === 'published')
        .map((exam) => {
          const result = db.prepare('SELECT id, score, status, completed_at, requires_review FROM exam_results WHERE user_id = ? AND exam_id = ?').get(req.user.id, exam.id) as any;
          const lesson = exam.lesson_id ? db.prepare('SELECT * FROM lessons WHERE id = ?').get(exam.lesson_id) as any : null;
          const access = lesson ? getLessonAccess(req.user.id, lesson) : { canAccess: true, reason: '' };
          const now = new Date();
          let availability = '';
          if (exam.start_date && new Date(exam.start_date) > now) availability = 'الامتحان لم يبدأ بعد';
          if (exam.end_date && new Date(exam.end_date) < now) availability = 'انتهى موعد الامتحان';
          const attemptsUsed = getAttemptsUsed(req.user.id, exam.id);
          const attemptsAllowed = getAttemptsAllowed(exam);
          const attemptsRemaining = Number.isFinite(attemptsAllowed) ? Math.max(0, attemptsAllowed - attemptsUsed) : null;
          const hasAttemptsLeft = attemptsRemaining === null || attemptsRemaining > 0;
          return {
            ...exam,
            lesson_titles: resolveExamLessonTitles(exam),
            already_taken: attemptsRemaining !== null && attemptsUsed > 0 && attemptsRemaining === 0,
            attempts_used: attemptsUsed,
            attempts_allowed: Number.isFinite(attemptsAllowed) ? attemptsAllowed : null,
            attempts_label: getAttemptsLabel(exam),
            attempts_mode: String(exam?.attempts_mode || 'limited'),
            attempts_remaining: attemptsRemaining,
            can_take: hasAttemptsLeft && access.canAccess && !availability,
            lock_reason: availability || access.reason || (!hasAttemptsLeft ? 'استنفدت عدد المحاولات المسموح بها' : ''),
            my_result: result || null,
          };
        });

      return res.json(filtered);
    } catch (error: any) {
      console.error('Error fetching exams:', error);
      return res.status(500).json({ error: error.message || 'حدث خطأ أثناء تحميل الامتحانات' });
    }
  });

  app.post('/api/exams', authenticateToken, requirePermission('exams.create'), (req: any, res) => {
    try {
      const linkedLesson = req.body?.lesson_id ? db.prepare('SELECT grade FROM lessons WHERE id = ?').get(req.body.lesson_id) as any : null;
      const payload = validateExamPayload(req.body, linkedLesson?.grade || null);
      if ('error' in payload) return res.status(400).json({ error: payload.error });
      const { lesson_id, title, time_limit, pass_mark, start_date, end_date, grade, exam_type, related_lesson_ids, attempts_allowed, attempts_mode, show_certificates, show_ranking, term_scope, certificate_subject, category } = payload.value;
      const result = db.prepare(`
        INSERT INTO exams (lesson_id, grade, term_scope, category, title, time_limit, pass_mark, start_date, end_date, created_by, status, exam_type, related_lesson_ids, attempts_allowed, attempts_mode, show_certificates, show_ranking, certificate_subject)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(lesson_id || null, grade, term_scope || 'term_1', category || 'نحو', title, time_limit, pass_mark, start_date || null, end_date || null, req.user.id, 'draft', exam_type || 'lesson', JSON.stringify(related_lesson_ids || []), attempts_allowed || 1, attempts_mode || 'limited', show_certificates ? 1 : 0, show_ranking ? 1 : 0, certificate_subject || null);
      const examId = Number(result.lastInsertRowid);
      if (lesson_id) db.prepare('UPDATE lessons SET exam_id = ? WHERE id = ?').run(examId, lesson_id);

      return res.json({ id: result.lastInsertRowid, status: 'draft' });
    } catch (error: any) {
      console.error('Error creating exam:', error);
      return res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الامتحان' });
    }
  });

  app.put('/api/exams/:id', authenticateToken, requirePermission('exams.update'), (req, res) => {
    const resultsCount = db.prepare('SELECT COUNT(*) as count FROM exam_results WHERE exam_id = ?').get(req.params.id) as any;
    if (resultsCount?.count > 0) return res.status(400).json({ error: 'لا يمكن تعديل الامتحان بعد بدء الطلاب في الحل' });

    const linkedLesson = req.body?.lesson_id ? db.prepare('SELECT grade FROM lessons WHERE id = ?').get(req.body.lesson_id) as any : null;
    const payload = validateExamPayload(req.body, linkedLesson?.grade || null);
    if ('error' in payload) return res.status(400).json({ error: payload.error });
    const { lesson_id, title, time_limit, pass_mark, start_date, end_date, grade, status, exam_type, related_lesson_ids, attempts_allowed, attempts_mode, show_certificates, show_ranking, term_scope, certificate_subject, category } = payload.value;
    const currentExam = db.prepare('SELECT status FROM exams WHERE id = ?').get(req.params.id) as any;
    const previous = db.prepare('SELECT lesson_id FROM exams WHERE id = ?').get(req.params.id) as any;
    db.prepare(`
      UPDATE exams SET lesson_id = ?, grade = ?, term_scope = ?, category = ?, title = ?, time_limit = ?, pass_mark = ?, start_date = ?, end_date = ?, status = ?, exam_type = ?, related_lesson_ids = ?, attempts_allowed = ?, attempts_mode = ?, show_certificates = ?, show_ranking = ?, certificate_subject = ?
      WHERE id = ?
    `).run(lesson_id || null, grade, term_scope || 'term_1', category || 'نحو', title, time_limit, pass_mark, start_date || null, end_date || null, status || currentExam?.status || 'draft', exam_type || 'lesson', JSON.stringify(related_lesson_ids || []), attempts_allowed || 1, attempts_mode || 'limited', show_certificates ? 1 : 0, show_ranking ? 1 : 0, certificate_subject || null, req.params.id);
    if (previous?.lesson_id && Number(previous.lesson_id) !== Number(lesson_id || 0)) db.prepare('UPDATE lessons SET exam_id = NULL WHERE id = ? AND exam_id = ?').run(previous.lesson_id, req.params.id);
    if (lesson_id) db.prepare('UPDATE lessons SET exam_id = ? WHERE id = ?').run(req.params.id, lesson_id);
    res.json({ success: true });
  });

  app.post('/api/exams/:id/publish', authenticateToken, requirePermission('exams.publish'), (req: any, res) => {
    const examId = Number(req.params.id || 0);
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId) as any;
    if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });

    const resultsCount = db.prepare('SELECT COUNT(*) as count FROM exam_results WHERE exam_id = ?').get(examId) as any;
    if (resultsCount?.count > 0) return res.status(400).json({ error: 'لا يمكن نشر نسخة جديدة بعد بدء الطلاب في الحل' });

    const questionsCount = db.prepare('SELECT COUNT(*) as count FROM questions WHERE exam_id = ?').get(examId) as any;
    if (!questionsCount?.count) return res.status(400).json({ error: 'أضف سؤالاً واحداً على الأقل قبل نشر الامتحان' });

    db.prepare(`
      UPDATE exams
      SET status = 'published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP)
      WHERE id = ?
    `).run(examId);

    const students = db.prepare('SELECT id FROM users WHERE role = ? AND grade = ?').all('student', exam.grade) as any[];
    students.forEach((student) => notifyUser(student.id, 'new_exam', 'امتحان جديد متاح', `تم نشر امتحان جديد: ${exam.title}`, {
      target_type: 'exam',
      target_id: examId,
      target_route: 'exams',
    }));

    res.json({ success: true, status: 'published' });
  });

  app.delete('/api/exams/:id', authenticateToken, requirePermission('exams.delete'), (req, res) => {
    db.prepare('UPDATE lessons SET exam_id = NULL WHERE exam_id = ?').run(req.params.id);
    db.prepare('DELETE FROM exams WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.post('/api/exams/:id/questions', authenticateToken, requirePermission('exams.update'), (req, res) => {
    const payload = validateQuestionPayload(req.body);
    if ('error' in payload) return res.status(400).json({ error: payload.error });
    const { type, content, points, options } = payload.value;
    const result = db.prepare('INSERT INTO questions (exam_id, type, content, points) VALUES (?, ?, ?, ?)').run(req.params.id, type, content, points);
    const questionId = Number(result.lastInsertRowid);
    if (type !== 'essay' && Array.isArray(options)) {
      const stmt = db.prepare('INSERT INTO question_options (question_id, option_text, is_correct) VALUES (?, ?, ?)');
      options.forEach((opt: any) => stmt.run(questionId, opt.text, opt.isCorrect ? 1 : 0));
    }
    res.json({ id: questionId });
  });

  app.put('/api/questions/:id', authenticateToken, requirePermission('exams.update'), (req, res) => {
    const existingQuestion = db.prepare('SELECT type FROM questions WHERE id = ?').get(req.params.id) as any;
    if (!existingQuestion) return res.status(404).json({ error: 'السؤال غير موجود' });
    const payload = validateQuestionPayload({ ...req.body, type: existingQuestion.type });
    if ('error' in payload) return res.status(400).json({ error: payload.error });
    const { content, points, options, type } = payload.value;
    db.prepare('UPDATE questions SET content = ?, points = ? WHERE id = ?').run(content, points, req.params.id);
    if (type !== 'essay' && Array.isArray(options)) {
      db.prepare('DELETE FROM question_options WHERE question_id = ?').run(req.params.id);
      const stmt = db.prepare('INSERT INTO question_options (question_id, option_text, is_correct) VALUES (?, ?, ?)');
      options.forEach((opt: any) => stmt.run(req.params.id, opt.text, opt.isCorrect ? 1 : 0));
    }
    res.json({ success: true });
  });

  app.delete('/api/questions/:id', authenticateToken, requirePermission('exams.delete'), (req, res) => {
    db.prepare('DELETE FROM questions WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.post('/api/questions/:id/options', authenticateToken, requirePermission('exams.update'), (req, res) => {
    const { text, isCorrect } = req.body || {};
    const result = db.prepare('INSERT INTO question_options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(req.params.id, text, isCorrect ? 1 : 0);
    res.json({ id: result.lastInsertRowid });
  });

  app.delete('/api/options/:id', authenticateToken, requirePermission('exams.delete'), (req, res) => {
    db.prepare('DELETE FROM question_options WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.get('/api/exams/:id', authenticateToken, (req: any, res) => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id) as any;
    if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });

    if (!isStaffRole(req.user.role) && String(exam.status || 'published') !== 'published') return res.status(403).json({ error: 'الامتحان غير منشور بعد' });

    if (!isStaffRole(req.user.role)) {
      const attemptsUsed = getAttemptsUsed(req.user.id, exam.id);
      const attemptsAllowed = getAttemptsAllowed(exam);
      if (attemptsUsed >= attemptsAllowed) return res.status(403).json({ error: 'لقد استنفدت عدد المحاولات المسموح بها', already_taken: true });
      const now = new Date();
      if (exam.start_date && new Date(exam.start_date) > now) return res.status(403).json({ error: 'الامتحان لم يبدأ بعد' });
      if (exam.end_date && new Date(exam.end_date) < now) return res.status(403).json({ error: 'انتهى موعد الامتحان' });
      if (exam.grade && exam.grade !== req.user.grade) {
        return res.status(403).json({ error: 'هذا الامتحان غير مخصص لصفك الدراسي' });
      }
      const examLessonIds = resolveExamLessonIds(exam);
      if (examLessonIds.length) {
        for (const lessonId of examLessonIds) {
          const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as any;
          const access = getLessonAccess(req.user.id, lesson);
          if (!access.canAccess) return res.status(403).json({ error: access.reason });
        }
      }
    }

    const questions = db.prepare('SELECT * FROM questions WHERE exam_id = ?').all(req.params.id) as any[];
    const questionsWithOptions = questions.map((question) => ({
      ...question,
      options: db.prepare('SELECT id, option_text as text FROM question_options WHERE question_id = ?').all(question.id),
    }));

    res.json({ ...exam, lesson_titles: resolveExamLessonTitles(exam), attempts_allowed: Number.isFinite(getAttemptsAllowed(exam)) ? getAttemptsAllowed(exam) : null, attempts_label: getAttemptsLabel(exam), questions: questionsWithOptions });
  });

  app.post('/api/exams/submit', authenticateToken, (req: any, res) => {
    const examId = Number(req.body?.exam_id);
    const answers = req.body?.answers || {};
    const started_at = req.body?.started_at;
    const duration_seconds = req.body?.duration_seconds;
    const attemptsUsed = getAttemptsUsed(req.user.id, examId);


    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId) as any;
    if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });
    if (String(exam.status || 'published') !== 'published') return res.status(403).json({ error: 'الامتحان غير منشور بعد' });
    if (exam.grade && exam.grade !== req.user.grade) return res.status(403).json({ error: 'هذا الامتحان غير مخصص لصفك الدراسي' });
    if (attemptsUsed >= getAttemptsAllowed(exam)) return res.status(400).json({ error: 'تم استنفاد عدد المحاولات' });
    const examLessonIds = resolveExamLessonIds(exam);
    if (examLessonIds.length) {
      for (const lessonId of examLessonIds) {
        const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId) as any;
        const access = getLessonAccess(req.user.id, lesson);
        if (!access.canAccess) return res.status(403).json({ error: access.reason });
      }
    }

    const questions = db.prepare('SELECT * FROM questions WHERE exam_id = ?').all(examId) as any[];
    let score = 0;
    let totalPossible = 0;
    let requiresReview = 0;

    const questionReviews = questions.map((question) => {
      const studentAnswer = answers[question.id];

      if (question.type === 'mcq' || question.type === 'true_false') {
        const correctOption = db.prepare('SELECT id, option_text as text FROM question_options WHERE question_id = ? AND is_correct = 1 LIMIT 1').get(question.id) as any;
        const selectedOption = db.prepare('SELECT id, option_text as text FROM question_options WHERE question_id = ? AND id = ?').get(question.id, studentAnswer) as any;
        const isCorrect = correctOption && String(studentAnswer) === String(correctOption.id);

        return {
          question_id: question.id,
          type: question.type,
          content: question.content,
          student_answer: selectedOption?.text || null,
          correct_answer: correctOption?.text || null,
          status: isCorrect ? 'correct' : 'wrong',
        };
      }

      return {
        question_id: question.id,
        type: question.type,
        content: question.content,
        student_answer: String(studentAnswer || '').trim(),
        correct_answer: null,
        status: 'pending_review',
      };
    });

    let finalStatus = 'fail';
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM student_answers WHERE student_id = ? AND exam_id = ?').run(req.user.id, examId);
      db.prepare('DELETE FROM exam_results WHERE user_id = ? AND exam_id = ?').run(req.user.id, examId);

      questions.forEach((question) => {
        totalPossible += Number(question.points || 0);
        const studentAnswer = answers[question.id];

        if (question.type === 'mcq' || question.type === 'true_false') {
          const correct = db.prepare('SELECT id FROM question_options WHERE question_id = ? AND is_correct = 1 LIMIT 1').get(question.id) as any;
          if (correct && String(studentAnswer) === String(correct.id)) {
            score += Number(question.points || 0);
          }
          db.prepare('INSERT INTO student_answers (student_id, exam_id, question_id, selected_option_id) VALUES (?, ?, ?, ?)').run(req.user.id, examId, question.id, studentAnswer || null);
        } else {
          requiresReview = 1;
          db.prepare('INSERT INTO student_answers (student_id, exam_id, question_id, essay_answer) VALUES (?, ?, ?, ?)').run(req.user.id, examId, question.id, String(studentAnswer || '').trim());
        }
      });

      finalStatus = requiresReview ? 'pending_review' : ((score / (totalPossible || 1)) * 100 >= Number(exam.pass_mark || 50) ? 'pass' : 'fail');
      db.prepare(`
        INSERT INTO exam_results (user_id, exam_id, score, total_possible, status, answers, requires_review, started_at, duration_seconds)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, examId, score, totalPossible, finalStatus, JSON.stringify(answers), requiresReview, parseIsoDate(started_at), parsePositiveInt(duration_seconds));
      touchAttempt(req.user.id, examId);
    });

    tx();
    const savedResult = db.prepare('SELECT * FROM exam_results WHERE user_id = ? AND exam_id = ?').get(req.user.id, examId) as any;
    const rankingEnabled = Number(exam?.show_ranking || 0) === 1;
    const certificatesEnabled = Number(exam?.show_certificates || 0) === 1;
    const computedRank = savedResult.status === 'pass' && (rankingEnabled || certificatesEnabled)
      ? getExamRankForUser(Number(examId), Number(req.user.id), 3)
      : null;
    const topRank = rankingEnabled ? computedRank : null;
    const certificateRank = certificatesEnabled ? computedRank : null;
    const certificateAvailable = !!certificateRank && certificateRank <= 3;
    res.json({
      success: true,
      score,
      totalPossible,
      total_possible: totalPossible,
      requires_review: !!requiresReview,
      status: finalStatus,
      questionReviews,
      feedback_message: getExamFeedback({ score, total_possible: totalPossible, status: finalStatus }),
      leaderboard_rank: topRank,
      certificate_available: certificateAvailable,
      certificate: certificateAvailable ? buildCertificateData(savedResult, req.user.name, exam.certificate_subject || '', certificateRank) : null,
      show_ranking: rankingEnabled,
      show_certificates: certificatesEnabled,
    });
  });

  app.get('/api/admin/exams/:id/results', authenticateToken, requirePermission('reports.view'), (req, res) => {
    const results = db.prepare(`
      SELECT er.*, u.name as student_name, u.grade as student_grade, e.title as exam_title, COALESCE(e.category, 'نحو') as exam_category
      FROM exam_results er
      JOIN users u ON er.user_id = u.id
      JOIN exams e ON er.exam_id = e.id
      WHERE er.exam_id = ?
      ORDER BY er.completed_at DESC
    `).all(req.params.id);
    res.json(results);
  });

  app.get('/api/results/my', authenticateToken, (req: any, res) => {
    const results = db.prepare(`
      SELECT er.*, e.title as exam_title, e.grade as exam_grade, e.show_ranking, e.show_certificates
      FROM exam_results er
      JOIN exams e ON er.exam_id = e.id
      WHERE er.user_id = ?
      ORDER BY er.completed_at DESC
    `).all(req.user.id) as any[];

    const enhanced = results.map((result) => {
      const rankingEnabled = Number((result as any).show_ranking || 0) === 1;
      const certificatesEnabled = Number((result as any).show_certificates || 0) === 1;
      const computedRank = result.status === 'pass' && (rankingEnabled || certificatesEnabled)
        ? getExamRankForUser(Number(result.exam_id), Number(req.user.id), 3)
        : null;
      const leaderboardRank = rankingEnabled ? computedRank : null;
      const certificateRank = certificatesEnabled ? computedRank : null;
      const certificateAvailable = !!certificateRank && certificateRank <= 3;
      return {
        ...result,
        leaderboard_rank: leaderboardRank,
        certificate_available: certificateAvailable,
        reward_label: certificateAvailable ? getCertificateRewardLabel(certificateRank) : null,
        show_ranking: rankingEnabled,
        show_certificates: certificatesEnabled,
      };
    });

    res.json(enhanced);
  });

  app.get('/api/results/:id/review', authenticateToken, (req: any, res) => {
    const resultId = Number(req.params.id);
    if (!resultId) return res.status(400).json({ error: 'رقم نتيجة غير صالح' });

    const result = db.prepare(`
      SELECT er.*
      FROM exam_results er
      WHERE er.id = ? AND er.user_id = ?
    `).get(resultId, req.user.id) as any;

    if (!result) return res.status(404).json({ error: 'النتيجة غير موجودة' });

    const storedAnswers = (() => {
      try {
        const parsed = JSON.parse(String(result.answers || '{}'));
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        return {};
      }
    })() as Record<string, any>;

    const answerRows = db.prepare(`
      SELECT sa.*, q.type, q.content, q.points
      FROM student_answers sa
      JOIN questions q ON q.id = sa.question_id
      WHERE sa.student_id = ? AND sa.exam_id = ?
      ORDER BY q.id ASC
    `).all(req.user.id, result.exam_id) as any[];

    const answerRowsMap = new Map(answerRows.map((row) => [Number(row.question_id), row]));
    const questions = db.prepare('SELECT id, type, content, points FROM questions WHERE exam_id = ? ORDER BY id ASC').all(result.exam_id) as any[];

    const questionReviews = questions.map((question) => {
      const answerRow = answerRowsMap.get(Number(question.id));
      const storedAnswer = storedAnswers[String(question.id)];
      const questionPoints = Number(question.points || 0);

      if (question.type === 'mcq' || question.type === 'true_false') {
        const correctOption = db.prepare('SELECT id, option_text as text FROM question_options WHERE question_id = ? AND is_correct = 1 LIMIT 1').get(question.id) as any;
        const selectedOptionId = answerRow?.selected_option_id ?? storedAnswer ?? null;
        const selectedOption = selectedOptionId ? db.prepare('SELECT id, option_text as text FROM question_options WHERE id = ?').get(selectedOptionId) as any : null;
        const isCorrect = correctOption && String(selectedOptionId) === String(correctOption.id);

        return {
          question_id: question.id,
          type: question.type,
          content: question.content,
          question_points: questionPoints,
          earned_points: isCorrect ? questionPoints : 0,
          student_answer: selectedOption?.text || null,
          correct_answer: correctOption?.text || null,
          status: isCorrect ? 'correct' : 'wrong',
        };
      }

      const essayAnswer = String(answerRow?.essay_answer ?? storedAnswer ?? '').trim();
      const essayReviewed = !!answerRow?.reviewed_at;
      const earnedPoints = essayReviewed ? Number(answerRow?.reviewed_score ?? 0) : null;
      const essayStatus = essayReviewed
        ? ((earnedPoints ?? 0) > 0 ? 'correct' : 'wrong')
        : 'pending_review';

      return {
        question_id: question.id,
        type: question.type,
        content: question.content,
        question_points: questionPoints,
        earned_points: earnedPoints,
        student_answer: essayAnswer || null,
        correct_answer: null,
        status: essayStatus,
      };
    });

    const examMeta = db.prepare('SELECT title, grade, certificate_subject, show_ranking, show_certificates FROM exams WHERE id = ?').get(result.exam_id) as any;
    const rankingEnabled = Number(examMeta?.show_ranking || 0) === 1;
    const certificatesEnabled = Number(examMeta?.show_certificates || 0) === 1;
    const computedRank = result.status === 'pass' && (rankingEnabled || certificatesEnabled)
      ? getExamRankForUser(Number(result.exam_id), Number(req.user.id), 3)
      : null;
    const leaderboardRank = rankingEnabled ? computedRank : null;
    const certificateRank = certificatesEnabled ? computedRank : null;
    const certificateAvailable = !!certificateRank && certificateRank <= 3;

    res.json({
      success: true,
      score: result.score,
      totalPossible: result.total_possible,
      total_possible: result.total_possible,
      requires_review: !!result.requires_review,
      status: result.status,
      questionReviews,
      feedback_message: getExamFeedback(result),
      certificate: certificateAvailable ? buildCertificateData(result, req.user.name, examMeta?.certificate_subject || '', certificateRank) : null,
      certificate_available: certificateAvailable,
      leaderboard_rank: leaderboardRank,
      show_ranking: rankingEnabled,
      show_certificates: certificatesEnabled,
    });
  });

  // Codes / subscriptions
  app.get('/api/admin/codes', authenticateToken, requirePermission('codes.view'), (_req, res) => {
    const codes = db.prepare(`
      SELECT ac.*, l.title as lesson_title
      FROM access_codes ac
      LEFT JOIN lessons l ON ac.lesson_id = l.id
      ORDER BY ac.created_at DESC
    `).all();
    res.json(codes);
  });

  app.post('/api/admin/codes', authenticateToken, requirePermission('codes.create'), (req, res) => {
    const code = clampText(req.body?.code, 64).toUpperCase();
    const codePrefix = clampText(req.body?.code_prefix, 20).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const batchCount = Math.max(1, Math.min(500, parsePositiveInt(req.body?.batch_count || 1, 1)));
    const codeType = clampText(req.body?.code_type || 'lesson', 40);
    const lessonId = req.body?.lesson_id ? parsePositiveInt(req.body.lesson_id) : null;
    const parsedUsageLimit = req.body?.usage_limit === undefined || req.body?.usage_limit === null || String(req.body.usage_limit).trim() === '' ? null : Math.max(1, parsePositiveInt(req.body?.usage_limit || 1, 1));
    const usageLimit = parsedUsageLimit || 1000000;
    const expiryDate = parseIsoDate(req.body?.expiry_date);
    const durationDays = req.body?.duration_days ? parsePositiveInt(req.body.duration_days) : null;
    const lessonsLimit = req.body?.lessons_limit ? parsePositiveInt(req.body.lessons_limit) : null;
    const coursesLimit = req.body?.courses_limit ? parsePositiveInt(req.body.courses_limit) : null;
    const grade = clampText(req.body?.grade, 50);
    const termScope = clampText(req.body?.term_scope, 50);

    if (!VALID_CODE_TYPES.includes(codeType)) return res.status(400).json({ error: 'نوع الكود غير صالح' });
    if (batchCount === 1 && code && !/^[A-Z0-9_-]{4,64}$/.test(code)) return res.status(400).json({ error: 'صيغة الكود اليدوي غير صالحة' });
    if (['lesson', 'single_lesson'].includes(codeType) && !lessonId) return res.status(400).json({ error: 'اختر درساً لهذا النوع من الأكواد' });
    if (grade && !isValidGrade(grade)) return res.status(400).json({ error: 'الصف الدراسي غير صالح' });
    if (['lessons_bundle', 'courses_bundle', 'term', 'annual'].includes(codeType) && !grade) return res.status(400).json({ error: 'اختر الصف الدراسي لهذا النوع من الأكواد' });
    if (codeType === 'lessons_bundle' && !lessonsLimit) return res.status(400).json({ error: 'حدد عدد الدروس المطلوب فتحها' });
    if (codeType === 'courses_bundle' && !coursesLimit) return res.status(400).json({ error: 'حدد عدد الكورسات المطلوب فتحها' });
    if (lessonId) {
      const lesson = db.prepare('SELECT id, title FROM lessons WHERE id = ?').get(lessonId) as any;
      if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود' });
    }

    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const buildCode = () => {
      const randomLength = Math.max(4, 8 - Math.min(codePrefix.length, 4));
      let generated = codePrefix ? `${codePrefix}-` : '';
      for (let i = 0; i < randomLength; i++) generated += chars.charAt(Math.floor(Math.random() * chars.length));
      return generated.slice(0, 64);
    };

    const insertStmt = db.prepare(`INSERT INTO access_codes (code, lesson_id, usage_limit, expiry_date, code_type, grade, term_scope, duration_days, courses_limit, lessons_limit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const created: any[] = [];
    const tx = db.transaction(() => {
      for (let i = 0; i < batchCount; i++) {
        let nextCode = batchCount === 1 && code ? code : buildCode();
        let attempts = 0;
        while (attempts < 20) {
          try {
            const result = insertStmt.run(nextCode, lessonId, usageLimit, expiryDate, codeType, grade || null, termScope || null, durationDays, coursesLimit, lessonsLimit);
            created.push({
              id: result.lastInsertRowid,
              code: nextCode,
              code_type: codeType,
              lesson_id: lessonId,
              usage_limit: usageLimit,
              expiry_date: expiryDate,
              grade: grade || null,
              term_scope: termScope || null,
              duration_days: durationDays,
              courses_limit: coursesLimit,
              lessons_limit: lessonsLimit,
            });
            break;
          } catch (error: any) {
            attempts += 1;
            const duplicate = String(error?.message || '').toLowerCase().includes('unique');
            if (!duplicate || (batchCount === 1 && code)) throw error;
            nextCode = buildCode();
          }
        }
        if (!created[i]) throw new Error('تعذر توليد أكواد فريدة، حاول مرة أخرى');
      }
    });

    try {
      tx();
      res.json({
        success: true,
        count: created.length,
        codes: created,
      });
    } catch (error: any) {
      res.status(400).json({ error: error?.message || 'تعذر إنشاء الأكواد' });
    }
  });

  app.delete('/api/admin/codes/:id', authenticateToken, requirePermission('codes.delete'), (req, res) => {
    db.prepare('DELETE FROM access_codes WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.post('/api/codes/activate', authenticateToken, rateLimit({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: 'code-activate' }), (req: any, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'يرجى إدخال الكود' });

    const accessCode = db.prepare('SELECT * FROM access_codes WHERE code = ? LIMIT 1').get(code) as any;
    if (!accessCode) return res.status(404).json({ error: 'الكود غير صحيح' });
    if (accessCode.expiry_date && new Date(accessCode.expiry_date) < new Date()) {
      return res.status(400).json({ error: 'انتهت صلاحية هذا الكود' });
    }
    if (Number(accessCode.used_count) >= Number(accessCode.usage_limit)) {
      return res.status(400).json({ error: 'تم استهلاك الحد الأقصى لهذا الكود' });
    }

    const existingRedemption = db.prepare('SELECT id FROM code_redemptions WHERE code_id = ? AND user_id = ?').get(accessCode.id, req.user.id) as any;
    if (existingRedemption) return res.status(400).json({ error: 'تم استخدام هذا الكود من قبل على حسابك' });

    if (accessCode.grade && req.user.grade && accessCode.grade !== req.user.grade) {
      return res.status(400).json({ error: 'هذا الكود مخصص لصف دراسي آخر' });
    }

    const expiresAt = accessCode.expiry_date || (accessCode.duration_days ? new Date(Date.now() + Number(accessCode.duration_days) * 86400000).toISOString() : null);
    let activatedLessons: any[] = [];
    const tx = db.transaction(() => {
      if (['lesson', 'single_lesson'].includes(String(accessCode.code_type || 'lesson'))) {
        const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(accessCode.lesson_id) as any;
        if (!lesson) throw new Error('الدرس المرتبط بهذا الكود غير موجود');
        if (lesson.grade && req.user.grade && lesson.grade !== req.user.grade) throw new Error('هذا الكود مخصص لدرس في صف دراسي مختلف');
        db.prepare(`
          INSERT INTO subscriptions (user_id, lesson_id, activated_at, expires_at, access_type, source_code_id)
          VALUES (?, ?, CURRENT_TIMESTAMP, ?, 'code', ?)
          ON CONFLICT(user_id, lesson_id) DO UPDATE SET activated_at = CURRENT_TIMESTAMP, expires_at = excluded.expires_at, access_type = 'code', source_code_id = excluded.source_code_id
        `).run(req.user.id, lesson.id, expiresAt, accessCode.id);
        db.prepare('INSERT INTO code_redemptions (code_id, user_id, lesson_id) VALUES (?, ?, ?)').run(accessCode.id, req.user.id, lesson.id);
        activatedLessons = [lesson];
      } else {
        const grade = accessCode.grade || req.user.grade;
        if (!grade) throw new Error('هذا الكود يحتاج صفاً دراسياً محدداً');
        const limit = Number(accessCode.lessons_limit || 0) || (String(accessCode.code_type) === 'annual' ? 100000 : 0);
        const lessonsQuery = 'SELECT * FROM lessons WHERE grade = ? ORDER BY created_at DESC';
        let lessons = db.prepare(lessonsQuery).all(grade) as any[];
        if (String(accessCode.code_type) === 'term' && accessCode.term_scope) lessons = lessons.filter((lesson:any) => String(lesson.term_scope || 'term_1') === String(accessCode.term_scope));
        if (String(accessCode.code_type) === 'courses_bundle' && Number(accessCode.courses_limit || 0) > 0) {
          const allowedCourseIds = [...new Set(lessons.filter((l:any)=>l.course_id).map((l:any)=>l.course_id))].slice(0, Number(accessCode.courses_limit));
          lessons = lessons.filter((lesson:any) => lesson.course_id && allowedCourseIds.includes(lesson.course_id));
        }
        if (limit > 0) lessons = lessons.slice(0, limit);
        if (!lessons.length) throw new Error('لا توجد دروس مطابقة لهذا الكود حالياً');
        activatedLessons = lessons;
        const stmt = db.prepare(`INSERT INTO subscriptions (user_id, lesson_id, activated_at, expires_at, access_type, source_code_id) VALUES (?, ?, CURRENT_TIMESTAMP, ?, 'code', ?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET activated_at = CURRENT_TIMESTAMP, expires_at = excluded.expires_at, access_type = 'code', source_code_id = excluded.source_code_id`);
        lessons.forEach((lesson:any) => {
          stmt.run(req.user.id, lesson.id, expiresAt, accessCode.id);
          db.prepare('INSERT OR IGNORE INTO code_redemptions (code_id, user_id, lesson_id) VALUES (?, ?, ?)').run(accessCode.id, req.user.id, lesson.id);
        });
      }
      db.prepare('UPDATE access_codes SET used_count = used_count + 1 WHERE id = ?').run(accessCode.id);
    });

    try { tx(); } catch (error:any) { return res.status(400).json({ error: error.message || 'تعذر تفعيل الكود' }); }

    const lessonTitle = activatedLessons.length === 1 ? activatedLessons[0].title : `${activatedLessons.length} درس`;
    notifyUser(req.user.id, 'code_activated', 'تم تفعيل الكود', `تم تفعيل الوصول إلى: ${lessonTitle}`, { target_route: 'lessons' });
    notifyStaff('code_used', 'تم استخدام كود', `قام الطالب ${req.user.name} بتفعيل كود من نوع ${accessCode.code_type}`, { target_route: 'manage-codes' });

    res.json({ success: true, lesson_title: lessonTitle, activated_count: activatedLessons.length, code_type: accessCode.code_type });
  });

  // Admin users
  app.get('/api/admin/users', authenticateToken, requirePermission('students.view'), (_req, res) => {
    const users = db.prepare(`
      SELECT id, name, first_name, second_name, third_name, email, phone, parent_phone, parent_report_frequency, grade, birth_date, governorate, study_track, role, created_at, banned_until, status_message,
             (SELECT COUNT(*) FROM subscriptions s WHERE s.user_id = users.id) as active_subscriptions
      FROM users WHERE role = 'student'
      ORDER BY created_at DESC
    `).all();
    res.json(users);
  });

  app.post('/api/admin/users/:id/ban', authenticateToken, requirePermission('students.ban'), (req, res) => {
    const until = parseIsoDate(req.body?.until);
    const message = clampText(req.body?.message, 500);
    if (!until) return res.status(400).json({ error: 'تاريخ الحظر غير صالح' });
    db.prepare('UPDATE users SET banned_until = ?, status_message = ? WHERE id = ?').run(until, message || null, req.params.id);
    notifyUser(Number(req.params.id), 'ban_notice', 'تم تقييد الحساب مؤقتاً', message || 'يرجى التواصل مع المدرس', {
      target_route: 'account',
    });
    res.json({ success: true });
  });

  app.post('/api/admin/users/:id/unban', authenticateToken, requirePermission('students.ban'), (req, res) => {
    db.prepare('UPDATE users SET banned_until = NULL WHERE id = ?').run(req.params.id);
    notifyUser(Number(req.params.id), 'unban_notice', 'تم رفع الحظر عن حسابك', 'يمكنك الآن استخدام المنصة مرة أخرى.', {
      target_route: 'account',
    });
    res.json({ success: true });
  });

  app.post('/api/admin/users/:id/message', authenticateToken, requirePermission('students.update'), (req, res) => {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.status(400).json({ error: 'الرسالة مطلوبة' });
    db.prepare('UPDATE users SET status_message = ? WHERE id = ?').run(message, req.params.id);
    notifyUser(Number(req.params.id), 'admin_message', 'رسالة من المدرس', message, {
      target_route: 'account',
    });
    res.json({ success: true });
  });

  app.post('/api/admin/users/:id/subscriptions', authenticateToken, requirePermission('students.update'), (req, res) => {
    const userId = parsePositiveInt(req.params.id);
    const lessonId = parsePositiveInt(req.body?.lesson_id || 0);
    const expiresAt = parseIsoDate(req.body?.expires_at);
    if (!userId || !lessonId) return res.status(400).json({ error: 'الطالب والدرس مطلوبان' });
    db.prepare(`
      INSERT INTO subscriptions (user_id, lesson_id, activated_at, expires_at, access_type)
      VALUES (?, ?, CURRENT_TIMESTAMP, ?, 'manual')
      ON CONFLICT(user_id, lesson_id) DO UPDATE SET
        activated_at = CURRENT_TIMESTAMP,
        expires_at = excluded.expires_at,
        access_type = 'manual'
    `).run(userId, lessonId, expiresAt);
    const lesson = db.prepare('SELECT title FROM lessons WHERE id = ?').get(lessonId) as any;
    notifyUser(userId, 'manual_access', 'تم منحك الوصول إلى درس', `قام المدرس بتفعيل الدرس: ${lesson?.title || 'درس جديد'}`, {
      target_type: 'lesson',
      target_id: lessonId,
      target_route: 'lessons',
    });
    res.json({ success: true });
  });

  app.delete('/api/admin/users/:id', authenticateToken, requirePermission('students.delete'), (req, res) => {
    try {
      db.prepare('DELETE FROM users WHERE id = ? AND role = ?').run(req.params.id, 'student');
      res.json({ success: true });
    } catch (err: any) {
      console.error('Delete user error:', err);
      res.status(500).json({ error: err?.message || 'حدث خطأ أثناء حذف الطالب' });
    }
  });

  app.get('/api/admin/users/:id/results', authenticateToken, requirePermission('reports.view'), (req, res) => {
    const results = db.prepare(`
      SELECT er.*, e.title as exam_title
      FROM exam_results er
      JOIN exams e ON er.exam_id = e.id
      WHERE er.user_id = ?
      ORDER BY er.completed_at DESC
    `).all(req.params.id);
    res.json(results);
  });

  app.get('/api/admin/users/:id/parent-report', authenticateToken, requirePermission('reports.view'), (req, res) => {
    const report = buildParentReport(parsePositiveInt(req.params.id));
    if (!report) return res.status(404).json({ error: 'الطالب غير موجود' });
    res.json(report);
  });

  app.post('/api/admin/users/:id/report-settings', authenticateToken, requirePermission('students.update'), (req, res) => {
    const frequency = clampText(req.body?.frequency || 'manual', 20);
    if (!['manual', 'weekly', 'monthly'].includes(frequency)) return res.status(400).json({ error: 'تكرار التقرير غير صالح' });
    db.prepare('UPDATE users SET parent_report_frequency = ? WHERE id = ?').run(frequency, req.params.id);
    res.json({ success: true });
  });

  app.get('/api/admin/users/:id', authenticateToken, requirePermission('students.view'), (req, res) => {
    const user = db.prepare('SELECT id, name, first_name, second_name, third_name, email, phone, parent_phone, parent_report_frequency, grade, birth_date, governorate, study_track, role, created_at, banned_until, status_message, avatar, gender FROM users WHERE id = ? AND role = ?').get(req.params.id, 'student') as any;
    if (!user) return res.status(404).json({ error: 'الطالب غير موجود' });
    res.json(user);
  });

  app.put('/api/admin/users/:id', authenticateToken, requirePermission('students.update'), (req, res) => {
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(req.params.id, 'student') as any;
    if (!target) return res.status(404).json({ error: 'الطالب غير موجود' });
    const name = clampText(req.body?.name ?? target.name, 120);
    const firstName = clampText(req.body?.first_name ?? target.first_name, 60);
    const secondName = clampText(req.body?.second_name ?? target.second_name, 60);
    const thirdName = clampText(req.body?.third_name ?? target.third_name, 60);
    const email = normalizeEmail(req.body?.email ?? target.email);
    const phone = normalizeEgyptPhone(normalizePhone(req.body?.phone ?? target.phone));
    const parentPhone = normalizeEgyptPhone(normalizePhone(req.body?.parent_phone ?? target.parent_phone));
    const grade = clampText(req.body?.grade ?? target.grade, 50);
    const birthDate = String(req.body?.birth_date ?? target.birth_date ?? '').trim();
    const governorate = String(req.body?.governorate ?? target.governorate ?? '').trim();
    const studyTrack = normalizeStudyTrack(req.body?.study_track ?? target.study_track);
    const gender = ['male', 'female'].includes(String(req.body?.gender || target.gender || 'male')) ? String(req.body?.gender || target.gender || 'male') : 'male';
    const password = String(req.body?.password || '').trim();
    if (!name || !firstName || !secondName || !thirdName || !email || !phone || !parentPhone || !isValidGrade(grade) || !birthDate || !governorate) return res.status(400).json({ error: 'يرجى استكمال البيانات الأساسية بشكل صحيح' });
    if (!isValidEmail(email) || !isValidPhone(phone) || !isValidPhone(parentPhone)) return res.status(400).json({ error: 'تحقق من البريد الإلكتروني وأرقام الهاتف' });
    if (!isValidGovernorate(governorate) || !isValidBirthDate(birthDate)) return res.status(400).json({ error: 'تحقق من تاريخ الميلاد والمحافظة' });
    if (isSecondaryGrade(grade) && !studyTrack) return res.status(400).json({ error: 'يجب اختيار الشعبة لطلاب المرحلة الثانوية' });
    const emailTaken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1').get(email, req.params.id) as any;
    if (emailTaken) return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
    const phoneTaken = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1').get(phone, req.params.id) as any;
    if (phoneTaken) return res.status(400).json({ error: 'رقم الهاتف مستخدم بالفعل' });
    db.prepare('UPDATE users SET name = ?, first_name = ?, second_name = ?, third_name = ?, email = ?, phone = ?, parent_phone = ?, grade = ?, birth_date = ?, governorate = ?, study_track = ?, gender = ? WHERE id = ?').run(name, firstName, secondName, thirdName, email, phone, parentPhone, grade, birthDate, governorate, isSecondaryGrade(grade) ? studyTrack : '', gender, req.params.id);
    if (password) {
      const passwordError = getPasswordValidationMessage(password);
      if (passwordError) return res.status(400).json({ error: passwordError });
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(password), req.params.id);
    }
    res.json({ success: true });
  });

  app.get('/api/chat/messages', authenticateToken, (req: any, res) => {
    const studentId = req.user.role === 'student' ? req.user.id : parsePositiveInt(req.query?.student_id || 0);
    if (!studentId) return res.status(400).json({ error: 'الطالب مطلوب' });
    const messages = db.prepare('SELECT * FROM support_messages WHERE student_id = ? ORDER BY created_at ASC').all(studentId);
    res.json(messages);
  });

  app.post('/api/chat/messages', authenticateToken, (req: any, res) => {
    const message = clampText(req.body?.message, 2000);
    if (!message) return res.status(400).json({ error: 'الرسالة مطلوبة' });
    const studentId = req.user.role === 'student' ? req.user.id : parsePositiveInt(req.body?.student_id || 0);
    if (!studentId) return res.status(400).json({ error: 'الطالب مطلوب' });
    const result = db.prepare('INSERT INTO support_messages (student_id, sender_id, sender_role, sender_name, message) VALUES (?, ?, ?, ?, ?)').run(studentId, req.user.id, req.user.role, req.user.name, message);
    if (req.user.role === 'student') {
      notifyStaff('support_chat', 'رسالة جديدة من طالب', `${req.user.name}: ${message.slice(0, 80)}`, { target_route: 'manage-users', target_id: studentId });
    } else {
      notifyUser(studentId, 'support_chat_reply', 'رد من المدرس', message.slice(0, 120), { target_route: 'dashboard' });
    }
    res.json({ id: result.lastInsertRowid });
  });

  // Profile
  app.get('/api/profile', authenticateToken, (req: any, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json(publicUser(user));
  });

  app.post('/api/profile/update', authenticateToken, (req: any, res) => {
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id) as any;
    if (!current) return res.status(404).json({ error: 'المستخدم غير موجود' });

    const name = req.body?.name !== undefined ? clampText(req.body.name, 120) : current.name;
    const firstName = req.body?.first_name !== undefined ? clampText(req.body.first_name, 60) : String(current.first_name || '').trim();
    const secondName = req.body?.second_name !== undefined ? clampText(req.body.second_name, 60) : String(current.second_name || '').trim();
    const thirdName = req.body?.third_name !== undefined ? clampText(req.body.third_name, 60) : String(current.third_name || '').trim();
    const avatar = req.body?.avatar !== undefined ? validateProfileMediaPath(req.body.avatar) : current.avatar;
    const coverPhoto = req.body?.cover_photo !== undefined ? validateProfileMediaPath(req.body.cover_photo) : current.cover_photo;
    const bio = req.body?.bio !== undefined ? clampText(req.body.bio, 1000) : current.bio;
    const avatarPositionY = Number.isFinite(Number(req.body?.avatar_position_y)) ? Math.max(0, Math.min(100, Number(req.body.avatar_position_y))) : Number(current.avatar_position_y ?? 50);
    const coverPositionY = Number.isFinite(Number(req.body?.cover_position_y)) ? Math.max(0, Math.min(100, Number(req.body.cover_position_y))) : Number(current.cover_position_y ?? 50);
    const parentPhoneRaw = req.body?.parent_phone !== undefined ? String(req.body.parent_phone).trim() : String(current.parent_phone || '').trim();
    const emailRaw = req.body?.email !== undefined ? String(req.body.email).trim() : String(current.email || '').trim();
    const phoneRaw = req.body?.phone !== undefined ? String(req.body.phone).trim() : String(current.phone || '').trim();
    const birthDate = req.body?.birth_date !== undefined ? String(req.body.birth_date).trim() : String(current.birth_date || '').trim();
    const governorate = req.body?.governorate !== undefined ? String(req.body.governorate).trim() : String(current.governorate || '').trim();
    const studyTrack = normalizeStudyTrack(req.body?.study_track !== undefined ? req.body.study_track : current.study_track);
    const parentPhone = parentPhoneRaw ? normalizeEgyptPhone(normalizePhone(parentPhoneRaw)) : null;
    const email = emailRaw ? normalizeEmail(emailRaw) : null;
    const phone = phoneRaw ? normalizeEgyptPhone(normalizePhone(phoneRaw)) : null;
    const gender = ['male', 'female'].includes(String(req.body?.gender || current.gender || 'male')) ? String(req.body?.gender || current.gender || 'male') : 'male';
    const isStudentProfile = current.role === 'student';

    if (isStudentProfile && (!name || !firstName || !secondName || !thirdName)) return res.status(400).json({ error: 'الاسم الكامل مطلوب' });
    if (!isStudentProfile && !name) return res.status(400).json({ error: 'الاسم مطلوب' });
    if (email && !isValidEmail(email)) return res.status(400).json({ error: 'البريد الإلكتروني غير صحيح' });
    if (phone && !isValidPhone(phone)) return res.status(400).json({ error: 'رقم الهاتف غير صحيح' });
    if (parentPhone && !isValidPhone(parentPhone)) return res.status(400).json({ error: 'رقم ولي الأمر غير صحيح' });
    if (isStudentProfile && (!birthDate || !isValidBirthDate(birthDate))) return res.status(400).json({ error: 'تاريخ الميلاد غير صحيح' });
    if (!isStudentProfile && birthDate && !isValidBirthDate(birthDate)) return res.status(400).json({ error: 'تاريخ الميلاد غير صحيح' });
    if (isStudentProfile && (!governorate || !isValidGovernorate(governorate))) return res.status(400).json({ error: 'المحافظة غير صحيحة' });
    if (!isStudentProfile && governorate && !isValidGovernorate(governorate)) return res.status(400).json({ error: 'المحافظة غير صحيحة' });
    if (isStudentProfile && isSecondaryGrade(current.grade) && !studyTrack) return res.status(400).json({ error: 'اختر الشعبة للمرحلة الثانوية' });

    if (email) {
      const emailTaken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1').get(email, req.user.id) as any;
      if (emailTaken) return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
    }
    if (phone) {
      const phoneTaken = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1').get(phone, req.user.id) as any;
      if (phoneTaken) return res.status(400).json({ error: 'رقم الهاتف مستخدم بالفعل' });
    }
    db.prepare('UPDATE users SET name = ?, first_name = ?, second_name = ?, third_name = ?, avatar = ?, cover_photo = ?, avatar_position_y = ?, cover_position_y = ?, bio = ?, parent_phone = ?, email = ?, phone = ?, birth_date = ?, governorate = ?, study_track = ?, gender = ? WHERE id = ?').run(name, firstName, secondName, thirdName, avatar, coverPhoto, avatarPositionY, coverPositionY, bio, parentPhone, email, phone, birthDate, governorate, isSecondaryGrade(current.grade) ? studyTrack : '', gender, req.user.id);
    res.json({ success: true });
  });

  app.post('/api/profile/change-password', authenticateToken, (req: any, res) => {
    const { oldPassword, newPassword } = req.body;
    
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'كلمة المرور القديمة والجديدة مطلوبة' });
    }
    
    const passwordError = getPasswordValidationMessage(newPassword);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    
    const user = db.prepare('SELECT id, password FROM users WHERE id = ?').get(req.user.id) as any;
    
    if (!verifyPassword(oldPassword, user.password)) {
      return res.status(401).json({ error: 'كلمة المرور القديمة غير صحيحة' });
    }
    
    if (oldPassword === newPassword) {
      return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون مختلفة عن القديمة' });
    }
    
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPassword(newPassword), req.user.id);
    res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
  });

  app.delete('/api/profile', authenticateToken, (req: any, res) => {
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    });
    tx();
    res.json({ success: true });
  });

  app.get('/api/teacher/posts', authenticateToken, (req: any, res) => {
    const userGrade = String(req.user.grade || 'all').trim() || 'all';
    const posts = db.prepare(`
      SELECT p.*,
             u.name as teacher_name,
             (SELECT COUNT(*) FROM post_comments WHERE post_id = p.id) as comments_count
      FROM teacher_posts p
      LEFT JOIN users u ON u.id = p.teacher_id
      WHERE ? = 'staff' OR p.target_grade = 'all' OR p.target_grade = ?
      ORDER BY p.created_at DESC
    `).all(isStaffRole(req.user.role) ? 'staff' : 'student', userGrade);
    res.json(posts);
  });

  app.post('/api/teacher/posts', authenticateToken, (req: any, res) => {
    if (!isStaffRole(req.user.role)) return res.status(403).json({ error: 'غير مسموح' });
    const payload = validateTeacherPostPayload(req.body);
    if ('error' in payload) return res.status(400).json({ error: payload.error });

    const { content, image_url, attachment_url, attachment_name, target_grade } = payload.value;
    const result = db.prepare(`
      INSERT INTO teacher_posts (teacher_id, content, image_url, attachment_url, attachment_name, target_grade)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, content, image_url, attachment_url, attachment_name, target_grade);

    const postId = Number(result.lastInsertRowid);
    const students = db.prepare(`
      SELECT id FROM users WHERE role = 'student' AND (? = 'all' OR grade = ?)
    `).all(target_grade, target_grade) as { id: number }[];

    students.forEach((student) => {
      notifyUser(student.id, 'teacher_post', 'منشور جديد من المدرس', 'تم نشر منشور جديد على صفحة المدرس.', {
        target_type: 'teacher_post',
        target_id: postId,
        target_route: 'teacher-profile'
      });
    });

    res.json({ id: postId });
  });

  app.put('/api/teacher/posts/:id', authenticateToken, (req: any, res) => {
    if (!isStaffRole(req.user.role)) return res.status(403).json({ error: 'غير مسموح' });
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) return res.status(400).json({ error: 'معرف المنشور غير صالح' });

    const existing = db.prepare('SELECT teacher_id FROM teacher_posts WHERE id = ?').get(postId) as any;
    if (!existing) return res.status(404).json({ error: 'المنشور غير موجود' });
    if (existing.teacher_id !== req.user.id) return res.status(403).json({ error: 'غير مسموح' });

    const payload = validateTeacherPostPayload(req.body);
    if ('error' in payload) return res.status(400).json({ error: payload.error });

    const { content, image_url, attachment_url, attachment_name, target_grade } = payload.value;
    db.prepare(`
      UPDATE teacher_posts
      SET content = ?, image_url = ?, attachment_url = ?, attachment_name = ?, target_grade = ?
      WHERE id = ?
    `).run(content, image_url, attachment_url, attachment_name, target_grade, postId);

    res.json({ id: postId });
  });

  app.delete('/api/teacher/posts/:id', authenticateToken, (req: any, res) => {
    if (!isStaffRole(req.user.role)) return res.status(403).json({ error: 'غير مصرح لك' });
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId) || postId <= 0) return res.status(400).json({ error: 'معرف المنشور غير صالح' });

    const existing = db.prepare('SELECT teacher_id FROM teacher_posts WHERE id = ?').get(postId) as any;
    if (!existing) return res.status(404).json({ error: 'المنشور غير موجود' });
    if (existing.teacher_id !== req.user.id) return res.status(403).json({ error: 'غير مسموح' });

    db.prepare('DELETE FROM teacher_posts WHERE id = ?').run(postId);
    res.json({ success: true });
  });

  app.get('/api/teacher/profile', authenticateToken, (_req, res) => {
    const teacher = db.prepare(`
      SELECT name, avatar, cover_photo, avatar_position_y, cover_position_y, bio, role
      FROM users
      WHERE role IN ('admin', 'supervisor')
      ORDER BY
        CASE WHEN COALESCE(NULLIF(TRIM(avatar), ''), NULLIF(TRIM(cover_photo), ''), NULLIF(TRIM(bio), '')) IS NOT NULL THEN 0 ELSE 1 END,
        CASE WHEN role = 'admin' THEN 0 ELSE 1 END,
        id ASC
      LIMIT 1
    `).get();
    res.json(teacher || null);
  });

  // Post likes
  app.post('/api/posts/:id/like', authenticateToken, (req: any, res) => {
    const postId = parseInt(req.params.id);
    if (isNaN(postId)) return res.status(400).json({ error: 'معرف المنشور غير صالح' });
    const existingPost = db.prepare('SELECT id FROM teacher_posts WHERE id = ?').get(postId);
    if (!existingPost) return res.status(404).json({ error: 'المنشور غير موجود' });

    const existingLike = db.prepare('SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user.id) as { id: number } | undefined;
    let liked = false;
    let count = 0;

    try {
      if (existingLike) {
        db.prepare('DELETE FROM post_likes WHERE id = ?').run(existingLike.id);
        liked = false;
      } else {
        db.prepare('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user.id);
        liked = true;
      }

      // Get updated count
      count = (db.prepare('SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?').get(postId) as any).count;

      res.json({ success: true, liked, count });
    } catch (error) {
      console.error('Like operation error:', error);
      res.status(500).json({ error: 'حدث خطأ في قاعدة البيانات' });
    }
  });

  app.get('/api/posts/:id/likes', authenticateToken, (req: any, res) => {
    const postId = parseInt(req.params.id);
    if (isNaN(postId)) return res.status(400).json({ error: 'معرف المنشور غير صالح' });
    const count = (db.prepare('SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?').get(postId) as any).count;
    const userLiked = db.prepare('SELECT id FROM post_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user.id) ? true : false;
    res.json({ count, liked: userLiked });
  });

  // Post comments
  app.post('/api/posts/:id/comments', authenticateToken, (req: any, res) => {
    const postId = parseInt(req.params.id);
    if (isNaN(postId)) return res.status(400).json({ error: 'معرف المنشور غير صالح' });
    const existingPost = db.prepare('SELECT id, teacher_id FROM teacher_posts WHERE id = ?').get(postId) as any;
    if (!existingPost) return res.status(404).json({ error: 'المنشور غير موجود' });

    const content = String(req.body?.content || '').trim();
    const parentCommentId = req.body?.parent_comment_id ? parseInt(String(req.body.parent_comment_id)) : null;
    if (!content) return res.status(400).json({ error: 'محتوى التعليق مطلوب' });

    if (parentCommentId) {
      const parentComment = db.prepare('SELECT id, post_id FROM post_comments WHERE id = ?').get(parentCommentId) as any;
      if (!parentComment || parentComment.post_id !== postId) {
        return res.status(400).json({ error: 'التعليق الأب غير صالح' });
      }
    }

    const result = db.prepare('INSERT INTO post_comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, ?, ?)').run(postId, req.user.id, parentCommentId, content);

    const teacher = db.prepare('SELECT name FROM users WHERE id = ?').get(existingPost.teacher_id) as any;
    notifyStaff(
      parentCommentId ? 'post_comment_reply' : 'post_comment',
      parentCommentId ? 'رد جديد على تعليق منشور' : 'تعليق جديد على منشور',
      `${parentCommentId ? 'تم إضافة رد جديد' : 'تعليق جديد'} على منشور من ${teacher?.name || 'المدرس'}`,
      {
        target_type: 'teacher_post',
        target_id: postId,
        target_route: 'teacher-profile',
        metadata: JSON.stringify({ comment_id: result.lastInsertRowid, parent_comment_id: parentCommentId || null })
      }
    );

    res.json({ id: result.lastInsertRowid });
  });

  app.post('/api/comments/:id/like', authenticateToken, (req: any, res) => {
    const commentId = parseInt(req.params.id);
    const source = String(req.query?.source || 'post');
    if (isNaN(commentId)) return res.status(400).json({ error: 'معرف التعليق غير صالح' });
    if (source !== 'post') return res.status(400).json({ error: 'الإعجاب متاح حالياً لتعليقات المنشورات فقط' });

    const existingComment = db.prepare('SELECT id FROM post_comments WHERE id = ?').get(commentId) as any;
    if (!existingComment) return res.status(404).json({ error: 'التعليق غير موجود' });

    const existingLike = db.prepare('SELECT id FROM post_comment_likes WHERE comment_id = ? AND user_id = ?').get(commentId, req.user.id) as any;
    let liked = false;
    if (existingLike) {
      db.prepare('DELETE FROM post_comment_likes WHERE id = ?').run(existingLike.id);
      liked = false;
    } else {
      db.prepare('INSERT INTO post_comment_likes (comment_id, user_id) VALUES (?, ?)').run(commentId, req.user.id);
      liked = true;
    }
    const count = (db.prepare('SELECT COUNT(*) as count FROM post_comment_likes WHERE comment_id = ?').get(commentId) as any)?.count || 0;
    res.json({ success: true, liked, count });
  });

  app.get('/api/posts/:id/comments', authenticateToken, (req: any, res) => {
    const postId = parseInt(req.params.id);
    if (isNaN(postId)) return res.status(400).json({ error: 'معرف المنشور غير صالح' });
    const comments = db.prepare(`
      SELECT
        pc.id,
        pc.post_id,
        pc.user_id,
        pc.parent_comment_id,
        pc.content,
        pc.created_at,
        u.name as user_name,
        u.avatar as user_avatar,
        COALESCE(likes.count, 0) as likes_count,
        CASE WHEN user_likes.id IS NOT NULL THEN 1 ELSE 0 END as liked,
        (SELECT COUNT(*) FROM post_comments child WHERE child.parent_comment_id = pc.id) as replies_count
      FROM post_comments pc
      JOIN users u ON pc.user_id = u.id
      LEFT JOIN (
        SELECT comment_id, COUNT(*) as count
        FROM post_comment_likes
        GROUP BY comment_id
      ) likes ON likes.comment_id = pc.id
      LEFT JOIN post_comment_likes user_likes ON user_likes.comment_id = pc.id AND user_likes.user_id = ?
      WHERE pc.post_id = ?
      ORDER BY CASE WHEN pc.parent_comment_id IS NULL THEN 0 ELSE 1 END ASC, pc.created_at ASC
    `).all(req.user.id, postId) as any[];

    const byParent = new Map<number, any[]>();
    const roots: any[] = [];
    comments.forEach((comment) => {
      const item = {
        ...comment,
        liked: !!comment.liked,
        replies: []
      };
      if (comment.parent_comment_id) {
        const arr = byParent.get(comment.parent_comment_id) || [];
        arr.push(item);
        byParent.set(comment.parent_comment_id, arr);
      } else {
        roots.push(item);
      }
    });
    roots.forEach((comment) => {
      comment.replies = byParent.get(comment.id) || [];
    });

    res.json(roots);
  });

  // Saved lessons
  app.get('/api/lessons/saved', authenticateToken, (req: any, res) => {
    const lessons = db.prepare(`
      SELECT l.*, c.name AS course_name, c.image_url AS course_image_url, e.title AS exam_title
      FROM lessons l
      JOIN saved_lessons sl ON sl.lesson_id = l.id
      LEFT JOIN courses c ON l.course_id = c.id
      LEFT JOIN exams e ON l.exam_id = e.id
      WHERE sl.user_id = ?
      ORDER BY sl.saved_at DESC
    `).all(req.user.id) as any[];

    const lessonIds = lessons.map((lesson) => lesson.id);
    let attachmentsByLesson: Record<number, any[]> = {};
    if (lessonIds.length > 0) {
      const attachments = db.prepare(`SELECT lesson_id, url, file_name FROM lesson_attachments WHERE lesson_id IN (${lessonIds.map(() => '?').join(',')}) ORDER BY created_at ASC`).all(...lessonIds) as any[];
      attachmentsByLesson = attachments.reduce((acc: any, attachment: any) => {
        acc[attachment.lesson_id] = acc[attachment.lesson_id] || [];
        acc[attachment.lesson_id].push({ url: attachment.url, name: attachment.file_name });
        return acc;
      }, {} as Record<number, any[]>);
    }

    const enrichedLessons = lessons.map((lesson) => ({
      ...lesson,
      attachments: attachmentsByLesson[lesson.id] || [],
    }));

    if (isStaffRole(req.user.role)) return res.json(enrichedLessons);
    res.json(enrichedLessons.map((lesson) => mapLessonForStudent(lesson, req.user.id)));
  });

  app.post('/api/lessons/:id/save', authenticateToken, (req: any, res) => {
    try {
      db.prepare('INSERT INTO saved_lessons (user_id, lesson_id) VALUES (?, ?)').run(req.user.id, req.params.id);
      res.json({ success: true, saved: true });
    } catch {
      db.prepare('DELETE FROM saved_lessons WHERE user_id = ? AND lesson_id = ?').run(req.user.id, req.params.id);
      res.json({ success: true, saved: false });
    }
  });


  app.post('/api/presence/ping', authenticateToken, (req: any, res) => {
    db.prepare('UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.user.id);
    res.json({ success: true, server_time: new Date().toISOString() });
  });

  app.post('/api/activity/heartbeat', authenticateToken, (req: any, res) => {
    const sessionId = upsertActivitySession(req.user.id, req.body || {}, { endSession: false });
    db.prepare('UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.user.id);
    res.json({ success: true, session_id: sessionId, server_time: new Date().toISOString() });
  });

  app.post('/api/activity/end', authenticateToken, (req: any, res) => {
    const sessionId = upsertActivitySession(req.user.id, req.body || {}, { endSession: true });
    db.prepare('UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.user.id);
    res.json({ success: true, session_id: sessionId });
  });

  app.get('/api/messages/conversations', authenticateToken, (req: any, res) => {
    const q = String(req.query?.q || '').trim().toLowerCase();
    if (isStaffRole(req.user.role)) {
      const students = db.prepare(`
        SELECT u.id, u.name, u.phone, u.grade, u.avatar, u.last_seen_at
        FROM users u
        WHERE u.role = 'student'
        ORDER BY u.last_seen_at DESC, u.created_at DESC
      `).all() as any[];
      const items = students.map((student) => {
        const conversation = getOrCreateConversation(Number(student.id));
        const meta = getConversationMeta(Number(conversation.id));
        return mapConversationForViewer(meta, req.user.role);
      }).filter(Boolean);
      const filtered = !q ? items : items.filter((item: any) => [item.student_name, item.student_phone, getGradeLabel(item.student_grade || '')].join(' ').toLowerCase().includes(q));
      return res.json(filtered.sort((a: any, b: any) => String(b.last_message_at || '').localeCompare(String(a.last_message_at || ''))));
    }

    const conversation = getOrCreateConversation(Number(req.user.id));
    return res.json([mapConversationForViewer(getConversationMeta(Number(conversation.id)), 'student')]);
  });

  app.get('/api/messages/students/search', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    const q = String(req.query?.q || '').trim().toLowerCase();
    const students = db.prepare("SELECT id, name, phone, grade, avatar, last_seen_at FROM users WHERE role = 'student' ORDER BY name ASC").all() as any[];
    const filtered = !q ? students.slice(0, 50) : students.filter((item) => [item.name, item.phone, getGradeLabel(item.grade || '')].join(' ').toLowerCase().includes(q)).slice(0, 50);
    res.json(filtered.map((student) => ({ ...student, online: isUserOnline(student.last_seen_at) })));
  });

  app.get('/api/messages/conversations/:id/messages', authenticateToken, (req: any, res) => {
    const conversationId = parsePositiveInt(req.params.id, 0);
    if (!conversationId) return res.status(400).json({ error: 'رقم المحادثة غير صالح' });
    const access = assertConversationAccess(req.user, conversationId);
    if ((access as any).error) return res.status(403).json({ error: (access as any).error });

    markConversationRead(conversationId, req.user.role);
    const conversation = getConversationMeta(conversationId);
    const rows = db.prepare(`
      SELECT * FROM chat_messages
      WHERE conversation_id = ? AND ${isStaffRole(req.user.role) ? 'is_deleted_for_staff = 0' : 'is_deleted_for_student = 0'}
      ORDER BY created_at ASC, id ASC
    `).all(conversationId) as any[];

    res.json({
      conversation: mapConversationForViewer(conversation, req.user.role),
      messages: rows.map((row) => ({
        ...row,
        is_mine: Number(row.sender_id) === Number(req.user.id),
        seen_by_student: !!row.read_by_student_at,
        seen_by_staff: !!row.read_by_staff_at,
      })),
    });
  });

  app.post('/api/messages/conversations', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    const studentId = parsePositiveInt(req.body?.student_id || 0, 0);
    if (!studentId) return res.status(400).json({ error: 'الطالب غير صالح' });
    const student = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").get(studentId) as any;
    if (!student) return res.status(404).json({ error: 'الطالب غير موجود' });
    const conversation = getOrCreateConversation(studentId);
    res.json(mapConversationForViewer(getConversationMeta(Number(conversation.id)), req.user.role));
  });

  app.post('/api/messages/conversations/:id/messages', authenticateToken, (req: any, res) => {
    const conversationId = parsePositiveInt(req.params.id, 0);
    const access = assertConversationAccess(req.user, conversationId);
    if ((access as any).error) return res.status(403).json({ error: (access as any).error });
    const conversation = (access as any).conversation;

    const body = String(req.body?.body || '').trim();
    const attachmentUrl = String(req.body?.attachment_url || '').trim();
    const attachmentName = String(req.body?.attachment_name || '').trim();
    const attachmentMime = String(req.body?.attachment_mime || '').trim();
    const messageType = attachmentUrl ? 'file' : 'text';
    if (!body && !attachmentUrl) return res.status(400).json({ error: 'لا يمكن إرسال رسالة فارغة' });

    const block = db.prepare('SELECT * FROM chat_blocks WHERE student_id = ?').get(conversation.student_id) as any;
    if (block && !isStaffRole(req.user.role)) return res.status(403).json({ error: 'تم إيقاف المحادثة من طرف المدرس' });

    const result = db.prepare(`
      INSERT INTO chat_messages (conversation_id, sender_id, sender_role, message_type, body, attachment_url, attachment_name, attachment_mime)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(conversationId, req.user.id, req.user.role, messageType, body || null, attachmentUrl || null, attachmentName || null, attachmentMime || null);
    db.prepare('UPDATE chat_conversations SET updated_at = CURRENT_TIMESTAMP, deleted_by_student = 0, deleted_by_staff = 0 WHERE id = ?').run(conversationId);

    if (isStaffRole(req.user.role)) {
      notifyUser(conversation.student_id, 'new_message', 'رسالة جديدة', `لديك رسالة جديدة من المدرس ${req.user.name}`, { target_route: 'messages', target_type: 'conversation', target_id: conversationId });
    } else {
      notifyStaff('new_message', 'رسالة جديدة من طالب', `${req.user.name}: ${(body || attachmentName || 'مرفق').slice(0, 80)}`, { target_route: 'messages', target_type: 'conversation', target_id: conversationId, metadata: { student_id: conversation.student_id } });
    }

    const created = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(result.lastInsertRowid);
    res.json({ success: true, message: created });
  });

  app.delete('/api/messages/messages/:id', authenticateToken, (req: any, res) => {
    const messageId = parsePositiveInt(req.params.id, 0);
    const message = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(messageId) as any;
    if (!message) return res.status(404).json({ error: 'الرسالة غير موجودة' });
    const access = assertConversationAccess(req.user, Number(message.conversation_id));
    if ((access as any).error) return res.status(403).json({ error: (access as any).error });

    if (isStaffRole(req.user.role)) {
      db.prepare('UPDATE chat_messages SET is_deleted_for_staff = 1 WHERE id = ?').run(messageId);
    } else {
      db.prepare('UPDATE chat_messages SET is_deleted_for_student = 1 WHERE id = ?').run(messageId);
    }
    res.json({ success: true });
  });

  app.delete('/api/messages/conversations/:id', authenticateToken, (req: any, res) => {
    const conversationId = parsePositiveInt(req.params.id, 0);
    const access = assertConversationAccess(req.user, conversationId);
    if ((access as any).error) return res.status(403).json({ error: (access as any).error });
    if (isStaffRole(req.user.role)) {
      db.prepare('UPDATE chat_messages SET is_deleted_for_staff = 1 WHERE conversation_id = ?').run(conversationId);
      db.prepare('UPDATE chat_conversations SET deleted_by_staff = 1, staff_last_cleared_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(conversationId);
    } else {
      db.prepare('UPDATE chat_messages SET is_deleted_for_student = 1 WHERE conversation_id = ?').run(conversationId);
      db.prepare('UPDATE chat_conversations SET deleted_by_student = 1, student_last_cleared_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(conversationId);
    }
    res.json({ success: true });
  });

  app.post('/api/messages/conversations/:id/block', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    const conversationId = parsePositiveInt(req.params.id, 0);
    const conversation = db.prepare('SELECT * FROM chat_conversations WHERE id = ?').get(conversationId) as any;
    if (!conversation) return res.status(404).json({ error: 'المحادثة غير موجودة' });
    const reason = String(req.body?.reason || '').trim();
    db.prepare(`
      INSERT INTO chat_blocks (student_id, blocked_by, reason)
      VALUES (?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET blocked_by = excluded.blocked_by, reason = excluded.reason, created_at = CURRENT_TIMESTAMP
    `).run(conversation.student_id, req.user.id, reason || null);
    notifyUser(conversation.student_id, 'chat_blocked', 'تم إيقاف المحادثة', reason || 'قام المدرس بإيقاف المحادثة مؤقتًا', { target_route: 'messages', target_type: 'conversation', target_id: conversationId });
    res.json({ success: true });
  });

  app.delete('/api/messages/conversations/:id/block', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    const conversationId = parsePositiveInt(req.params.id, 0);
    const conversation = db.prepare('SELECT * FROM chat_conversations WHERE id = ?').get(conversationId) as any;
    if (!conversation) return res.status(404).json({ error: 'المحادثة غير موجودة' });
    db.prepare('DELETE FROM chat_blocks WHERE student_id = ?').run(conversation.student_id);
    res.json({ success: true });
  });

  // Notifications
  app.get('/api/notifications', authenticateToken, (req: any, res) => {
    const notifications = db.prepare("SELECT * FROM notifications WHERE user_id = ? AND COALESCE(type, '') != 'new_message' ORDER BY created_at DESC LIMIT 100").all(req.user.id);
    res.json(notifications);
  });

  app.get('/api/messages/summary', authenticateToken, (req: any, res) => {
    res.json(getUnreadMessagesSummary(req.user));
  });

  app.post('/api/notifications/:id/read', authenticateToken, (req: any, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.delete('/api/notifications/:id', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.delete('/api/notifications', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.user.id);
    res.json({ success: true });
  });

  app.post('/api/notifications/read-all', authenticateToken, (req: any, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
    res.json({ success: true });
  });

  // Comments
  app.get('/api/lessons/:id/comments', authenticateToken, (req, res) => {
    const comments = db.prepare(`
      SELECT c.*, u.name as user_name, u.avatar as user_avatar
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.lesson_id = ?
      ORDER BY c.created_at DESC
    `).all(req.params.id);
    res.json(comments);
  });

  app.post('/api/lessons/:id/comments', authenticateToken, (req: any, res) => {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id) as any;
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود' });
    if (!isStaffRole(req.user.role)) {
      const access = getLessonAccess(req.user.id, lesson);
      if (!access.canAccess) return res.status(403).json({ error: access.reason });
    }
    const content = String(req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'التعليق فارغ' });

    const result = db.prepare('INSERT INTO comments (lesson_id, user_id, content) VALUES (?, ?, ?)').run(req.params.id, req.user.id, content);
    notifyStaff('comment', 'تعليق جديد', `قام الطالب ${req.user.name} بالتعليق على درس: ${lesson.title}`, {
      target_route: 'manage-comments',
      target_type: 'lesson_comment',
      target_id: Number(result.lastInsertRowid),
      metadata: { lesson_id: lesson.id }
    });
    res.json({ success: true });
  });

  app.delete('/api/comments/:id', authenticateToken, (req: any, res) => {
    const source = String(req.query?.source || 'lesson');
    if (source === 'post') {
      const comment = db.prepare('SELECT user_id, parent_comment_id FROM post_comments WHERE id = ?').get(req.params.id) as any;
      if (!comment) return res.status(404).json({ error: 'التعليق غير موجود' });
      if (!isStaffRole(req.user.role) && comment.user_id !== req.user.id) return res.status(403).json({ error: 'غير مصرح لك' });
      db.prepare('DELETE FROM post_comments WHERE id = ? OR parent_comment_id = ?').run(req.params.id, req.params.id);
      return res.json({ success: true });
    }
    const comment = db.prepare('SELECT user_id FROM comments WHERE id = ?').get(req.params.id) as any;
    if (!comment) return res.status(404).json({ error: 'التعليق غير موجود' });
    if (!isStaffRole(req.user.role) && comment.user_id !== req.user.id) return res.status(403).json({ error: 'غير مصرح لك' });
    db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.get('/api/admin/comments', authenticateToken, requirePermission('comments.moderate'), (req, res) => {
    const grade = String(req.query?.grade || '').trim();
    const source = String(req.query?.source || '').trim();
    const lessonComments = db.prepare(`
      SELECT c.id, c.content, c.created_at, c.user_id, u.name as user_name, u.grade, l.title as item_title, 'lesson' as source
      FROM comments c
      JOIN users u ON u.id = c.user_id
      JOIN lessons l ON l.id = c.lesson_id
      WHERE (? = '' OR u.grade = ?)
      ORDER BY c.created_at DESC
    `).all(grade, grade) as any[];
    const postComments = db.prepare(`
      SELECT pc.id, pc.post_id, pc.content, pc.created_at, pc.user_id, u.name as user_name, u.grade, tp.content as item_title, 'post' as source,
             pc.parent_comment_id,
             COALESCE((SELECT COUNT(*) FROM post_comment_likes pcl WHERE pcl.comment_id = pc.id), 0) as likes_count,
             COALESCE((SELECT COUNT(*) FROM post_comments child WHERE child.parent_comment_id = pc.id), 0) as replies_count
      FROM post_comments pc
      JOIN users u ON u.id = pc.user_id
      JOIN teacher_posts tp ON tp.id = pc.post_id
      WHERE (? = '' OR u.grade = ?)
      ORDER BY pc.created_at DESC
    `).all(grade, grade) as any[];
    let comments = [...lessonComments, ...postComments];
    if (source === 'lesson' || source === 'post') comments = comments.filter((item:any) => item.source === source);
    comments = comments.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    res.json(comments);
  });

  app.get('/api/comments/my', authenticateToken, (req: any, res) => {
    const comments = db.prepare(`
      SELECT c.*, l.title as lesson_title
      FROM comments c
      JOIN lessons l ON l.id = c.lesson_id
      WHERE c.user_id = ?
      ORDER BY c.created_at DESC
    `).all(req.user.id);
    res.json(comments);
  });

  // Requests
  app.post('/api/requests/code', authenticateToken, (req: any, res) => {
    const lessonId = Number(req.body?.lesson_id || 0);
    const lesson = db.prepare('SELECT title FROM lessons WHERE id = ?').get(lessonId) as any;
    notifyStaff('code_request', 'طلب كود جديد', `يرغب الطالب ${req.user.name} في الحصول على كود لدرس: ${lesson?.title || 'غير محدد'}`, {
      target_route: 'manage-codes',
      target_type: lessonId ? 'lesson' : undefined,
      target_id: lessonId || undefined,
    });
    res.json({ success: true });
  });

  app.post('/api/requests/subscription', authenticateToken, (req: any, res) => {
    notifyStaff('subscription_request', 'طلب اشتراك جديد', `يرغب الطالب ${req.user.name} في الاشتراك في المنصة`, {
      target_route: 'admin-stats',
    });
    res.json({ success: true });
  });


  app.get('/api/admin/permissions/catalog', authenticateToken, isAdmin, (_req, res) => {
    const rows = db.prepare('SELECT key, category, label, description FROM staff_permissions ORDER BY category ASC, label ASC').all();
    res.json(rows);
  });

  app.get('/api/admin/roles', authenticateToken, isAdmin, (_req, res) => {
    const roles = db.prepare(`
      SELECT r.id, r.name, r.code, r.description, r.is_system, r.is_active, r.created_at, r.updated_at,
        COALESCE(json_group_array(p.key) FILTER (WHERE p.key IS NOT NULL), '[]') as permissions_json
      FROM staff_roles r
      LEFT JOIN staff_role_permissions rp ON rp.role_id = r.id
      LEFT JOIN staff_permissions p ON p.id = rp.permission_id
      GROUP BY r.id
      ORDER BY r.is_system DESC, r.name ASC
    `).all() as any[];
    res.json(roles.map((role) => ({ ...role, permissions: parseJsonArray(role.permissions_json) })));
  });

  app.post('/api/admin/roles', authenticateToken, isAdmin, (req: any, res) => {
    const name = clampText(req.body?.name, 120);
    const code = String(req.body?.code || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 60);
    const description = clampText(req.body?.description, 400);
    const permissionKeys = Array.isArray(req.body?.permissions) ? Array.from(new Set(req.body.permissions.map((item: any) => String(item || '').trim()).filter(Boolean))) : [];
    if (!name || !code) return res.status(400).json({ error: 'اسم الدور والكود مطلوبان' });
    const existing = db.prepare('SELECT id FROM staff_roles WHERE code = ? OR name = ? LIMIT 1').get(code, name) as any;
    if (existing) return res.status(400).json({ error: 'يوجد Role بنفس الاسم أو الكود' });
    const result = db.prepare('INSERT INTO staff_roles (name, code, description, is_system, is_active, updated_at) VALUES (?, ?, ?, 0, 1, CURRENT_TIMESTAMP)').run(name, code, description);
    const roleId = Number(result.lastInsertRowid);
    const link = db.prepare(`
      INSERT OR IGNORE INTO staff_role_permissions (role_id, permission_id)
      SELECT ?, id FROM staff_permissions WHERE key = ?
    `);
    for (const key of permissionKeys) link.run(roleId, key);
    logAdminActivity(req, { action: 'create_role', entityType: 'staff_role', entityId: roleId, entityTitle: name, section: 'roles', metadata: { code, permissions: permissionKeys } });
    res.json({ id: roleId, success: true });
  });

  app.put('/api/admin/roles/:id', authenticateToken, isAdmin, (req: any, res) => {
    const roleId = Number(req.params.id || 0);
    if (!roleId) return res.status(400).json({ error: 'الدور غير صالح' });
    const role = db.prepare('SELECT * FROM staff_roles WHERE id = ?').get(roleId) as any;
    if (!role) return res.status(404).json({ error: 'الدور غير موجود' });
    const name = clampText(req.body?.name, 120) || role.name;
    const description = clampText(req.body?.description, 400) || role.description;
    const isActive = req.body?.is_active === undefined ? Number(role.is_active || 1) : Number(req.body?.is_active ? 1 : 0);
    const permissionKeys = Array.isArray(req.body?.permissions) ? Array.from(new Set(req.body.permissions.map((item: any) => String(item || '').trim()).filter(Boolean))) : null;
    db.prepare('UPDATE staff_roles SET name = ?, description = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, description, isActive, roleId);
    if (permissionKeys) {
      db.prepare('DELETE FROM staff_role_permissions WHERE role_id = ?').run(roleId);
      const link = db.prepare(`
        INSERT OR IGNORE INTO staff_role_permissions (role_id, permission_id)
        SELECT ?, id FROM staff_permissions WHERE key = ?
      `);
      for (const key of permissionKeys) link.run(roleId, key);
    }
    logAdminActivity(req, { action: 'update_role', entityType: 'staff_role', entityId: roleId, entityTitle: name, section: 'roles', metadata: { is_active: isActive, permissions: permissionKeys } });
    res.json({ success: true });
  });

  app.delete('/api/admin/roles/:id', authenticateToken, isAdmin, (req: any, res) => {
    const roleId = Number(req.params.id || 0);
    if (!roleId) return res.status(400).json({ error: 'الدور غير صالح' });
    const role = db.prepare('SELECT * FROM staff_roles WHERE id = ?').get(roleId) as any;
    if (!role) return res.status(404).json({ error: 'الدور غير موجود' });
    if (role.is_system) return res.status(400).json({ error: 'لا يمكن حذف Role أساسي من النظام' });
    db.prepare('DELETE FROM staff_roles WHERE id = ?').run(roleId);
    logAdminActivity(req, { action: 'delete_role', entityType: 'staff_role', entityId: roleId, entityTitle: role.name, section: 'roles' });
    res.json({ success: true });
  });

  app.get('/api/admin/activity-logs', authenticateToken, isAdmin, (req: any, res) => {
    const actorUserId = Number(req.query?.actor_user_id || 0) || null;
    const action = clampText(req.query?.action, 80);
    const section = clampText(req.query?.section, 120);
    const dateFrom = clampText(req.query?.date_from, 40);
    const dateTo = clampText(req.query?.date_to, 40);
    const limit = Number(req.query?.limit || 50);
    const offset = Number(req.query?.offset || 0);
    res.json(getSupervisorActivitySummary({ actorUserId, action, section, dateFrom, dateTo, limit, offset }));
  });

  app.get('/api/admin/activity-report-schedule', authenticateToken, isAdmin, (req: any, res) => {
    const schedule = db.prepare('SELECT * FROM admin_report_schedules WHERE admin_user_id = ? LIMIT 1').get(req.user.id) as any;
    if (!schedule) return res.json({ frequency: 'daily', delivery_channel: 'internal', hour_of_day: 9, day_of_week: 1, is_enabled: 1, include_inactive_only: 0 });
    res.json(schedule);
  });

  app.put('/api/admin/activity-report-schedule', authenticateToken, isAdmin, (req: any, res) => {
    const frequency = ['hourly', 'daily', 'weekly'].includes(String(req.body?.frequency || 'daily')) ? String(req.body?.frequency) : 'daily';
    const deliveryChannel = ['internal'].includes(String(req.body?.delivery_channel || 'internal')) ? String(req.body?.delivery_channel) : 'internal';
    const hourOfDay = Math.max(0, Math.min(23, Number(req.body?.hour_of_day || 9)));
    const dayOfWeek = Math.max(1, Math.min(7, Number(req.body?.day_of_week || 1)));
    const isEnabled = Number(req.body?.is_enabled ? 1 : 0);
    const includeInactiveOnly = Number(req.body?.include_inactive_only ? 1 : 0);
    db.prepare(`
      INSERT INTO admin_report_schedules (admin_user_id, frequency, delivery_channel, hour_of_day, day_of_week, is_enabled, include_inactive_only, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(admin_user_id) DO UPDATE SET frequency = excluded.frequency, delivery_channel = excluded.delivery_channel, hour_of_day = excluded.hour_of_day, day_of_week = excluded.day_of_week, is_enabled = excluded.is_enabled, include_inactive_only = excluded.include_inactive_only, updated_at = CURRENT_TIMESTAMP
    `).run(req.user.id, frequency, deliveryChannel, hourOfDay, dayOfWeek, isEnabled, includeInactiveOnly);
    logAdminActivity(req, { action: 'update_schedule', entityType: 'admin_report_schedule', entityId: req.user.id, entityTitle: 'متابعة المشرفين', section: 'supervisor_reports', metadata: { frequency, deliveryChannel, hourOfDay, dayOfWeek, isEnabled, includeInactiveOnly } });
    res.json({ success: true });
  });

  app.post('/api/admin/activity-reports/run-now', authenticateToken, isAdmin, (req: any, res) => {
    const summary = getSupervisorActivitySummary({ limit: 20 });
    const message = `تقرير فوري: ${Number(summary.totals?.total_logs || 0)} عملية، وعدد المشرفين النشطين ${Number(summary.totals?.active_staff || 0)}.`;
    db.prepare(`
      INSERT INTO notifications (user_id, type, title, message, target_type, target_route, metadata)
      VALUES (?, 'admin_supervisor_report', 'تقرير فوري للمشرفين', ?, 'internal_report', 'manage-supervisors', ?)
    `).run(req.user.id, message, serializeSafeMetadata(summary));
    logAdminActivity(req, { action: 'run_report', entityType: 'supervisor_report', entityId: req.user.id, entityTitle: 'تقرير فوري', section: 'supervisor_reports' });
    res.json({ success: true, summary });
  });

  app.get('/api/admin/supervisors', authenticateToken, isAdmin, (_req, res) => {
    const supervisors = db.prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, u.last_login, u.avatar, u.bio,
        COALESCE(json_group_array(json_object('id', r.id, 'name', r.name, 'code', r.code)) FILTER (WHERE r.id IS NOT NULL), '[]') as roles_json
      FROM users u
      LEFT JOIN staff_user_roles ur ON ur.user_id = u.id
      LEFT JOIN staff_roles r ON r.id = ur.role_id
      WHERE u.role = 'supervisor'
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `).all() as any[];
    res.json(supervisors.map((item) => ({ ...item, roles: parseJsonArray(item.roles_json) })));
  });

  app.post('/api/admin/supervisors', authenticateToken, isAdmin, (req: any, res) => {
    const name = clampText(req.body?.name, 120);
    const email = normalizeEmail(req.body?.email);
    const phone = normalizeEgyptPhone(normalizePhone(req.body?.phone));
    const password = String(req.body?.password || '');
    const roleIds = Array.isArray(req.body?.role_ids) ? req.body.role_ids.map((item: any) => Number(item || 0)).filter(Boolean) : [];
    if (!name || !email || !phone || !password) return res.status(400).json({ error: 'يرجى استكمال بيانات المشرف' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
    if (!isValidPhone(phone)) return res.status(400).json({ error: 'صيغة رقم الهاتف غير صحيحة' });
    const passwordError = getPasswordValidationMessage(password);
    if (passwordError) return res.status(400).json({ error: passwordError });
    const exists = db.prepare('SELECT id FROM users WHERE email = ? OR phone = ? LIMIT 1').get(email, phone) as any;
    if (exists) return res.status(400).json({ error: 'يوجد حساب بنفس البريد أو الهاتف' });
    const result = db.prepare(`
      INSERT INTO users (name, email, phone, password, role)
      VALUES (?, ?, ?, ?, 'supervisor')
    `).run(name, email, phone, hashPassword(password));
    const supervisorId = Number(result.lastInsertRowid);
    const assignRole = db.prepare('INSERT OR IGNORE INTO staff_user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)');
    for (const roleId of roleIds) assignRole.run(supervisorId, roleId, req.user.id);
    notifyStaff('staff_update', 'إضافة مشرف جديد', `تمت إضافة المشرف ${name} لمساعدة الإدارة.`);
    logAdminActivity(req, { action: 'create_supervisor', entityType: 'supervisor', entityId: supervisorId, entityTitle: name, section: 'supervisors', targetUserId: supervisorId, targetRole: 'supervisor', metadata: { role_ids: roleIds } });
    res.json({ id: supervisorId });
  });

  app.put('/api/admin/supervisors/:id/roles', authenticateToken, isAdmin, (req: any, res) => {
    const supervisorId = Number(req.params.id || 0);
    const roleIds = Array.isArray(req.body?.role_ids) ? req.body.role_ids.map((item: any) => Number(item || 0)).filter(Boolean) : [];
    if (!supervisorId) return res.status(400).json({ error: 'المشرف غير صالح' });
    const supervisor = db.prepare("SELECT id, name FROM users WHERE id = ? AND role = 'supervisor'").get(supervisorId) as any;
    if (!supervisor) return res.status(404).json({ error: 'المشرف غير موجود' });
    db.prepare('DELETE FROM staff_user_roles WHERE user_id = ?').run(supervisorId);
    const assignRole = db.prepare('INSERT OR IGNORE INTO staff_user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)');
    for (const roleId of roleIds) assignRole.run(supervisorId, roleId, req.user.id);
    logAdminActivity(req, { action: 'assign_roles', entityType: 'supervisor', entityId: supervisorId, entityTitle: supervisor.name, section: 'supervisors', targetUserId: supervisorId, targetRole: 'supervisor', metadata: { role_ids: roleIds } });
    res.json({ success: true });
  });

  app.delete('/api/admin/supervisors/:id', authenticateToken, isAdmin, (req: any, res) => {
    const supervisorId = Number(req.params.id || 0);
    if (!supervisorId) return res.status(400).json({ error: 'المشرف غير صالح' });
    const supervisor = db.prepare("SELECT id, name FROM users WHERE id = ? AND role = 'supervisor'").get(supervisorId) as any;
    if (!supervisor) return res.status(404).json({ error: 'المشرف غير موجود' });
    db.prepare('DELETE FROM users WHERE id = ?').run(supervisorId);
    notifyStaff('staff_update', 'حذف مشرف', `تم حذف المشرف ${supervisor.name} من فريق الإدارة.`);
    logAdminActivity(req, { action: 'delete_supervisor', entityType: 'supervisor', entityId: supervisorId, entityTitle: supervisor.name, section: 'supervisors', targetUserId: supervisorId, targetRole: 'supervisor' });
    res.json({ success: true });
  });

  app.post('/api/admin/broadcast', authenticateToken, requirePermission('notifications.send'), (req: any, res) => {
    const title = clampText(req.body?.title, 180);
    const message = clampText(req.body?.message, 2000);
    const grade = clampText(req.body?.grade, 50);
    if (!title || !message) return res.status(400).json({ error: 'العنوان والرسالة مطلوبان' });
    let recipients: any[] = [];
    if (grade && !isValidGrade(grade)) return res.status(400).json({ error: 'الصف الدراسي غير صالح' });
    if (grade) {
      recipients = db.prepare("SELECT id FROM users WHERE role = 'student' AND grade = ?").all(grade) as any[];
    } else {
      recipients = db.prepare("SELECT id FROM users WHERE role = 'student'").all() as any[];
    }
    recipients.forEach((student) => notifyUser(student.id, 'broadcast', title, message));
    res.json({ success: true, recipients: recipients.length });
  });

  app.get('/api/admin/reviews/pending', authenticateToken, requirePermission('reviews.manage'), (_req, res) => {
    const pending = db.prepare(`
      SELECT er.id as result_id, er.exam_id, er.user_id, er.completed_at, er.score, er.total_possible,
             e.title as exam_title, e.pass_mark, u.name as student_name, u.grade as student_grade, e.term_scope as exam_term_scope
      FROM exam_results er
      JOIN exams e ON e.id = er.exam_id
      JOIN users u ON u.id = er.user_id
      WHERE er.status = 'pending_review' OR er.requires_review = 1
      ORDER BY er.completed_at DESC
    `).all() as any[];

    const enriched = pending.map((result) => {
      const essays = db.prepare(`
        SELECT sa.id, sa.essay_answer, sa.reviewed_score, sa.reviewed_at,
               q.content as question_content, q.points
        FROM student_answers sa
        JOIN questions q ON q.id = sa.question_id
        WHERE sa.exam_id = ? AND sa.student_id = ? AND q.type = 'essay'
        ORDER BY q.id ASC
      `).all(result.exam_id, result.user_id);
      return { ...result, essays };
    });

    res.json(enriched);
  });

  app.post('/api/admin/reviews/:resultId/finalize', authenticateToken, requirePermission('reviews.manage'), (req: any, res) => {
    const resultId = Number(req.params.resultId || 0);
    const reviewScores = req.body?.reviewScores || {};
    const result = db.prepare('SELECT * FROM exam_results WHERE id = ?').get(resultId) as any;
    if (!result) return res.status(404).json({ error: 'نتيجة الامتحان غير موجودة' });

    const essayAnswers = db.prepare(`
      SELECT sa.id, q.points
      FROM student_answers sa
      JOIN questions q ON q.id = sa.question_id
      WHERE sa.exam_id = ? AND sa.student_id = ? AND q.type = 'essay'
    `).all(result.exam_id, result.user_id) as any[];

    const tx = db.transaction(() => {
      for (const answer of essayAnswers) {
        const raw = reviewScores[String(answer.id)] ?? reviewScores[answer.id];
        const bounded = Math.max(0, Math.min(Number(answer.points || 0), Number(raw || 0)));
        db.prepare(`
          UPDATE student_answers
          SET reviewed_score = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(bounded, req.user.id, answer.id);
      }

      const objectiveScore = db.prepare(`
        SELECT COALESCE(SUM(q.points), 0) as value
        FROM student_answers sa
        JOIN questions q ON q.id = sa.question_id
        JOIN question_options qo ON qo.id = sa.selected_option_id
        WHERE sa.exam_id = ? AND sa.student_id = ? AND qo.is_correct = 1
      `).get(result.exam_id, result.user_id) as any;

      const essayScore = db.prepare(`
        SELECT COALESCE(SUM(sa.reviewed_score), 0) as value
        FROM student_answers sa
        JOIN questions q ON q.id = sa.question_id
        WHERE sa.exam_id = ? AND sa.student_id = ? AND q.type = 'essay'
      `).get(result.exam_id, result.user_id) as any;

      const exam = db.prepare('SELECT pass_mark FROM exams WHERE id = ?').get(result.exam_id) as any;
      const totalScore = Number(objectiveScore?.value || 0) + Number(essayScore?.value || 0);
      const totalPossible = Number(result.total_possible || 0);
      const percentage = totalPossible ? (totalScore / totalPossible) * 100 : 0;
      const status = percentage >= Number(exam?.pass_mark || 50) ? 'pass' : 'fail';

      db.prepare(`
        UPDATE exam_results
        SET score = ?, status = ?, requires_review = 0, reviewed_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(totalScore, status, resultId);
    });
    tx();

    notifyUser(result.user_id, 'exam_reviewed', 'تمت مراجعة امتحانك', 'قام فريق المنصة بمراجعة الأسئلة المقالية وتحديث نتيجتك النهائية.');
    res.json({ success: true });
  });

  app.get('/api/platform-settings', authenticateToken, (req: any, res) => {
    if (!isStaffRole(req.user.role)) return res.status(403).json({ error: 'غير مسموح' });
    res.json(getPlatformSettings());
  });

  app.put('/api/platform-settings', authenticateToken, requirePermission('settings.manage'), (req: any, res) => {
    savePlatformSettings(req.body || {});
    res.json({ success: true, settings: getPlatformSettings() });
  });

  app.get('/api/admin/student-reviews', authenticateToken, requirePermission('settings.manage'), (_req: any, res) => {
    const rows = db.prepare(`
      SELECT sr.*, u.avatar, u.email, u.phone
      FROM student_reviews sr
      LEFT JOIN users u ON u.id = sr.user_id
      ORDER BY CASE sr.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, sr.is_pinned DESC, datetime(sr.created_at) DESC, sr.id DESC
    `).all();
    res.json(rows);
  });

  app.post('/api/admin/student-reviews/:id/status', authenticateToken, requirePermission('settings.manage'), (req: any, res) => {
    const status = clampText(req.body?.status, 20);
    if (!['pending', 'approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'حالة الرأي غير صالحة' });
    db.prepare(`
      UPDATE student_reviews
      SET status = ?, is_pinned = CASE WHEN ? = 'approved' THEN is_pinned ELSE 0 END, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(status, status, req.params.id);
    res.json({ success: true });
  });

  app.post('/api/admin/student-reviews/:id/pin', authenticateToken, requirePermission('settings.manage'), (req: any, res) => {
    const isPinned = Number(req.body?.is_pinned) ? 1 : 0;
    const review = db.prepare('SELECT id, status FROM student_reviews WHERE id = ?').get(req.params.id) as any;
    if (!review) return res.status(404).json({ error: 'الرأي غير موجود' });
    if (isPinned && review.status !== 'approved') return res.status(400).json({ error: 'يجب اعتماد الرأي أولاً قبل تثبيته' });
    db.prepare('UPDATE student_reviews SET is_pinned = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(isPinned, req.params.id);
    res.json({ success: true });
  });

  app.delete('/api/admin/student-reviews/:id', authenticateToken, requirePermission('settings.manage'), (req: any, res) => {
    db.prepare('DELETE FROM student_reviews WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.get('/api/admin/contact-messages', authenticateToken, requirePermission('messages.view'), (_req: any, res) => {
    const rows = db.prepare('SELECT * FROM contact_messages ORDER BY datetime(created_at) DESC, id DESC').all();
    res.json(rows);
  });

  app.post('/api/admin/contact-messages/:id/read', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    db.prepare("UPDATE contact_messages SET is_read = 1, status = CASE WHEN status = 'new' THEN 'read' ELSE status END WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post('/api/admin/contact-messages/:id/status', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    const status = clampText(req.body?.status, 20);
    if (!['new', 'read', 'replied', 'archived'].includes(status)) return res.status(400).json({ error: 'حالة الرسالة غير صالحة' });
    db.prepare('UPDATE contact_messages SET status = ?, is_read = CASE WHEN ? = "new" THEN is_read ELSE 1 END WHERE id = ?').run(status, status, req.params.id);
    res.json({ success: true });
  });

  app.delete('/api/admin/contact-messages/:id', authenticateToken, requirePermission('messages.view'), (req: any, res) => {
    db.prepare('DELETE FROM contact_messages WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Admin stats
  app.get('/api/admin/stats', authenticateToken, requirePermission('reports.view'), (_req, res) => {
    const studentCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get() as any)?.count || 0;
    const supervisorCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'supervisor'").get() as any)?.count || 0;
    const lessonCount = (db.prepare('SELECT COUNT(*) as count FROM lessons').get() as any)?.count || 0;
    const examCount = (db.prepare('SELECT COUNT(*) as count FROM exams').get() as any)?.count || 0;
    const subscriptionCount = (db.prepare('SELECT COUNT(*) as count FROM subscriptions').get() as any)?.count || 0;
    const pendingReviewCount = (db.prepare("SELECT COUNT(*) as count FROM exam_results WHERE status = 'pending_review'").get() as any)?.count || 0;
    const unreadNotifications = (db.prepare("SELECT COUNT(*) as count FROM notifications WHERE is_read = 0").get() as any)?.count || 0;
    res.json({ studentCount, supervisorCount, lessonCount, examCount, subscriptionCount, pendingReviewCount, unreadNotifications });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.use('*', (req, res) => {
      res.sendFile(path.resolve('dist', 'index.html'));
    });
  }

  app.use((err: any, _req: any, res: any, _next: any) => {
    console.error('Global error handler:', err);
    res.status(500).json({ error: err?.message || 'حدث خطأ غير متوقع في الخادم' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
  server.requestTimeout = SERVER_REQUEST_TIMEOUT_MS;
  server.headersTimeout = SERVER_HEADERS_TIMEOUT_MS;
  server.keepAliveTimeout = Math.min(120_000, SERVER_REQUEST_TIMEOUT_MS);
}

startServer();
