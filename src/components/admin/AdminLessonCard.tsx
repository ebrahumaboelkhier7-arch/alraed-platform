import { useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  CircleDollarSign,
  Edit2,
  FileText,
  FolderOpen,
  ImageOff,
  Layers3,
  Link as LinkIcon,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Video,
  Youtube,
  Send,
} from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { getGradeLabel } from '../../utils/grades';

const lessonTypeMap: Record<string, { label: string; tone: 'primary' | 'success' | 'warning'; icon: any }> = {
  free: { label: 'مجاني', tone: 'success', icon: Sparkles },
  paid: { label: 'مدفوع', tone: 'primary', icon: CircleDollarSign },
  code: { label: 'بكود', tone: 'warning', icon: ShieldCheck },
};

const normalizeMediaUrl = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  if (raw.startsWith('/')) return raw;
  if (raw.startsWith('uploads/')) return `/${raw}`;
  return raw;
};

const LessonBadge = ({ icon: Icon, tone = 'neutral', children }: { icon?: any; tone?: 'primary' | 'secondary' | 'accent' | 'neutral' | 'success' | 'warning' | 'danger'; children: ReactNode }) => (
  <Badge tone={tone} className="admin-lesson-card-badge max-w-full">
    {Icon ? <Icon size={13} className="shrink-0 opacity-90" /> : null}
    {children}
  </Badge>
);

const getSourceMeta = (lesson: any) => {
  const uploaded = String(lesson.uploaded_video_url || '').trim();
  const videoUrl = String(lesson.video_url || '').trim();
  const mergedSource = uploaded || videoUrl;

  if (uploaded) return { label: 'فيديو مرفوع', tone: 'primary' as const, icon: Video };
  if (/youtu\.be|youtube\.com/i.test(mergedSource)) return { label: 'YouTube', tone: 'danger' as const, icon: Youtube };
  if (/t\.me|telegram\.me|telegram\.org/i.test(mergedSource)) return { label: 'Telegram', tone: 'accent' as const, icon: Send };
  if (mergedSource) return { label: 'رابط خارجي', tone: 'neutral' as const, icon: LinkIcon };
  if (Array.isArray(lesson.attachments) && lesson.attachments.length > 0) return { label: 'ملفات فقط', tone: 'secondary' as const, icon: FileText };
  return { label: 'بدون مصدر', tone: 'neutral' as const, icon: Layers3 };
};

const getLessonStateMeta = (lesson: any) => {
  if (lesson.exam_title) return { label: 'مربوط باختبار', tone: 'secondary' as const, icon: FileText };
  if (lesson.type === 'paid') return { label: 'جاهز للبيع', tone: 'primary' as const, icon: CircleDollarSign };
  if (lesson.type === 'code') return { label: 'يتطلب كود وصول', tone: 'warning' as const, icon: ShieldCheck };
  return { label: 'جاهز للنشر', tone: 'success' as const, icon: PlayCircle };
};

const MetaItem = ({ icon: Icon, label, value }: { icon: any; label: string; value: ReactNode }) => (
  <Card variant="soft" className="admin-lesson-meta-card rounded-[1.35rem] px-3.5 py-3 hover:-translate-y-0.5">
    <div className="flex items-center gap-2 text-[11px] font-black text-[var(--text-soft)]">
      <Icon size={13} className="opacity-80" />
      <span>{label}</span>
    </div>
    <div className="mt-1.5 text-sm font-black text-[var(--text-primary)] leading-6">{value}</div>
  </Card>
);

