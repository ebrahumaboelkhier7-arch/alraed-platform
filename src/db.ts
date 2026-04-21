import Database from 'better-sqlite3';
import { hashPassword, normalizeEmail } from './security';

const db = new Database('platform.db');
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    password TEXT NOT NULL,
    grade TEXT,
    role TEXT DEFAULT 'student',
    avatar TEXT,
    cover_photo TEXT,
    bio TEXT,
    current_session_id TEXT,
    last_login DATETIME,
    banned_until DATETIME,
    status_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    parent_phone TEXT,
    parent_whatsapp_opt_in INTEGER DEFAULT 1,
    parent_report_frequency TEXT DEFAULT 'manual',
    gender TEXT DEFAULT 'male',
    first_name TEXT,
    second_name TEXT,
    third_name TEXT,
    birth_date TEXT,
    governorate TEXT,
    study_track TEXT
  );

  CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    video_url TEXT,
    uploaded_video_url TEXT,
    image_url TEXT,
    grade TEXT NOT NULL,
    term_scope TEXT DEFAULT 'term_1',
    type TEXT DEFAULT 'free',
    price REAL DEFAULT 0,
    course_id INTEGER,
    exam_id INTEGER,
    category TEXT DEFAULT 'nahw',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    grade TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS lesson_attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id INTEGER NOT NULL,
    url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS teacher_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER,
    content TEXT NOT NULL,
    image_url TEXT,
    attachment_url TEXT,
    attachment_name TEXT,
    target_grade TEXT DEFAULT 'all',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES teacher_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS post_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    parent_comment_id INTEGER,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES teacher_posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_comment_id) REFERENCES post_comments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS post_comment_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comment_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(comment_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS saved_lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    lesson_id INTEGER NOT NULL,
    saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    UNIQUE(user_id, lesson_id)
  );

  CREATE TABLE IF NOT EXISTS lesson_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    lesson_id INTEGER NOT NULL,
    progress_percent INTEGER DEFAULT 0,
    last_watched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    UNIQUE(user_id, lesson_id)
  );

  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id INTEGER,
    grade TEXT,
    term_scope TEXT DEFAULT 'term_1',
    category TEXT DEFAULT 'نحو',
    title TEXT NOT NULL,
    time_limit INTEGER,
    pass_mark INTEGER DEFAULT 50,
    start_date DATETIME,
    end_date DATETIME,
    created_by INTEGER,
    exam_type TEXT DEFAULT 'lesson',
    related_lesson_ids TEXT,
    attempts_allowed INTEGER DEFAULT 1,
    attempts_mode TEXT DEFAULT 'limited',
    show_certificates INTEGER DEFAULT 0,
    show_ranking INTEGER DEFAULT 0,
    certificate_subject TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    content TEXT NOT NULL,
    points INTEGER DEFAULT 1,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS question_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    option_text TEXT NOT NULL,
    is_correct INTEGER DEFAULT 0,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS student_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    question_id INTEGER NOT NULL,
    selected_option_id INTEGER,
    essay_answer TEXT,
    reviewed_score REAL,
    reviewed_by INTEGER,
    reviewed_at DATETIME,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    FOREIGN KEY (selected_option_id) REFERENCES question_options(id) ON DELETE SET NULL,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    score REAL,
    total_possible REAL,
    status TEXT,
    answers TEXT,
    requires_review INTEGER DEFAULT 0,
    reviewed_at DATETIME,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    started_at DATETIME,
    duration_seconds INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    UNIQUE(user_id, exam_id)
  );


  CREATE TABLE IF NOT EXISTS exam_attempt_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    attempt_number INTEGER NOT NULL,
    score REAL,
    total_possible REAL,
    status TEXT,
    answers TEXT,
    requires_review INTEGER DEFAULT 0,
    reviewed_at DATETIME,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    started_at DATETIME,
    duration_seconds INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS access_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    lesson_id INTEGER,
    course_id INTEGER,
    expiry_date DATETIME,
    usage_limit INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0,
    code_type TEXT DEFAULT 'lesson',
    grade TEXT,
    term_scope TEXT,
    duration_days INTEGER,
    courses_limit INTEGER,
    lessons_limit INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS code_redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    lesson_id INTEGER,
    redeemed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (code_id) REFERENCES access_codes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    UNIQUE(code_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    lesson_id INTEGER,
    activated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    access_type TEXT DEFAULT 'manual',
    source_code_id INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    FOREIGN KEY (source_code_id) REFERENCES access_codes(id) ON DELETE SET NULL,
    UNIQUE(user_id, lesson_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    target_type TEXT,
    target_id INTEGER,
    target_route TEXT,
    metadata TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS leaderboard_highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    grade TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS exam_attempt_trackers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    attempts_used INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, exam_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    sender_id INTEGER,
    sender_role TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'new',
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS student_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    student_name TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 5,
    content TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    is_pinned INTEGER DEFAULT 0,
    source TEXT DEFAULT 'homepage',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS chat_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL UNIQUE,
    deleted_by_student INTEGER DEFAULT 0,
    deleted_by_staff INTEGER DEFAULT 0,
    student_last_cleared_at DATETIME,
    staff_last_cleared_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL,
    sender_id INTEGER,
    sender_role TEXT NOT NULL,
    message_type TEXT DEFAULT 'text',
    body TEXT,
    attachment_url TEXT,
    attachment_name TEXT,
    attachment_mime TEXT,
    is_deleted_for_student INTEGER DEFAULT 0,
    is_deleted_for_staff INTEGER DEFAULT 0,
    delivered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    read_by_student_at DATETIME,
    read_by_staff_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS chat_blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL UNIQUE,
    blocked_by INTEGER,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS user_login_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_id TEXT,
    login_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    source TEXT DEFAULT 'platform',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_id TEXT,
    activity_type TEXT DEFAULT 'general',
    active_route TEXT,
    lesson_id INTEGER,
    exam_id INTEGER,
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_heartbeat_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    ended_at DATETIME,
    duration_seconds INTEGER DEFAULT 0,
    heartbeat_count INTEGER DEFAULT 0,
    metadata TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE SET NULL,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS staff_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    is_system INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS staff_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    label TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS staff_role_permissions (
    role_id INTEGER NOT NULL,
    permission_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES staff_roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES staff_permissions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS staff_user_roles (
    user_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    assigned_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES staff_roles(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id INTEGER NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    entity_title TEXT,
    section TEXT,
    target_user_id INTEGER,
    target_role TEXT,
    metadata TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS admin_report_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_user_id INTEGER NOT NULL UNIQUE,
    frequency TEXT NOT NULL DEFAULT 'daily',
    delivery_channel TEXT NOT NULL DEFAULT 'internal',
    hour_of_day INTEGER DEFAULT 9,
    day_of_week INTEGER DEFAULT 1,
    is_enabled INTEGER DEFAULT 1,
    include_inactive_only INTEGER DEFAULT 0,
    last_sent_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function addColumnIfMissing(tableName: string, columnName: string, sql: string) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  const columnNames = columns.map((c) => c.name);
  if (!columnNames.includes(columnName)) {
    db.exec(sql);
  }
}

addColumnIfMissing('users', 'bio', 'ALTER TABLE users ADD COLUMN bio TEXT');
addColumnIfMissing('users', 'cover_photo', 'ALTER TABLE users ADD COLUMN cover_photo TEXT');
addColumnIfMissing('users', 'avatar_position_y', 'ALTER TABLE users ADD COLUMN avatar_position_y REAL DEFAULT 50');
addColumnIfMissing('users', 'cover_position_y', 'ALTER TABLE users ADD COLUMN cover_position_y REAL DEFAULT 50');
addColumnIfMissing('users', 'current_session_id', 'ALTER TABLE users ADD COLUMN current_session_id TEXT');
addColumnIfMissing('users', 'last_login', 'ALTER TABLE users ADD COLUMN last_login DATETIME');
addColumnIfMissing('users', 'banned_until', 'ALTER TABLE users ADD COLUMN banned_until DATETIME');
addColumnIfMissing('users', 'status_message', 'ALTER TABLE users ADD COLUMN status_message TEXT');
addColumnIfMissing('users', 'parent_phone', 'ALTER TABLE users ADD COLUMN parent_phone TEXT');
addColumnIfMissing('users', 'parent_whatsapp_opt_in', 'ALTER TABLE users ADD COLUMN parent_whatsapp_opt_in INTEGER DEFAULT 1');
addColumnIfMissing('users', 'parent_report_frequency', 'ALTER TABLE users ADD COLUMN parent_report_frequency TEXT DEFAULT "manual"');
addColumnIfMissing('users', 'gender', 'ALTER TABLE users ADD COLUMN gender TEXT DEFAULT "male"');
addColumnIfMissing('users', 'last_seen_at', 'ALTER TABLE users ADD COLUMN last_seen_at DATETIME');
addColumnIfMissing('users', 'study_track', 'ALTER TABLE users ADD COLUMN study_track TEXT');
addColumnIfMissing('users', 'governorate', 'ALTER TABLE users ADD COLUMN governorate TEXT');
addColumnIfMissing('users', 'birth_date', 'ALTER TABLE users ADD COLUMN birth_date TEXT');
addColumnIfMissing('users', 'third_name', 'ALTER TABLE users ADD COLUMN third_name TEXT');
addColumnIfMissing('users', 'second_name', 'ALTER TABLE users ADD COLUMN second_name TEXT');
addColumnIfMissing('users', 'first_name', 'ALTER TABLE users ADD COLUMN first_name TEXT');

addColumnIfMissing('lessons', 'course_id', 'ALTER TABLE lessons ADD COLUMN course_id INTEGER');
addColumnIfMissing('lessons', 'exam_id', 'ALTER TABLE lessons ADD COLUMN exam_id INTEGER');
addColumnIfMissing('lessons', 'uploaded_video_url', 'ALTER TABLE lessons ADD COLUMN uploaded_video_url TEXT');
addColumnIfMissing('lessons', 'term_scope', 'ALTER TABLE lessons ADD COLUMN term_scope TEXT DEFAULT "term_1"');

addColumnIfMissing('exams', 'pass_mark', 'ALTER TABLE exams ADD COLUMN pass_mark INTEGER DEFAULT 50');
addColumnIfMissing('exams', 'start_date', 'ALTER TABLE exams ADD COLUMN start_date DATETIME');
addColumnIfMissing('exams', 'end_date', 'ALTER TABLE exams ADD COLUMN end_date DATETIME');
addColumnIfMissing('exams', 'created_by', 'ALTER TABLE exams ADD COLUMN created_by INTEGER');
addColumnIfMissing('exams', 'grade', 'ALTER TABLE exams ADD COLUMN grade TEXT');
addColumnIfMissing('exams', 'term_scope', 'ALTER TABLE exams ADD COLUMN term_scope TEXT DEFAULT "term_1"');
addColumnIfMissing('exams', 'category', 'ALTER TABLE exams ADD COLUMN category TEXT DEFAULT "نحو"');

addColumnIfMissing('exams', 'status', 'ALTER TABLE exams ADD COLUMN status TEXT DEFAULT "published"');
addColumnIfMissing('exams', 'published_at', 'ALTER TABLE exams ADD COLUMN published_at DATETIME');
addColumnIfMissing('exams', 'exam_type', 'ALTER TABLE exams ADD COLUMN exam_type TEXT DEFAULT "lesson"');
addColumnIfMissing('exams', 'related_lesson_ids', 'ALTER TABLE exams ADD COLUMN related_lesson_ids TEXT');
addColumnIfMissing('exams', 'attempts_allowed', 'ALTER TABLE exams ADD COLUMN attempts_allowed INTEGER DEFAULT 1');
addColumnIfMissing('exams', 'attempts_mode', 'ALTER TABLE exams ADD COLUMN attempts_mode TEXT DEFAULT "limited"');
addColumnIfMissing('exams', 'show_certificates', 'ALTER TABLE exams ADD COLUMN show_certificates INTEGER DEFAULT 0');
addColumnIfMissing('exams', 'show_ranking', 'ALTER TABLE exams ADD COLUMN show_ranking INTEGER DEFAULT 0');
addColumnIfMissing('exams', 'certificate_subject', 'ALTER TABLE exams ADD COLUMN certificate_subject TEXT');


addColumnIfMissing('exam_results', 'total_possible', 'ALTER TABLE exam_results ADD COLUMN total_possible REAL');
addColumnIfMissing('exam_results', 'status', 'ALTER TABLE exam_results ADD COLUMN status TEXT');
addColumnIfMissing('exam_results', 'requires_review', 'ALTER TABLE exam_results ADD COLUMN requires_review INTEGER DEFAULT 0');
addColumnIfMissing('exam_results', 'reviewed_at', 'ALTER TABLE exam_results ADD COLUMN reviewed_at DATETIME');
addColumnIfMissing('exam_results', 'started_at', 'ALTER TABLE exam_results ADD COLUMN started_at DATETIME');
addColumnIfMissing('exam_results', 'duration_seconds', 'ALTER TABLE exam_results ADD COLUMN duration_seconds INTEGER DEFAULT 0');

addColumnIfMissing('student_answers', 'reviewed_score', 'ALTER TABLE student_answers ADD COLUMN reviewed_score REAL');
addColumnIfMissing('student_answers', 'reviewed_by', 'ALTER TABLE student_answers ADD COLUMN reviewed_by INTEGER');
addColumnIfMissing('student_answers', 'reviewed_at', 'ALTER TABLE student_answers ADD COLUMN reviewed_at DATETIME');

addColumnIfMissing('subscriptions', 'expires_at', 'ALTER TABLE subscriptions ADD COLUMN expires_at DATETIME');
addColumnIfMissing('subscriptions', 'access_type', 'ALTER TABLE subscriptions ADD COLUMN access_type TEXT DEFAULT "manual"');
addColumnIfMissing('subscriptions', 'source_code_id', 'ALTER TABLE subscriptions ADD COLUMN source_code_id INTEGER');

addColumnIfMissing('lessons', 'image_url', 'ALTER TABLE lessons ADD COLUMN image_url TEXT');
addColumnIfMissing('lessons', 'category', 'ALTER TABLE lessons ADD COLUMN category TEXT DEFAULT "nahw"');

addColumnIfMissing('notifications', 'target_type', 'ALTER TABLE notifications ADD COLUMN target_type TEXT');
addColumnIfMissing('notifications', 'target_id', 'ALTER TABLE notifications ADD COLUMN target_id INTEGER');
addColumnIfMissing('notifications', 'target_route', 'ALTER TABLE notifications ADD COLUMN target_route TEXT');
addColumnIfMissing('notifications', 'metadata', 'ALTER TABLE notifications ADD COLUMN metadata TEXT');

addColumnIfMissing('access_codes', 'code_type', 'ALTER TABLE access_codes ADD COLUMN code_type TEXT DEFAULT "lesson"');
addColumnIfMissing('access_codes', 'grade', 'ALTER TABLE access_codes ADD COLUMN grade TEXT');
addColumnIfMissing('access_codes', 'term_scope', 'ALTER TABLE access_codes ADD COLUMN term_scope TEXT');
addColumnIfMissing('access_codes', 'duration_days', 'ALTER TABLE access_codes ADD COLUMN duration_days INTEGER');
addColumnIfMissing('access_codes', 'courses_limit', 'ALTER TABLE access_codes ADD COLUMN courses_limit INTEGER');
addColumnIfMissing('access_codes', 'lessons_limit', 'ALTER TABLE access_codes ADD COLUMN lessons_limit INTEGER');
addColumnIfMissing('post_comments', 'parent_comment_id', 'ALTER TABLE post_comments ADD COLUMN parent_comment_id INTEGER');
addColumnIfMissing('student_reviews', 'user_id', 'ALTER TABLE student_reviews ADD COLUMN user_id INTEGER');
addColumnIfMissing('student_reviews', 'student_name', 'ALTER TABLE student_reviews ADD COLUMN student_name TEXT DEFAULT "طالب"');
addColumnIfMissing('student_reviews', 'rating', 'ALTER TABLE student_reviews ADD COLUMN rating INTEGER DEFAULT 5');
addColumnIfMissing('student_reviews', 'content', 'ALTER TABLE student_reviews ADD COLUMN content TEXT DEFAULT ""');
addColumnIfMissing('student_reviews', 'status', 'ALTER TABLE student_reviews ADD COLUMN status TEXT DEFAULT "pending"');
addColumnIfMissing('student_reviews', 'is_pinned', 'ALTER TABLE student_reviews ADD COLUMN is_pinned INTEGER DEFAULT 0');
addColumnIfMissing('student_reviews', 'source', 'ALTER TABLE student_reviews ADD COLUMN source TEXT DEFAULT "homepage"');
addColumnIfMissing('student_reviews', 'updated_at', 'ALTER TABLE student_reviews ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP');

// Helpful indexes for the most used queries.
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_users_role_grade ON users(role, grade);
  CREATE INDEX IF NOT EXISTS idx_lessons_grade_created_at ON lessons(grade, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_exams_grade_created_at ON exams(grade, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_subscriptions_user_lesson ON subscriptions(user_id, lesson_id);
  CREATE INDEX IF NOT EXISTS idx_exam_results_user_exam ON exam_results(user_id, exam_id);
  CREATE INDEX IF NOT EXISTS idx_exam_results_exam_score ON exam_results(exam_id, score DESC, duration_seconds ASC);
  CREATE INDEX IF NOT EXISTS idx_exam_attempt_trackers_user_exam ON exam_attempt_trackers(user_id, exam_id);
  CREATE INDEX IF NOT EXISTS idx_exam_attempt_history_user_exam ON exam_attempt_history(user_id, exam_id, completed_at DESC);
  CREATE INDEX IF NOT EXISTS idx_support_messages_student_created ON support_messages(student_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_student_reviews_status_pinned_created ON student_reviews(status, is_pinned, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_chat_conversations_student ON chat_conversations(student_id);
  CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation_created ON chat_messages(conversation_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_chat_blocks_student ON chat_blocks(student_id);
  CREATE INDEX IF NOT EXISTS idx_comments_lesson_created_at ON comments(lesson_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_lesson_attachments_lesson_id ON lesson_attachments(lesson_id);
  CREATE INDEX IF NOT EXISTS idx_user_login_history_user_login_at ON user_login_history(user_id, login_at DESC);
  CREATE INDEX IF NOT EXISTS idx_activity_sessions_user_started_at ON activity_sessions(user_id, started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_activity_sessions_route ON activity_sessions(user_id, active_route, started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_staff_user_roles_user ON staff_user_roles(user_id);
  CREATE INDEX IF NOT EXISTS idx_staff_role_permissions_role ON staff_role_permissions(role_id);
  CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_actor_created ON admin_activity_logs(actor_user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_section_created ON admin_activity_logs(section, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_target_user_created ON admin_activity_logs(target_user_id, created_at DESC);
`);

db.prepare("UPDATE exams SET status = 'published' WHERE status IS NULL OR status = ''").run();
db.prepare("UPDATE exams SET published_at = created_at WHERE published_at IS NULL AND status = 'published'").run();
db.prepare("UPDATE lessons SET term_scope = 'term_1' WHERE term_scope IS NULL OR TRIM(term_scope) = ''").run();
db.prepare("UPDATE lessons SET category = 'نحو' WHERE category IS NULL OR TRIM(category) = ''").run();
db.prepare("UPDATE exams SET term_scope = 'term_1' WHERE term_scope IS NULL OR TRIM(term_scope) = ''").run();
db.prepare("UPDATE exams SET category = 'نحو' WHERE category IS NULL OR TRIM(category) = ''").run();
db.prepare("UPDATE exams SET attempts_mode = 'limited' WHERE attempts_mode IS NULL OR TRIM(attempts_mode) = ''").run();
db.prepare("UPDATE exams SET show_certificates = 0 WHERE show_certificates IS NULL").run();
db.prepare("UPDATE exams SET show_ranking = 0 WHERE show_ranking IS NULL").run();

const DEFAULT_PLATFORM_SETTINGS: Record<string, string> = {
  platform_name: 'الدكتور في اللغة العربية',
  platform_tagline: 'تعلم حديث بخلفية متحركة وتجربة مريحة للعين',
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
  student_welcome_title: 'مرحباً بك، {name}',
  student_welcome_message: 'رحلتك أصبحت أوضح: ابدأ من آخر درس وصلت له، تابع الكورسات النشطة، ثم انتقل مباشرة إلى الاختبارات والنتائج.',
  home_page_content: '',
  theme_preset: 'royal-sapphire',
  theme_default_mode: 'dark'
};

function seedPlatformSettings() {
  const insert = db.prepare(`
    INSERT INTO platform_settings (key, value, updated_at)
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(key) DO NOTHING
  `);
  Object.entries(DEFAULT_PLATFORM_SETTINGS).forEach(([key, value]) => {
    insert.run(key, value);
  });
}

seedPlatformSettings();

// Backfill exam grade from linked lesson when missing.
db.prepare(`
  UPDATE exams
  SET grade = (SELECT grade FROM lessons WHERE lessons.id = exams.lesson_id)
  WHERE lesson_id IS NOT NULL AND (grade IS NULL OR grade = '')
`).run();

const DEFAULT_ADMIN = {
  name: 'إسماعيل أحمد',
  email: 'ismail@arabicdoctor.com',
  password: '123456',
  role: 'admin' as const,
};

function seedDefaultAdmin() {
  const adminEmail = normalizeEmail(DEFAULT_ADMIN.email);
  const existingAdmin = db.prepare('SELECT id, password, role FROM users WHERE email = ? LIMIT 1').get(adminEmail) as
    | { id: number; password: string; role: string }
    | undefined;

  if (!existingAdmin) {
    db.prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)').run(
      DEFAULT_ADMIN.name,
      adminEmail,
      hashPassword(DEFAULT_ADMIN.password),
      DEFAULT_ADMIN.role,
    );
    console.log(`Default admin created: ${adminEmail}`);
    return;
  }

  db.prepare('UPDATE users SET name = ?, role = ? WHERE id = ?').run(
    DEFAULT_ADMIN.name,
    DEFAULT_ADMIN.role,
    existingAdmin.id,
  );

  if (!existingAdmin.password || existingAdmin.password === DEFAULT_ADMIN.password) {
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(
      hashPassword(DEFAULT_ADMIN.password),
      existingAdmin.id,
    );
  }
}

seedDefaultAdmin();

const DEFAULT_STAFF_PERMISSIONS = [
  ['lessons.view', 'lessons', 'عرض الدروس', 'عرض بيانات الدروس داخل لوحة التحكم'],
  ['lessons.create', 'lessons', 'إضافة الدروس', 'إنشاء درس جديد'],
  ['lessons.update', 'lessons', 'تعديل الدروس', 'تعديل بيانات الدروس'],
  ['lessons.delete', 'lessons', 'حذف الدروس', 'حذف الدروس نهائياً'],
  ['lessons.publish', 'lessons', 'نشر الدروس', 'تغيير حالة أو ظهور الدروس'],
  ['exams.view', 'exams', 'عرض الامتحانات', 'الوصول إلى الامتحانات والتقارير'],
  ['exams.create', 'exams', 'إضافة الامتحانات', 'إنشاء امتحان جديد'],
  ['exams.update', 'exams', 'تعديل الامتحانات', 'تعديل الامتحانات والأسئلة'],
  ['exams.delete', 'exams', 'حذف الامتحانات', 'حذف الامتحانات أو الأسئلة'],
  ['exams.publish', 'exams', 'نشر الامتحانات', 'نشر الامتحان أو إخفاؤه'],
  ['students.view', 'students', 'عرض الطلاب', 'الوصول إلى بيانات الطلاب'],
  ['students.update', 'students', 'تعديل الطلاب', 'تعديل بيانات الطلاب أو اشتراكاتهم'],
  ['students.delete', 'students', 'حذف الطلاب', 'حذف حسابات الطلاب'],
  ['students.ban', 'students', 'حظر الطلاب', 'حظر أو فك حظر الطلاب'],
  ['codes.view', 'codes', 'عرض الأكواد', 'الوصول إلى الأكواد وتقارير التفعيل'],
  ['codes.create', 'codes', 'إضافة الأكواد', 'إنشاء أكواد جديدة'],
  ['codes.delete', 'codes', 'حذف الأكواد', 'حذف الأكواد'],
  ['finance.view', 'finance', 'مراجعة المالي', 'الوصول إلى التقارير المالية أو الأكواد المدفوعة'],
  ['notifications.send', 'notifications', 'إرسال إشعارات', 'إرسال إشعارات ورسائل جماعية'],
  ['reports.view', 'reports', 'عرض التقارير', 'الوصول إلى تقارير الامتحانات ولوحة التحكم'],
  ['comments.moderate', 'comments', 'إدارة التعليقات', 'حذف أو متابعة التعليقات'],
  ['supervisors.manage', 'staff', 'إدارة المشرفين', 'إنشاء المشرفين وربطهم بالأدوار'],
  ['audit.view', 'audit', 'تقارير المشرفين', 'عرض سجلات المشرفين والتقارير'],
  ['settings.manage', 'settings', 'إعدادات المنصة', 'تعديل إعدادات المنصة والصفحة الرئيسية'],
  ['messages.view', 'messages', 'عرض الرسائل', 'الوصول إلى مركز الرسائل'],
  ['reviews.manage', 'reviews', 'مراجعة المقالي', 'اعتماد ومراجعة الأسئلة المقالية'],
  ['export.data', 'export', 'تصدير البيانات', 'تصدير البيانات أو التقارير']
] as const;

const DEFAULT_STAFF_ROLES = [
  {
    code: 'content_manager',
    name: 'مدير المحتوى',
    description: 'إدارة الدروس والامتحانات والنشر مع الاطلاع على التقارير',
    is_system: 1,
    permissions: ['lessons.view', 'lessons.create', 'lessons.update', 'lessons.publish', 'exams.view', 'exams.create', 'exams.update', 'exams.publish', 'reports.view', 'messages.view']
  },
  {
    code: 'student_support',
    name: 'مشرف الطلاب والدعم',
    description: 'متابعة الطلاب، الرسائل، الإشعارات والتعليقات',
    is_system: 1,
    permissions: ['students.view', 'students.update', 'students.ban', 'notifications.send', 'comments.moderate', 'messages.view', 'reports.view']
  },
  {
    code: 'assessment_manager',
    name: 'مشرف الامتحانات',
    description: 'إدارة الامتحانات ومراجعة النتائج والأسئلة المقالية',
    is_system: 1,
    permissions: ['exams.view', 'exams.create', 'exams.update', 'exams.publish', 'reports.view', 'reviews.manage', 'messages.view']
  }
] as const;

function seedStaffAuthorizationModel() {
  const insertPermission = db.prepare(`
    INSERT INTO staff_permissions (key, category, label, description)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET category = excluded.category, label = excluded.label, description = excluded.description
  `);
  for (const permission of DEFAULT_STAFF_PERMISSIONS) insertPermission.run(...permission);

  const insertRole = db.prepare(`
    INSERT INTO staff_roles (name, code, description, is_system, is_active, updated_at)
    VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
    ON CONFLICT(code) DO UPDATE SET name = excluded.name, description = excluded.description, is_system = excluded.is_system, is_active = 1, updated_at = CURRENT_TIMESTAMP
  `);
  for (const role of DEFAULT_STAFF_ROLES) {
    insertRole.run(role.name, role.code, role.description, role.is_system);
    const roleRow = db.prepare('SELECT id FROM staff_roles WHERE code = ?').get(role.code) as { id: number } | undefined;
    if (!roleRow) continue;
    db.prepare('DELETE FROM staff_role_permissions WHERE role_id = ?').run(roleRow.id);
    const addRolePermission = db.prepare(`
      INSERT OR IGNORE INTO staff_role_permissions (role_id, permission_id)
      SELECT ?, id FROM staff_permissions WHERE key = ?
    `);
    for (const key of role.permissions) addRolePermission.run(roleRow.id, key);
  }

  const defaultSupervisorRole = db.prepare('SELECT id FROM staff_roles WHERE code = ?').get('student_support') as { id: number } | undefined;
  if (defaultSupervisorRole) {
    db.prepare(`
      INSERT OR IGNORE INTO staff_user_roles (user_id, role_id)
      SELECT id, ? FROM users WHERE role = 'supervisor'
    `).run(defaultSupervisorRole.id);
  }

  db.prepare(`
    INSERT OR IGNORE INTO admin_report_schedules (admin_user_id, frequency, delivery_channel, hour_of_day, day_of_week, is_enabled)
    SELECT id, 'daily', 'internal', 9, 1, 1 FROM users WHERE role = 'admin'
  `).run();
}

seedStaffAuthorizationModel();

addColumnIfMissing('courses', 'image_url', 'ALTER TABLE courses ADD COLUMN image_url TEXT');

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_post_comments_post_parent_created ON post_comments(post_id, parent_comment_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_post_comment_likes_comment ON post_comment_likes(comment_id);
`);

export default db;