export default function AdminLessonCard({
  lesson,
  onEdit,
  onDelete,
}: {
  lesson: any;
  onEdit: (lesson: any) => void;
  onDelete: (id: number) => void;
}) {
  const lessonType = lessonTypeMap[String(lesson.type || 'free')] || lessonTypeMap.free;
  const sourceMeta = getSourceMeta(lesson);
  const stateMeta = getLessonStateMeta(lesson);
  const termValue = String(lesson.term_scope || 'term_1');
  const termLabel = termValue === 'none' ? 'بدون ترم' : termValue === 'term_2' ? 'الترم الثاني' : 'الترم الأول';
  const attachmentCount = Array.isArray(lesson.attachments) ? lesson.attachments.length : 0;
  const [imageFailed, setImageFailed] = useState(false);
  const thumbnailUrl = useMemo(() => normalizeMediaUrl(lesson.image_url), [lesson.image_url]);
  const hasThumbnail = Boolean(thumbnailUrl) && !imageFailed;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      <Card as="article" interactive className="admin-lesson-card group relative overflow-hidden rounded-[2rem] p-4 sm:p-5 lg:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.16),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.12),transparent_26%),linear-gradient(180deg,rgba(255,255,255,0.05),transparent_38%)] opacity-90" />
        <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/40 to-transparent opacity-70" />

        <div className="relative z-10 grid h-full gap-5 xl:grid-cols-[280px_minmax(0,1fr)] xl:items-start xl:gap-6">
          <div className="relative overflow-hidden rounded-[1.7rem] border border-white/10 bg-slate-950/35 shadow-[0_18px_44px_rgba(2,6,23,.18)]">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              {hasThumbnail ? (
                <>
                  <img
                    src={thumbnailUrl}
                    alt={lesson.title}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                    onError={() => setImageFailed(true)}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/24 to-transparent" />
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.24),transparent_38%),linear-gradient(160deg,rgba(7,18,38,0.88),rgba(17,24,39,0.98))] text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-sky-100 shadow-lg shadow-sky-950/25">
                    <ImageOff size={24} />
                  </div>
                  <div className="space-y-1 px-4">
                    <div className="text-sm font-black text-white">لا توجد صورة مصغرة</div>
                    <div className="text-xs font-bold text-slate-300">سيتم عرض Placeholder تلقائيًا حتى رفع صورة للدرس</div>
                  </div>
                </div>
              )}

              <div className="absolute right-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-2">
                <LessonBadge icon={lessonType.icon} tone={lessonType.tone}>{lessonType.label}</LessonBadge>
                <LessonBadge icon={sourceMeta.icon} tone={sourceMeta.tone}>{sourceMeta.label}</LessonBadge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-white/10 bg-slate-950/55 p-3 backdrop-blur-md">
              <div className="min-w-0 rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-right">
                <div className="text-[11px] font-black text-slate-300">القسم</div>
                <div className="text-sm font-black text-white line-clamp-1">{lesson.category || 'نحو'}</div>
              </div>
              <div className="min-w-0 rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-right">
                <div className="text-[11px] font-black text-slate-300">الصف</div>
                <div className="text-sm font-black text-white line-clamp-1">{getGradeLabel(lesson.grade)}</div>
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4 justify-between">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <LessonBadge icon={stateMeta.icon} tone={stateMeta.tone}>{stateMeta.label}</LessonBadge>
                  <LessonBadge icon={BookOpen} tone="neutral">{termLabel}</LessonBadge>
                  <LessonBadge icon={FileText} tone={lesson.exam_title ? 'secondary' : 'neutral'}>{lesson.exam_title || 'بدون اختبار'}</LessonBadge>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg sm:text-[1.35rem] font-black text-[var(--text-primary)] leading-8 line-clamp-2">{lesson.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] font-bold leading-7 line-clamp-3">
                    {lesson.description || 'لا يوجد وصف لهذا الدرس حاليًا.'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 self-start">
                <Button
                  type="button"
                  variant="soft"
                  size="icon"
                  onClick={() => onEdit(lesson)}
                  className="admin-lesson-card-action text-sky-100 border-sky-400/20 bg-sky-500/10 hover:bg-sky-500/18"
                  aria-label={`تعديل ${lesson.title}`}
                  title="تعديل"
                  icon={<Edit2 size={16} />}
                />
                <Button
                  type="button"
                  variant="soft"
                  size="icon"
                  onClick={() => onDelete(lesson.id)}
                  className="admin-lesson-card-action text-rose-100 border-rose-400/20 bg-rose-500/10 hover:bg-rose-500/18"
                  aria-label={`حذف ${lesson.title}`}
                  title="حذف"
                  icon={<Trash2 size={16} />}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <LessonBadge icon={FolderOpen} tone={lesson.course_name ? 'primary' : 'neutral'}>{lesson.course_name || 'بدون كورس'}</LessonBadge>
              <LessonBadge icon={Tag} tone="neutral">{lesson.category || 'نحو'}</LessonBadge>
              <LessonBadge icon={Layers3} tone="neutral">{attachmentCount > 0 ? `${attachmentCount} ملف مرفق` : 'بدون مرفقات'}</LessonBadge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetaItem icon={FolderOpen} label="المسار" value={lesson.course_name || 'بدون كورس'} />
              <MetaItem icon={Layers3} label="المصدر" value={sourceMeta.label} />
              <MetaItem icon={FileText} label="المرفقات" value={attachmentCount > 0 ? `${attachmentCount} ملف` : 'لا توجد ملفات'} />
              <MetaItem icon={ShieldCheck} label="الحالة" value={stateMeta.label} />
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
