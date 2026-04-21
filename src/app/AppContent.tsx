import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { BookOpen, Video, FileText, User, LogOut, LayoutDashboard, Settings, Key, Trophy, Menu, X, Bell, Play, Search, Slash, Camera, MessageSquare, CheckCircle, Trash2, Clock, Check, Edit2, Users, AlertCircle, Download, Heart, MessageCircle, ChevronDown, Lock, ChevronLeft, ChevronRight, Phone, Mail, Globe, Facebook, Instagram, Youtube, Sparkles, Plus, ShieldCheck, Eye, EyeOff, SunMedium, MoonStar, Star, Megaphone, ShieldAlert } from 'lucide-react';
import Plyr from 'plyr';
import 'plyr/dist/plyr.css';
import { useAuth } from '../hooks/useAuth';
import { useLiveUpdates } from '../hooks/useLiveUpdates';
import MessageCenter from '../MessageCenter';
import { getGradeLabel, gradeOptions, gradeOrder } from '../utils/grades';
import { combineDateAndTime, formatDateTime, getDateInputValue, getTimeInputValue, parseTimeFromDisplay } from '../utils/date';
import AlraedLandingPage from '../modules/homepage/AlraedLandingPage';
import { landingPageDefaults } from '../modules/homepage/default-data';
import LandingPageAdminEditor from '../LandingPageAdminEditor';
import LandingPageContainer from './pages/LandingPageContainer';
import PublicContentPreviewPage from './pages/PublicContentPreviewPage';
import TopStudentsPage, { TopStudentsShowcase } from './pages/TopStudentsPage';
import VideoPlayer from './pages/VideoPlayer';
import AdminLessonCard from '../components/admin/AdminLessonCard';
import { exportCodesPdf } from '../utils/codePdf';
import { hasPermission, type StaffPermission } from '../permissions';
import { useTheme } from '../theme';
import { themePresets } from '../theme-presets';
import { Button, Card, Input } from '../components/ui';
import { getTabFromPath, buildPublicPreviewPath, getAuthModeFromPath, PUBLIC_PREVIEW_PATH_PATTERN } from './routes';
import {
  PlatformIdentityMark,
  PlatformSocialLinks,
  usePlatformBranding,
  useActiveTermMode,
  usePlatformTheme,
  usePublicPlatformData,
  usePublicHomepageFeed,
  usePublicTopStudents,
  canAccessTab,
  getAvailableTermOptions,
  isItemVisibleForActiveTerm,
  getTermLabel,
  normalizeMediaUrl,
  normalizePlatformImageUrl,
  normalizeTermScope,
  readCachedPlatformSettings,
  cachePlatformSettings,
  broadcastPlatformSettings,
  PLATFORM_CONTACT_LINK_OPTIONS,
  sanitizeHexColor,
  getPlatformLinks,
  defaultPlatformSettings
} from './app-utils';

// --- Components ---

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع أثناء تحميل الصفحة' };
  }

  componentDidCatch(error: any, info: any) {
    console.error('App render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
          <div className="theme-auth-background absolute inset-0"></div>
          <div className="relative z-10 w-full max-w-xl rounded-[2rem] border border-rose-400/20 bg-slate-950/70 p-8 text-center shadow-2xl backdrop-blur-2xl">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-rose-400/20 bg-rose-500/10 text-rose-200">
              <AlertCircle size={30} />
            </div>
            <h2 className="text-2xl font-black text-white mb-3">تعذر تحميل الصفحة</h2>
            <p className="text-slate-300 font-bold leading-7 mb-6">{this.state.message || 'حدث خطأ غير متوقع داخل الواجهة.'}</p>
            <button onClick={() => window.location.reload()} className="px-6 py-3 rounded-2xl bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white font-black shadow-lg shadow-blue-500/20 hover:brightness-110 transition-all">إعادة تحميل الصفحة</button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}


const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText = "حذف", cancelText = "إلغاء", type = "danger" }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }} 
        animate={{ scale: 1, opacity: 1 }} 
        className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden"
      >
        <div className="p-8 text-center space-y-4">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${type === 'danger' ? 'bg-red-100 text-red-500' : 'bg-primary/10 text-primary'}`}>
            {type === 'danger' ? <Trash2 size={32} /> : <AlertCircle size={32} />}
          </div>
          <h3 className="text-xl font-black text-slate-900">{title}</h3>
          <p className="text-slate-500 font-bold leading-relaxed">{message}</p>
        </div>
        <div className="flex border-t border-slate-100">
          <button 
            onClick={onClose}
            className="flex-1 p-4 font-black text-slate-400 hover:bg-slate-50 transition-colors border-l border-slate-100"
          >
            {cancelText}
          </button>
          <button 
            onClick={async () => { await onConfirm(); onClose(); }}
            className={`flex-1 p-4 font-black transition-colors ${type === 'danger' ? 'text-red-500 hover:bg-red-50' : 'text-primary hover:bg-primary/5'}`}
          >
            {confirmText}
          </button>
        </div>
      </motion.div>
    </div>
  );
};


const UnauthorizedPanel = ({ title = 'غير مصرح' }: { title?: string }) => (
  <div className="rounded-[2rem] border border-amber-400/20 bg-amber-500/10 p-8 text-center shadow-xl backdrop-blur-xl">
    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-amber-200">
      <ShieldCheck size={28} />
    </div>
    <h3 className="text-2xl font-black text-white">{title}</h3>
    <p className="mt-3 text-sm font-bold leading-7 text-slate-200">ليس لديك صلاحية للوصول إلى هذا القسم. اطلب من الأدمن تعديل الدور أو الصلاحيات الخاصة بك.</p>
  </div>
);

const ImageUpload = ({ onUpload, label, currentImage, type = 'avatar' }: { onUpload: (url: string) => void, label: string, currentImage?: string, type?: 'avatar' | 'cover' }) => {
  const { fileUpload } = useAuth();
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setUploadError(null);
    
    if (!file.type.startsWith('image/')) {
      setUploadError('يرجى اختيار ملف صورة فقط');
      return;
    }


    // Show preview immediately
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);

    // Upload to server
    setUploading(true);
    try {
      const res = await fileUpload(file);
      if (!res) {
        setUploadError('فشل الاتصال بالخادم');
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          // Store the uploaded URL (without the normalizing - backend returns /uploads/...)
          setUploadedUrl(data.url);
          // Call the callback to update parent state
          onUpload(data.url);
          setUploadError(null);
        } else {
          setUploadError('لم يتم استلام رابط الصورة من الخادم');
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        setUploadError(errorData.error || 'فشل رفع الصورة، حاول مجدداً');
      }
    } catch (err) {
      console.error('Upload failed', err);
      setUploadError('حدث خطأ أثناء رفع الصورة، حاول مجدداً');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = ''; // Reset input
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-black text-slate-100 mr-2">{label}</label>
      <div 
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative cursor-pointer group overflow-hidden border-2 border-dashed transition-all flex items-center justify-center bg-slate-50 ${isDragging ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-primary'} ${type === 'avatar' ? 'w-32 h-32 rounded-[2rem]' : 'w-full h-40 rounded-3xl'}`}
      >
        {(preview || currentImage) ? (
          <img src={preview || currentImage} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex flex-col items-center text-slate-400">
            <Camera size={24} />
            <span className="text-[10px] font-bold mt-1">اضغط أو اسحب للرفع</span>
          </div>
        )}
        
        {uploading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
          <Camera size={20} />
        </div>
      </div>
      
      {uploadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-2 text-xs text-red-700 font-bold">
          ❌ {uploadError}
        </div>
      )}
      
      {uploading && (
        <div className="text-center text-xs text-slate-500 font-bold">
          جاري رفع الصورة...
        </div>
      )}
      
      {uploadedUrl && !uploading && !uploadError && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-xs text-green-700 font-bold text-center">
          ✅ تم رفع الصورة بنجاح
        </div>
      )}
      
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept="image/*" 
      />
    </div>
  );
};



const PositionSlider = ({ label, value = 50, onChange }: { label: string; value?: number; onChange: (value: number) => void }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between gap-3">
      <label className="block text-sm font-black text-slate-700">{label}</label>
      <span className="text-xs font-black text-slate-500">{Math.round(value)}%</span>
    </div>
    <input type="range" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--color-primary)]" />
    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
      <span>أعلى</span>
      <span>منتصف</span>
      <span>أسفل</span>
    </div>
  </div>
);

const UploadActionButton = ({ label, sublabel, onClick, busy = false, icon: Icon = Camera, variant = 'image' }: any) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full rounded-[1.5rem] border px-4 py-4 text-right transition-all duration-300 hover:-translate-y-0.5 ${variant === 'file' ? 'border-slate-200 bg-white hover:border-primary/30 hover:bg-primary/5' : 'border-primary/15 bg-gradient-to-l from-primary/10 via-white to-sky-50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10'}`}
  >
    <div className="flex items-center gap-3">
      <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-primary flex items-center justify-center shrink-0">
        <Icon size={18} />
      </div>
      <div className="min-w-0">
        <div className="font-black text-slate-900">{busy ? 'جارٍ الرفع...' : label}</div>
        <div className="text-xs text-slate-500 font-bold mt-1">{sublabel}</div>
      </div>
    </div>
  </button>
);

const formatArabicDateTimeRange = (start?: string | null, end?: string | null) => {
  if (!start && !end) return 'غير محدد';
  const dateFormatter = new Intl.DateTimeFormat('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeFormatter = new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit' });
  const startDate = start ? new Date(start) : null;
  const endDate = end ? new Date(end) : null;
  const startDateText = startDate && !Number.isNaN(startDate.getTime()) ? dateFormatter.format(startDate) : '';
  const endDateText = endDate && !Number.isNaN(endDate.getTime()) ? dateFormatter.format(endDate) : '';
  const startTimeText = startDate && !Number.isNaN(startDate.getTime()) ? timeFormatter.format(startDate) : '';
  const endTimeText = endDate && !Number.isNaN(endDate.getTime()) ? timeFormatter.format(endDate) : '';
  if (startDateText && endDateText && startDateText === endDateText) return `${startDateText} • ${startTimeText} - ${endTimeText}`;
  if (startDateText && endDateText) return `${startDateText} ${startTimeText} → ${endDateText} ${endTimeText}`;
  return `${startDateText || endDateText} ${startTimeText || endTimeText}`.trim();
};


const formatArabicDateVerbose = (value?: string | null) => {
  if (!value) return 'غير محدد';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'غير محدد';
  return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

const formatArabicTimeVerbose = (value?: string | null) => {
  if (!value) return 'غير محدد';
  const normalized = value.includes('T') ? value : `2000-01-01T${value}`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return 'غير محدد';
  return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(date);
};

const ModernDateField = ({ label, value, onChange, min, helper }: any) => (
  <div className="space-y-3">
    <label className="text-sm font-black text-slate-200 tracking-wide">{label}</label>
    <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/50 p-3 shadow-[0_20px_50px_rgba(2,6,23,0.25)]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {['يوم', 'شهر', 'سنة'].map((part) => (
          <span key={part} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-black text-slate-300">{part}</span>
        ))}
      </div>
      <input
        type="date"
        min={min}
        className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition-all focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
        value={value}
        onChange={onChange}
      />
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
        <div>
          <p className="text-[11px] font-black text-sky-300">العرض العربي</p>
          <p className="mt-1 text-sm font-black text-white">{formatArabicDateVerbose(value ? `${value}T00:00:00` : '')}</p>
        </div>
        <span className="text-[11px] font-bold text-slate-400">{helper || 'يوم / شهر / سنة'}</span>
      </div>
    </div>
  </div>
);

const ModernTimeField = ({ label, value, onChange, helper, quickOptions = ['09:00', '12:00', '15:00', '20:00'] }: any) => (
  <div className="space-y-3">
    <label className="text-sm font-black text-slate-200 tracking-wide">{label}</label>
    <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/50 p-3 shadow-[0_20px_50px_rgba(2,6,23,0.25)]">
      <input
        type="time"
        className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition-all focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
        value={value}
        onChange={onChange}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {quickOptions.map((option: string) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange({ target: { value: option } })}
            className={`rounded-full border px-3 py-1.5 text-xs font-black transition-all ${value === option ? 'border-sky-400 bg-sky-500/20 text-sky-100' : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-sky-400/40 hover:text-white'}`}
          >
            {formatArabicTimeVerbose(option)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
        <div>
          <p className="text-[11px] font-black text-sky-300">الوقت المختار</p>
          <p className="mt-1 text-sm font-black text-white">{formatArabicTimeVerbose(value)}</p>
        </div>
        {helper ? <span className="text-[11px] font-bold text-slate-400">{helper}</span> : null}
      </div>
    </div>
  </div>
);

const SurfaceCard = ({ children, className = '' }: any) => (
  <div className={`fresh-card rounded-[2rem] text-slate-100 soft-animated-border ${className}`.trim()}>{children}</div>
);

const SectionHeader = ({ eyebrow, title, description, action }: any) => (
  <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
    <div>
      {eyebrow ? <p className="text-sky-300 font-black mb-2 tracking-wide">{eyebrow}</p> : null}
      <h2 className="text-2xl md:text-4xl font-black text-white leading-tight">{title}</h2>
      {description ? <p className="text-slate-300 leading-7 mt-3 max-w-3xl">{description}</p> : null}
    </div>
    {action ? <div className="lg:text-left">{action}</div> : null}
  </div>
);

const StatCard = ({ label, value, hint, tone = 'slate' }: any) => {
  const tones: any = {
    slate: 'bg-slate-950/60 border-white/10 text-white',
    primary: 'bg-blue-500/15 border-blue-400/20 text-sky-200',
    secondary: 'bg-emerald-500/15 border-emerald-400/20 text-emerald-200',
    violet: 'bg-violet-500/15 border-violet-400/20 text-violet-200'
  };

  return (
    <div className={`rounded-[1.5rem] border p-4 md:p-5 ${tones[tone] || tones.slate}`}>
      <div className="text-xs font-black opacity-80 mb-1">{label}</div>
      <div className="text-2xl md:text-3xl font-black">{value}</div>
      {hint ? <div className="text-xs font-bold opacity-70 mt-2 leading-6">{hint}</div> : null}
    </div>
  );
};

const ProgressBar = ({ value = 0, label }: { value?: number; label?: string }) => {
  const safeValue = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div>
      {label ? (
        <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
          <span>{label}</span>
          <span>{safeValue}%</span>
        </div>
      ) : null}
      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
};

const FilterChip = ({ active, children, ...props }: any) => (
  <button
    {...props}
    className={`px-4 py-3 rounded-2xl font-black transition-all ${active ? 'bg-gradient-to-l from-blue-500 to-sky-400 text-white shadow-lg shadow-blue-500/25' : 'bg-slate-900/60 border border-white/10 text-slate-200 hover:bg-slate-800/80'}`}
  >
    {children}
  </button>
);

const InfoBadge = ({ children, tone = 'slate', icon: Icon }: any) => {
  const tones: any = {
    slate: 'bg-slate-900/60 text-slate-200 border-white/10',
    primary: 'bg-blue-500/15 text-sky-200 border-blue-400/15',
    success: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/20',
    warning: 'bg-amber-500/15 text-amber-200 border-amber-400/20',
    danger: 'bg-rose-500/15 text-rose-200 border-rose-400/20',
    violet: 'bg-violet-500/15 text-violet-200 border-violet-400/20'
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-black ${tones[tone] || tones.slate}`}>
      {Icon ? <Icon size={13} /> : null}
      {children}
    </span>
  );
};

const EmptyState = ({ icon: Icon = Search, title, description, action }: any) => (
  <SurfaceCard className="py-16 md:py-20 px-6 text-center border-dashed">
    <div className="w-16 h-16 mx-auto rounded-[1.5rem] bg-white/10 text-slate-300 flex items-center justify-center mb-5">
      <Icon size={30} />
    </div>
    <p className="text-white font-black text-lg mb-2">{title}</p>
    <p className="text-slate-300 font-bold text-sm leading-7 max-w-md mx-auto">{description}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </SurfaceCard>
);

const PrimaryButton = ({ children, variant = 'primary', className = '', ...props }: any) => {
  const variants: any = {
    primary: 'fresh-button text-white',
    secondary: 'bg-gradient-to-l from-emerald-500 via-teal-500 to-cyan-400 text-white shadow-lg shadow-emerald-500/20 hover:brightness-110',
    neutral: 'fresh-button-secondary',
    ghost: 'fresh-button-ghost',
    success: 'bg-gradient-to-l from-emerald-500 to-teal-400 text-white hover:brightness-110',
    danger: 'bg-gradient-to-l from-rose-500 to-pink-500 text-white hover:brightness-110'
  };

  return (
    <button
      {...props}
      className={`px-4 py-3.5 rounded-2xl font-black transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant] || variants.primary} ${className}`.trim()}
    >
      {children}
    </button>
  );
};

const LESSON_CATEGORY_OPTIONS = [
  { value: '', label: 'كل الأقسام' },
  { value: 'بلاغة', label: 'بلاغة' },
  { value: 'أدب', label: 'أدب' },
  { value: 'نحو', label: 'نحو' },
  { value: 'نصوص', label: 'نصوص' },
  { value: 'قراءة متحررة', label: 'قراءة متحررة' },
  { value: 'نصوص متحررة', label: 'نصوص متحررة' },
  { value: 'تعبير', label: 'تعبير' },
  { value: 'قصة', label: 'قصة' }
];

const TERM_VISIBILITY_OPTIONS = [
  { value: 'all', label: 'عرض كل الترمين' },
  { value: 'term_1', label: 'إظهار الترم الأول فقط' },
  { value: 'term_2', label: 'إظهار الترم الثاني فقط' }
];

const TERM_SCOPE_OPTIONS = [
  { value: 'term_1', label: 'الترم الأول' },
  { value: 'term_2', label: 'الترم الثاني' }
];

const CODE_TERM_SCOPE_OPTIONS = [
  { value: 'none', label: 'بدون ترم' },
  ...TERM_SCOPE_OPTIONS
];

const PLATFORM_SETTINGS_CACHE_KEY = 'platform-settings-cache';
const PLATFORM_SETTINGS_UPDATED_EVENT = 'platform-settings-updated';

const normalizeActiveTermMode = (value?: string | null): 'all' | 'term_1' | 'term_2' => (
  value === 'term_1' || value === 'term_2' ? value : 'all'
);

const AnimatedCounter = ({ value, suffix = '', duration = 1200 }: { value: number; suffix?: string; duration?: number }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const target = Number(value || 0);
    let frame = 0;
    const totalFrames = Math.max(20, Math.round(duration / 16));
    const timer = window.setInterval(() => {
      frame += 1;
      const progress = Math.min(frame / totalFrames, 1);
      setDisplayValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress >= 1) window.clearInterval(timer);
    }, 16);
    return () => window.clearInterval(timer);
  }, [value, duration]);

  return <span>{`${displayValue}${suffix}`}</span>;
};

const FloatingIcon = ({ icon: Icon, className = '', delay = 0 }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 24, rotate: -8 }}
    animate={{ opacity: 1, y: [0, -14, 0], rotate: [0, 4, 0] }}
    transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay }}
    className={`absolute flex items-center justify-center rounded-[1.75rem] border border-white/10 bg-white/10 backdrop-blur-xl text-white shadow-2xl ${className}`.trim()}
  >
    <Icon size={26} />
  </motion.div>
);

const rankLabels = ['المركز الأول', 'المركز الثاني', 'المركز الثالث'];

const FilterBar = ({
  typeFilter,
  setTypeFilter,
  accessFilter,
  setAccessFilter,
  contentFilter,
  setContentFilter,
  lessonCourseFilter,
  setLessonCourseFilter,
  categoryFilter,
  setCategoryFilter,
  visibleCourses,
  onReset
}: any) => (
  <SurfaceCard className="p-5 md:p-6">
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-sm font-black text-slate-900 mb-1">فلاتر العرض</div>
        <p className="text-xs text-slate-500 font-bold">رتب المحتوى سريعًا بين بحثك، نوع الدرس، الإتاحة، ونوع المحتوى.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr,1fr,1fr,auto] gap-3">
        <div className="rounded-[1.5rem] border border-slate-100 bg-slate-50 p-3">
          <label className="block text-xs font-black text-slate-500 mb-2">نوع الدرس</label>
          <CustomDropdown
            value={typeFilter}
            onChange={(value) => setTypeFilter(value)}
            options={[
              { value: '', label: 'كل الأنواع' },
              { value: 'free', label: 'مجاني' },
              { value: 'paid', label: 'مدفوع' },
              { value: 'code', label: 'بكود' }
            ]}
            placeholder="كل الأنواع"
          />
        </div>

        <div className="rounded-[1.5rem] border border-slate-100 bg-slate-50 p-3">
          <label className="block text-xs font-black text-slate-500 mb-2">قسم المادة</label>
          <CustomDropdown
            value={categoryFilter}
            onChange={(value) => setCategoryFilter(value)}
            options={LESSON_CATEGORY_OPTIONS}
            placeholder="كل الأقسام"
          />
        </div>

        <div className="rounded-[1.5rem] border border-slate-100 bg-slate-50 p-3">
          <label className="block text-xs font-black text-slate-500 mb-2">حالة الإتاحة</label>
          <CustomDropdown
            value={accessFilter}
            onChange={(value) => setAccessFilter(value)}
            options={[
              { value: '', label: 'كل الحالات' },
              { value: 'open', label: 'متاح الآن' },
              { value: 'locked', label: 'مغلق حالياً' }
            ]}
            placeholder="كل الحالات"
          />
        </div>

        <div className="flex items-end">
          <PrimaryButton onClick={onReset} variant="ghost" className="w-full lg:w-auto">إعادة ضبط الفلاتر</PrimaryButton>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <FilterChip active={contentFilter === 'all'} onClick={() => { setContentFilter('all'); setLessonCourseFilter(null); }}>الكل</FilterChip>
          <FilterChip active={contentFilter === 'courses'} onClick={() => { setContentFilter('courses'); setLessonCourseFilter(null); }}>الكورسات</FilterChip>
          <FilterChip active={contentFilter === 'lessons'} onClick={() => setContentFilter('lessons')}>الدروس</FilterChip>
        </div>

        {contentFilter === 'lessons' && visibleCourses.length > 0 ? (
          <div className="w-full xl:w-[320px] rounded-[1.5rem] border border-slate-100 bg-slate-50 p-3">
            <label className="block text-xs font-black text-slate-500 mb-2">تصفية حسب الكورس</label>
            <CustomDropdown
              value={lessonCourseFilter || ''}
              onChange={(value) => setLessonCourseFilter(value ? Number(value) : null)}
              options={[
                { value: '', label: 'كل الدروس' },
                ...visibleCourses.map((course: any) => ({
                  value: course.id.toString(),
                  label: course.name
                }))
              ]}
              placeholder="كل الدروس"
            />
          </div>
        ) : null}
      </div>
    </div>
  </SurfaceCard>
);

const LessonStatusBadges = React.memo(({ lesson }: any) => {
  const accessLabel = lesson.can_access
    ? (lesson.is_completed ? 'تمت المشاهدة' : lesson.progress_percent > 0 ? 'بدأت هذا الدرس' : 'متاح الآن')
    : (lesson.type === 'paid' ? 'مقفل باشتراك' : lesson.type === 'code' ? 'مقفل بكود' : 'مغلق');

  return (
    <div className="flex flex-wrap gap-2">
      <InfoBadge tone="primary">{lesson.type === 'free' ? 'مجاني' : lesson.type === 'paid' ? 'مدفوع' : 'بكود'}</InfoBadge>
      <InfoBadge tone={lesson.can_access ? 'success' : 'warning'} icon={lesson.can_access ? CheckCircle : Lock}>{accessLabel}</InfoBadge>
      <InfoBadge tone={lesson.exam_id ? 'violet' : 'slate'} icon={FileText}>{lesson.exam_id ? 'يوجد اختبار' : 'بدون اختبار'}</InfoBadge>
      <InfoBadge tone={Array.isArray(lesson.attachments) && lesson.attachments.length > 0 ? 'primary' : 'slate'} icon={Download}>{Array.isArray(lesson.attachments) && lesson.attachments.length > 0 ? `${lesson.attachments.length} مرفق` : 'بدون مرفقات'}</InfoBadge>
    </div>
  );
});

const ThemeToggleButton = ({ compact = false, className = '' }: { compact?: boolean; className?: string }) => {
  const { theme, resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
      aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/6 text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/12 ${compact ? 'h-11 w-11 px-0' : 'px-4 py-3'} ${className}`.trim()}
    >
      <span className={`inline-flex items-center justify-center rounded-xl ${compact ? 'h-10 w-10' : 'h-9 w-9'} bg-gradient-to-br ${isDark ? 'from-amber-300/30 via-orange-300/20 to-transparent text-amber-100' : 'from-slate-200/70 via-slate-100/70 to-white text-slate-700'}`}>
        {isDark ? <SunMedium size={18} /> : <MoonStar size={18} />}
      </span>
      {!compact ? (
        <span className="flex flex-col items-start text-right leading-none">
          <span className="text-[10px] font-black text-slate-300">{theme === 'dark' ? 'الوضع الحالي' : 'اختر المظهر'}</span>
          <span className="mt-1 text-sm font-black text-white">{isDark ? 'ليلي' : 'نهاري'}</span>
        </span>
      ) : null}
    </button>
  );
};

type NotificationToastItem = {
  id: number;
  title: string;
  message: string;
  type?: string;
  created_at?: string;
  target_route?: string | null;
  target_id?: number | null;
};

const notificationVisuals = (type?: string) => {
  const value = String(type || '').trim().toLowerCase();
  if (value.includes('message')) return { icon: MessageSquare, shell: 'from-sky-500/25 via-cyan-400/10 to-transparent', iconClass: 'text-sky-200', badge: 'رسالة' };
  if (value.includes('broadcast')) return { icon: Megaphone, shell: 'from-fuchsia-500/20 via-violet-400/10 to-transparent', iconClass: 'text-fuchsia-200', badge: 'إعلان' };
  if (value.includes('ban') || value.includes('blocked')) return { icon: ShieldAlert, shell: 'from-rose-500/20 via-orange-400/10 to-transparent', iconClass: 'text-rose-200', badge: 'تنبيه' };
  if (value.includes('review') || value.includes('exam')) return { icon: Trophy, shell: 'from-amber-500/20 via-yellow-400/10 to-transparent', iconClass: 'text-amber-100', badge: 'نتيجة' };
  if (value.includes('lesson') || value.includes('course') || value.includes('code')) return { icon: BookOpen, shell: 'from-emerald-500/20 via-teal-400/10 to-transparent', iconClass: 'text-emerald-100', badge: 'تعليم' };
  if (value.includes('support') || value.includes('admin')) return { icon: Users, shell: 'from-indigo-500/20 via-sky-400/10 to-transparent', iconClass: 'text-indigo-100', badge: 'إدارة' };
  return { icon: Bell, shell: 'from-sky-500/20 via-blue-400/10 to-transparent', iconClass: 'text-sky-100', badge: 'إشعار' };
};

const NotificationToastCard = ({ item, onOpen, onDismiss }: { item: NotificationToastItem; onOpen: (item: NotificationToastItem) => void; onDismiss: (id: number) => void; }) => {
  const visuals = notificationVisuals(item.type);
  const Icon = visuals.icon;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.98 }}
      transition={{ duration: 0.22 }}
      className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-[1.75rem] border border-white/12 bg-slate-950/95 shadow-2xl backdrop-blur-2xl"
    >
      <div className={`relative bg-gradient-to-br ${visuals.shell} p-4`}>
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_42%)]" />
        <div className="relative flex items-start gap-3">
          <button onClick={() => onOpen(item)} className="flex min-w-0 flex-1 items-start gap-3 text-right">
            <span className={`mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/8 ${visuals.iconClass}`}>
              <Icon size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="mb-1 inline-flex rounded-full border border-white/10 bg-white/8 px-2 py-1 text-[10px] font-black text-slate-200">{visuals.badge}</span>
              <span className="block truncate text-sm font-black text-white">{item.title}</span>
              <span className="mt-1 block line-clamp-2 text-xs font-bold leading-6 text-slate-200">{item.message}</span>
            </span>
          </button>
          <button onClick={() => onDismiss(item.id)} className="rounded-xl border border-white/10 bg-white/6 p-2 text-slate-300 transition hover:bg-white/12 hover:text-white" aria-label="إغلاق الإشعار">
            <X size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const Navbar = ({ onMenuClick, onAuthClick, onSearch, onNavigate, activeTab }: { onMenuClick: () => void, onAuthClick: (mode: 'login' | 'register') => void, onSearch: (query: string) => void, onNavigate: (tab: string) => void, activeTab: string }) => {
  const { user, token, apiFetch } = useAuth();
  const branding = usePlatformBranding(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [messageSummary, setMessageSummary] = useState({ unread_count: 0, unread_conversations: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [toastItems, setToastItems] = useState<NotificationToastItem[]>([]);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const seenNotificationIdsRef = useRef<Set<number>>(new Set());
  const toastTimersRef = useRef<Map<number, number>>(new Map());
  const soundThrottleRef = useRef(0);

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToastItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleToastDismiss = useCallback((id: number) => {
    const existing = toastTimersRef.current.get(id);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToastItems((prev) => prev.filter((item) => item.id !== id));
    }, 5200);
    toastTimersRef.current.set(id, timer);
  }, []);

  const playNotificationSound = useCallback(() => {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    if (now - soundThrottleRef.current < 2600) return;
    soundThrottleRef.current = now;
    try {
      const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextCtor) return;
      const context = new AudioContextCtor();
      if (context.state === 'suspended') {
        context.resume().catch(() => undefined);
      }

      const notes = [
        { freq: 1318.5, start: 0, duration: 0.12, gain: 0.045 },
        { freq: 1760, start: 0.11, duration: 0.14, gain: 0.032 }
      ];

      notes.forEach((note) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(note.freq, context.currentTime + note.start);
        gain.gain.setValueAtTime(0.0001, context.currentTime + note.start);
        gain.gain.exponentialRampToValueAtTime(note.gain, context.currentTime + note.start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + note.start + note.duration);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(context.currentTime + note.start);
        oscillator.stop(context.currentTime + note.start + note.duration + 0.02);
      });

      window.setTimeout(() => { context.close().catch(() => undefined); }, 900);
    } catch {
      // ignore audio errors silently
    }
  }, []);

  const pushNotificationToast = useCallback((notification: any) => {
    const notificationId = Number(notification?.id || 0);
    if (!notificationId) return;
    const toastItem: NotificationToastItem = {
      id: notificationId,
      title: String(notification?.title || 'إشعار جديد'),
      message: String(notification?.message || ''),
      type: String(notification?.type || ''),
      created_at: notification?.created_at,
      target_route: notification?.target_route || null,
      target_id: notification?.target_id || null,
    };
    setToastItems((prev) => {
      const withoutCurrent = prev.filter((item) => item.id !== notificationId);
      return [toastItem, ...withoutCurrent].slice(0, 4);
    });
    scheduleToastDismiss(notificationId);
    playNotificationSound();
  }, [playNotificationSound, scheduleToastDismiss]);

  const mergeNotifications = useCallback((incoming: any[]) => {
    const next = Array.isArray(incoming) ? incoming : [];
    setNotifications(next);
    seenNotificationIdsRef.current = new Set(next.map((item: any) => Number(item.id)).filter(Boolean));
  }, []);

  const prependNotification = useCallback((notification: any) => {
    const notificationId = Number(notification?.id || 0);
    if (!notificationId) return;
    seenNotificationIdsRef.current.add(notificationId);
    setNotifications((prev) => {
      const withoutCurrent = prev.filter((item) => Number(item.id) !== notificationId);
      return [{ ...notification, is_read: Number(notification?.is_read || 0) }, ...withoutCurrent].slice(0, 100);
    });
  }, []);

  const loadNavbarSignals = useCallback(async (options?: { silent?: boolean }) => {
    if (!user || !token) {
      mergeNotifications([]);
      setMessageSummary({ unread_count: 0, unread_conversations: 0 });
      return;
    }

    const [notificationsRes, messagesRes] = await Promise.all([
      apiFetch('/api/notifications'),
      apiFetch('/api/messages/summary')
    ]);

    const notificationsData = notificationsRes?.ok ? await notificationsRes.json() : [];
    const messagesData = messagesRes?.ok ? await messagesRes.json() : null;
    const nextNotifications = Array.isArray(notificationsData) ? notificationsData : [];

    if (!options?.silent) {
      const previousIds = seenNotificationIdsRef.current;
      const freshNotifications = nextNotifications.filter((item: any) => Number(item?.id) && !previousIds.has(Number(item.id)));
      if (freshNotifications.length) {
        const latest = freshNotifications.sort((a: any, b: any) => Number(b.id || 0) - Number(a.id || 0))[0];
        pushNotificationToast(latest);
      }
    }

    mergeNotifications(nextNotifications);
    setMessageSummary({
      unread_count: Number(messagesData?.unread_count || 0),
      unread_conversations: Number(messagesData?.unread_conversations || 0)
    });
  }, [user, token, apiFetch, mergeNotifications, pushNotificationToast]);

  useEffect(() => {
    loadNavbarSignals({ silent: true });
    const intervalId = window.setInterval(() => loadNavbarSignals({ silent: true }), 60000);
    return () => {
      window.clearInterval(intervalId);
      toastTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      toastTimersRef.current.clear();
    };
  }, [loadNavbarSignals]);

  useLiveUpdates((detail) => {
    if (!user || !token) return;

    if (detail.path?.startsWith('/api/messages')) {
      loadNavbarSignals({ silent: true });
      return;
    }

    if (detail.path?.startsWith('/api/notifications')) {
      if (detail.user_id && Number(detail.user_id) !== Number(user.id)) return;
      if (detail.notification?.id) {
        const notificationId = Number(detail.notification.id || 0);
        const alreadySeen = seenNotificationIdsRef.current.has(notificationId);
        prependNotification(detail.notification);
        if (!alreadySeen) pushNotificationToast(detail.notification);
        return;
      }
      loadNavbarSignals();
    }
  }, !!user && !!token, ['/api/notifications', '/api/messages']);

  useEffect(() => {
    if (!showNotifications) return;

    const handleDocumentClick = (event: Event) => {
      if (!notificationsRef.current?.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleDocumentClick);
    document.addEventListener('touchstart', handleDocumentClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleDocumentClick);
      document.removeEventListener('touchstart', handleDocumentClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNotifications]);

  const unreadCount = Array.isArray(notifications) ? notifications.filter(n => !n.is_read).length : 0;
  const unreadMessagesCount = Number(messageSummary?.unread_count || 0);

  const navigateNotification = async (notification: any) => {
    dismissToast(Number(notification?.id || 0));
    if (notification.target_route) {
      const route = notification.target_route;
      onNavigate(route);
      if (route === 'teacher-profile' && notification.target_id) {
        window.history.replaceState(null, '', `/teacher-profile?post=${notification.target_id}`);
        window.dispatchEvent(new CustomEvent('teacherPostFocus', { detail: { postId: notification.target_id } }));
      }
      window.dispatchEvent(new CustomEvent('notificationNavigate', { detail: notification }));
    }
    await markAsRead(notification.id);
  };

  const markAsRead = async (id: number) => {
    const res = await apiFetch(`/api/notifications/${id}/read`, {
      method: 'POST'
    });
    if (res) {
      setNotifications((prev) => prev.map((item) => item.id === id ? { ...item, is_read: 1 } : item));
    }
  };

  const markAllAsRead = async () => {
    if (!notifications.some(n => !n.is_read)) return;
    const res = await apiFetch('/api/notifications/read-all', {
      method: 'POST'
    });
    if (res) {
      setNotifications((prev) => prev.map((item) => item.is_read ? item : { ...item, is_read: 1 }));
    }
  };

  const deleteNotification = async (id: number) => {
    const res = await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
    if (res?.ok) setNotifications((prev) => prev.filter((item) => item.id !== id));
  };

  const clearNotifications = async () => {
    if (!notifications.length) return;
    const res = await apiFetch('/api/notifications', { method: 'DELETE' });
    if (res?.ok) setNotifications([]);
  };

  const profileRoute = user?.role === 'student' ? 'account' : 'teacher-profile';

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 h-20 bg-slate-950/70 backdrop-blur-2xl border-b border-white/10 z-50 flex items-center justify-between px-3 sm:px-4 md:px-6 gap-2 shadow-2xl shadow-slate-950/25">
      <div className="absolute inset-0 pointer-events-none opacity-70">
        <div className="absolute -top-10 right-[8%] w-40 h-40 rounded-full bg-blue-500/10 blur-3xl animate-pulse" />
        <div className="absolute top-0 left-[20%] w-40 h-40 rounded-full bg-cyan-400/10 blur-3xl animate-pulse" />
      </div>

      <div className="flex items-center gap-2 md:gap-4 relative z-10">
        <button onClick={onMenuClick} className="lg:hidden p-2.5 hover:bg-white/10 rounded-2xl transition-colors border border-white/10">
          <Menu size={24} className="text-slate-100" />
        </button>
        <button onClick={() => onNavigate(user ? (user.role === 'student' ? 'dashboard' : 'admin-stats') : 'dashboard')} className="flex items-center min-w-0">
          <PlatformIdentityMark settings={branding} size="sm" className="min-w-0" />
        </button>
      </div>

      <div className="flex-1 max-w-md mx-3 md:mx-8 hidden md:block relative z-10">
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
          <input 
            type="text" 
            placeholder={user?.grade ? `ابحث داخل دروس ${getGradeLabel(user.grade)}` : "ابحث عن درس..."}
            className="w-full bg-white/8 border border-white/10 rounded-2xl py-2.5 pr-10 pl-4 focus:outline-none focus:ring-2 focus:ring-sky-400/40 transition-all font-bold text-sm text-white placeholder:text-slate-300"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); onSearch(e.target.value); }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-3 relative z-10">
        <ThemeToggleButton compact />
        {user ? (
          <>
            <button onClick={() => onNavigate('messages')} className="p-2.5 md:p-3 text-slate-100 hover:bg-white/10 rounded-2xl transition-all relative border border-white/10 shadow-lg shadow-blue-500/10" title="الرسائل">
              <MessageSquare size={22} className="drop-shadow-[0_0_14px_rgba(59,130,246,0.45)]" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[20px] h-5 px-1 bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full border border-white/20 text-[10px] text-white flex items-center justify-center font-black shadow-lg shadow-sky-500/30">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <div className="relative" ref={notificationsRef}>
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2.5 md:p-3 text-slate-100 hover:bg-white/10 rounded-2xl transition-all relative border border-white/10 shadow-lg shadow-blue-500/10"
              >
                <Bell size={24} className="drop-shadow-[0_0_14px_rgba(59,130,246,0.45)]" />
                {unreadCount > 0 && !showNotifications && (
                  <span className="absolute top-1 right-1 min-w-[20px] h-5 px-1 bg-gradient-to-r from-rose-500 to-orange-400 rounded-full border border-white/20 text-[10px] text-white flex items-center justify-center font-black shadow-lg shadow-rose-500/30">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute top-full left-0 mt-2 w-72 md:w-80 bg-slate-950/95 rounded-3xl shadow-2xl border border-white/10 p-4 animate-in fade-in slide-in-from-top-2 max-h-[400px] overflow-y-auto z-50 backdrop-blur-2xl">
                  <div className="flex items-center justify-between mb-4 gap-2">
                    <h4 className="font-black text-white">الإشعارات</h4>
                    <div className="flex items-center gap-2">
                      {notifications.length > 0 ? <button onClick={(e) => { e.stopPropagation(); clearNotifications(); }} className="text-[11px] font-black text-rose-200 bg-rose-500/10 border border-rose-400/20 px-2 py-1 rounded-full">حذف الكل</button> : null}
                      {unreadCount > 0 ? <span className="text-[11px] font-black text-sky-200 bg-sky-500/15 border border-sky-400/20 px-2 py-1 rounded-full">{unreadCount} جديد</span> : null}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {notifications.length > 0 ? notifications.map(n => (
                      <div 
                        key={n.id} 
                        onClick={() => navigateNotification(n)}
                        className={`p-3 rounded-2xl cursor-pointer transition-colors ${n.is_read ? 'bg-white/5 opacity-70 border border-white/5' : 'bg-blue-500/12 border border-blue-400/20'}`}
                      >
                        <div className="flex items-start justify-between gap-2 flex-row-reverse">
                          <p className="text-sm font-bold mb-1 text-right text-white">{n.title}</p>
                          {!n.is_read && <span className="w-2.5 h-2.5 mt-1 bg-sky-400 rounded-full shrink-0 animate-pulse" />}
                        </div>
                        <p className="text-xs text-slate-300 text-right mb-1">{n.message}</p>
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <span className="text-[10px] text-slate-400 block text-right">{new Date(n.created_at).toLocaleString('ar-EG')}</span>
                          <button onClick={(e) => { e.stopPropagation(); deleteNotification(n.id); }} className="text-[10px] font-black text-rose-200 hover:text-rose-100">حذف</button>
                        </div>
                      </div>
                    )) : (
                      <p className="text-center text-slate-400 py-4 text-sm font-bold">لا توجد إشعارات حالياً</p>
                    )}
                  </div>
                </div>
              )}
            </div>
            <button onClick={() => onNavigate(profileRoute)} className="hidden md:flex flex-col items-start ml-2 text-right min-w-0">
              <span className="text-xs md:text-sm font-bold text-white line-clamp-1">{user.name}</span>
              <span className="text-[10px] md:text-xs text-slate-300">{user.role === 'admin' ? 'الأدمن' : user.role === 'supervisor' ? 'مشرف' : 'طالب'}</span>
            </button>
            <button onClick={() => onNavigate(profileRoute)} className="w-10 h-10 md:w-12 md:h-12 rounded-2xl overflow-hidden border border-white/10 shrink-0 shadow-lg shadow-blue-500/20 hover:scale-105 transition-transform" key={user.avatar}>
              <img 
                src={user.avatar ? `${user.avatar}?t=${Date.now()}` : `https://ui-avatars.com/api/?name=${user.name}&background=1d4ed8&color=fff`} 
                alt={user.name} 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </button>
          </>
        ) : (
          <div className="flex gap-1 md:gap-2">
            <button onClick={() => onAuthClick('login')} className="px-3 md:px-6 py-2 text-slate-100 font-bold hover:bg-white/10 rounded-xl transition-all text-sm border border-white/10">دخول</button>
            <button onClick={() => onAuthClick('register')} className="px-4 md:px-6 py-2 bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 hover:brightness-110 transition-all text-sm">حساب جديد</button>
          </div>
        )}
      </div>
      </nav>
      {typeof document !== 'undefined' && toastItems.length > 0 ? createPortal(
        <div className="pointer-events-none fixed right-4 top-24 z-[120] flex w-[min(92vw,24rem)] flex-col gap-3"> 
          {toastItems.map((item) => (
            <NotificationToastCard key={item.id} item={item} onOpen={navigateNotification} onDismiss={dismissToast} />
          ))}
        </div>,
        document.body
      ) : null}
    </>
  );
};

const Sidebar = ({ isOpen, onClose, activeTab, navigateTo }: any) => {
  const { user, logout } = useAuth();
  const links = usePlatformBranding(true);

  const handleLogout = () => {
    if (window.confirm('هل أنت متأكد من رغبتك في تسجيل الخروج؟')) {
      logout();
      window.location.href = '/';
    }
  };

  const menuItems = [
    { id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard },
    { id: 'teacher-profile', label: 'عن المدرس', icon: User },
    { id: 'lessons', label: 'الدروس', icon: Video },
    { id: 'exams', label: 'الامتحانات', icon: FileText },
    { id: 'results', label: 'نتائجي', icon: Trophy },
    { id: 'codes', label: 'تفعيل كود', icon: Key },
    { id: 'top-students', label: 'أوائل الطلاب', icon: Trophy },
    { id: 'messages', label: 'الرسائل', icon: MessageSquare },
    { id: 'contact', label: 'صفحات المدرس', icon: Phone },
    { id: 'account', label: 'حسابي', icon: User },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  const staffItems = [
    { id: 'admin-stats', label: 'الإحصائيات', icon: LayoutDashboard },
    { id: 'teacher-profile', label: 'ملفي الشخصي', icon: User },
    { id: 'manage-lessons', label: 'إدارة الدروس', icon: Video },
    { id: 'manage-exams', label: 'إدارة الامتحانات', icon: FileText },
    { id: 'exam-reports', label: 'تقارير الامتحان', icon: Trophy },
    { id: 'review-exams', label: 'مراجعة المقالي', icon: CheckCircle },
    { id: 'messages', label: 'الرسائل', icon: MessageSquare },
    { id: 'broadcast-center', label: 'إرسال إشعارات', icon: Bell },
    { id: 'manage-codes', label: 'إدارة الأكواد', icon: Key },
    { id: 'manage-comments', label: 'إدارة التعليقات', icon: MessageSquare },
    { id: 'manage-users', label: 'الطلاب', icon: User },
    { id: 'settings', label: 'إعدادات المنصة', icon: Settings },
  ].filter((item) => canAccessTab(user, item.id));

  const adminItems = [
    ...staffItems,
  ].filter((item) => canAccessTab(user, item.id));

  const items = user?.role === 'admin' ? adminItems : user?.role === 'supervisor' ? staffItems : menuItems;

  return (
    <>
      <div 
        className={`fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <aside className={`fixed top-0 right-0 h-full w-[86vw] max-w-72 bg-slate-950/85 border-l border-white/10 z-50 transition-transform duration-500 ease-out lg:translate-x-0 ${isOpen ? 'translate-x-0' : 'translate-x-full'} flex flex-col backdrop-blur-2xl overflow-hidden`}>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-10 right-0 w-44 h-44 bg-blue-500/15 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-cyan-400/15 rounded-full blur-3xl animate-pulse" />
        </div>

        <div className="p-5 md:p-8 pb-4 shrink-0 relative z-10">
          <div className="mb-8 rounded-[1.75rem] border border-white/10 bg-white/5 p-4 md:p-5 shadow-2xl shadow-slate-950/20">
            <PlatformIdentityMark settings={links} size="md" />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-5 md:px-8 space-y-2 modern-scrollbar relative z-10">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => { navigateTo(item.id); onClose(); }}
              aria-current={activeTab === item.id ? 'page' : undefined}
              className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all duration-300 group border ${activeTab === item.id ? 'bg-gradient-to-l from-blue-500/95 via-blue-600/90 to-cyan-400/85 text-white border-sky-300/20 shadow-lg shadow-blue-500/25' : 'text-slate-200 border-transparent hover:bg-white/8 hover:border-white/10'}`}
            >
              <item.icon size={22} className={activeTab === item.id ? 'text-white' : 'text-slate-300 group-hover:text-sky-200'} />
              <span>{item.label}</span>
              {activeTab === item.id && <motion.div layoutId="active-pill" className="mr-auto w-1.5 h-1.5 bg-white rounded-full" />}
            </button>
          ))}
        </nav>

        <div className="p-5 md:p-8 pt-4 space-y-4 shrink-0 relative z-10">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl font-bold text-rose-200 hover:bg-rose-500/10 transition-all group border border-rose-400/10"
          >
            <LogOut size={22} className="text-rose-300 group-hover:text-rose-200" />
            <span>تسجيل الخروج</span>
          </button>

          <div className="p-6 bg-white/6 rounded-3xl border border-white/10">
            <p className="text-xs text-slate-300 font-bold mb-3 uppercase tracking-wider">تحتاج مساعدة؟</p>
            <a 
              href={links.contact_whatsapp || links.contact_phone ? (links.contact_whatsapp || `https://wa.me/${String(links.contact_phone || '').replace(/\D/g, '')}`) : '#'} 
              target="_blank" 
              rel="noreferrer"
              className="w-full bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white py-3 rounded-xl font-bold text-sm border border-white/10 shadow-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all"
            >
              تواصل مباشر واتساب
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};

// --- Views ---







const QuickAttachmentAction = ({ title, hint, active = false, icon: Icon, onClick }: any) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full rounded-[1.35rem] border px-4 py-3 text-right transition-all hover:-translate-y-0.5 ${active ? 'border-primary/35 bg-primary/10 text-primary shadow-lg shadow-primary/10' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/25 hover:bg-primary/5'}`}
  >
    <div className="flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-2xl border ${active ? 'border-primary/20 bg-white text-primary' : 'border-slate-200 bg-white text-slate-500'}`}>
        <Icon size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-black">{title}</div>
        <div className="mt-1 text-xs font-bold text-slate-500">{hint}</div>
      </div>
    </div>
  </button>
);

const SupportChatWidget = () => {
  const { user, apiFetch } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [message, setMessage] = useState('');

  const loadMessages = useCallback(async () => {
    const res = await apiFetch('/api/chat/messages');
    if (res?.ok) {
      const data = await res.json();
      if (Array.isArray(data)) setMessages(data);
    }
  }, [apiFetch]);

  useEffect(() => { if (open && user) loadMessages(); }, [open, user, loadMessages]);

  const handleSend = async () => {
    if (!message.trim()) return;
    const res = await apiFetch('/api/chat/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
    if (res?.ok) {
      setMessage('');
      loadMessages();
    }
  };

  if (!user) return null;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="p-2.5 md:p-3 text-slate-100 hover:bg-white/10 rounded-2xl transition-all relative border border-white/10 shadow-lg shadow-blue-500/10">
        <MessageSquare size={22} />
      </button>
      {open ? (
        <div className="absolute top-full left-0 mt-2 w-80 bg-slate-950/95 rounded-3xl shadow-2xl border border-white/10 p-4 z-50 backdrop-blur-2xl">
          <div className="flex items-center justify-between mb-3"><h4 className="font-black text-white">شات المتابعة</h4><span className="text-[11px] text-slate-300">مع المدرس</span></div>
          <div className="space-y-2 max-h-72 overflow-y-auto mb-3">
            {messages.length ? messages.map((item:any) => (
              <div key={item.id} className={`rounded-2xl p-3 text-sm ${item.sender_role === 'student' ? 'bg-blue-500/15 text-white mr-8' : 'bg-white/8 text-slate-100 ml-8'}`}>
                <div className="font-black text-xs mb-1 opacity-80">{item.sender_name}</div>
                <div>{item.message}</div>
              </div>
            )) : <p className="text-sm text-slate-400 text-center py-4">ابدأ المحادثة مع المدرس من هنا.</p>}
          </div>
          <div className="flex gap-2">
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="اكتب رسالتك..." className="flex-1 bg-white/8 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-slate-400" />
            <button onClick={handleSend} className="px-4 rounded-2xl bg-primary text-white font-black">إرسال</button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const authEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const egyptianPhoneRegex = /^(?:\+20|20|0)?1[0125][0-9]{8}$/;
const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const namePartRegex = /^[A-Za-z؀-ۿ]+(?:[ '-][A-Za-z؀-ۿ]+)*$/;

const normalizeEgyptPhoneInput = (value?: string | null) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.length === 11 && digits.startsWith('01')) return digits;
  return digits;
};

const isValidEmailInput = (value?: string | null) => authEmailRegex.test(String(value || '').trim());
const isValidEgyptPhoneInput = (value?: string | null) => egyptianPhoneRegex.test(String(value || '').trim());
const isValidNameInput = (value?: string | null) => {
  const trimmed = String(value || '').trim();
  return trimmed.length >= 2 && trimmed.length <= 30 && namePartRegex.test(trimmed);
};
const getStrongPasswordError = (value?: string | null) => {
  const password = String(value || '');
  if (password.length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
  if (!strongPasswordRegex.test(password)) return 'كلمة المرور يجب أن تحتوي على حرف كبير وحرف صغير ورقم واحد على الأقل';
  return '';
};

const getPasswordStrengthMeta = (value?: string | null) => {
  const password = String(value || '');
  const checks = [
    { key: 'length', label: '8 أحرف على الأقل', passed: password.length >= 8 },
    { key: 'upper', label: 'حرف كبير', passed: /[A-Z]/.test(password) },
    { key: 'lower', label: 'حرف صغير', passed: /[a-z]/.test(password) },
    { key: 'digit', label: 'رقم واحد', passed: /\d/.test(password) }
  ];
  const score = checks.filter((item) => item.passed).length;
  const tone = score <= 1 ? 'ضعيفة' : score <= 3 ? 'متوسطة' : 'قوية';
  const barClass = score <= 1 ? 'bg-rose-400/90' : score <= 3 ? 'bg-amber-300/90' : 'bg-emerald-400/90';
  const textClass = score <= 1 ? 'text-rose-200' : score <= 3 ? 'text-amber-100' : 'text-emerald-100';
  return { checks, score, tone, barClass, textClass, percent: Math.max(12, score * 25) };
};

const PasswordField = ({
  label,
  value,
  onChange,
  placeholder,
  autoComplete = 'current-password',
  showStrength = false,
  helperText = '',
  className = ''
}: {
  label: string,
  value: string,
  onChange: (value: string) => void,
  placeholder: string,
  autoComplete?: string,
  showStrength?: boolean,
  helperText?: string,
  className?: string
}) => {
  const [visible, setVisible] = useState(false);
  const strength = getPasswordStrengthMeta(value);
  return (
    <div className={`space-y-2 ${className}`.trim()}>
      <label className="block text-sm font-black text-slate-100 mr-2">{label}</label>
      <div className="relative">
        <Input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full pl-14 font-bold transition-all duration-300"
          placeholder={placeholder}
          dir="ltr"
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white transition-all p-2 rounded-xl bg-white/8 border border-white/10 shadow-sm"
          aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {showStrength ? (
        <div className="auth-panel-soft rounded-2xl px-4 py-3">
          <div className="flex items-center justify-between gap-3 text-xs md:text-sm font-black">
            <span className="text-slate-200">قوة كلمة المرور</span>
            <span className={strength.textClass}>{value ? strength.tone : 'ابدأ بالكتابة'}</span>
          </div>
          <div className="mt-3 h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${strength.barClass}`} style={{ width: `${value ? strength.percent : 0}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
            {strength.checks.map((item) => (
              <div key={item.key} className={`rounded-xl px-3 py-2 border ${item.passed ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100' : 'border-white/10 bg-white/5 text-slate-300'}`}>
                {item.passed ? '✓' : '•'} {item.label}
              </div>
            ))}
          </div>
          {helperText ? <p className="mt-3 text-xs text-slate-300 font-bold leading-6">{helperText}</p> : null}
        </div>
      ) : helperText ? <p className="text-xs text-slate-300 font-bold leading-6 px-1">{helperText}</p> : null}
    </div>
  );
};

const AuthCard = ({ title, subtitle, children, icon = <ShieldCheck size={18} />, maxWidth = 'max-w-5xl', compact = false }: any) => (
  <div className="min-h-screen flex items-center justify-center p-4 md:p-6 relative overflow-hidden auth-shell">
    <div className="theme-auth-background absolute inset-0" />
    <div className="absolute inset-0 opacity-90">
      <div className="hero-glow-orb absolute top-[-10%] left-[-10%] w-[28rem] h-[28rem] bg-blue-500/20 rounded-full blur-[100px]" />
      <div className="hero-glow-orb absolute bottom-[-10%] right-[-10%] w-[30rem] h-[30rem] bg-cyan-400/18 rounded-full blur-[120px]" style={{ animationDelay: '1.2s' }} />
      <div className="hero-glow-orb absolute top-[30%] right-[18%] h-40 w-40 rounded-full bg-violet-400/10 blur-[100px]" style={{ animationDelay: '2.1s' }} />
    </div>
    <div className={`w-full ${maxWidth} relative z-10`}>
      <div className={`grid ${compact ? 'grid-cols-1' : 'lg:grid-cols-[1.05fr,0.95fr]'} gap-6 items-stretch`}>
        {!compact ? <div className="auth-panel-soft hidden lg:flex flex-col justify-between rounded-[2.5rem] p-10 text-white">
          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/10 text-sky-100 font-black mb-6">
              {icon}
              تجربة دخول أكثر أماناً
            </motion.div>
            <motion.h2 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-4xl xl:text-5xl font-black leading-[1.3]">
              {title}
              <span className="block bg-gradient-to-l from-cyan-300 via-sky-300 to-blue-400 bg-clip-text text-transparent animate-text-glow">الدكتور في اللغة العربية</span>
            </motion.h2>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-slate-200 leading-8 mt-6 text-lg">{subtitle}</motion.p>
          </div>
          <TopStudentsShowcase variant="circles" />
        </div> : null}
        {children}
      </div>
    </div>
  </div>
);

const LoginForm = ({ onLoginSuccess, onSwitchToRegister, onBack, onForgotPassword }: any) => {
  const branding = usePlatformBranding(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [banDetails, setBanDetails] = useState<any>(null);
  const isLoginButtonDisabled = loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const identifier = email.trim();
    if (!identifier || !password) {
      setError('يرجى إدخال البريد أو الهاتف وكلمة المرور');
      return;
    }
    const normalizedPhone = normalizeEgyptPhoneInput(identifier);
    if (!isValidEmailInput(identifier) && !isValidEgyptPhoneInput(normalizedPhone)) {
      setError('أدخل بريدًا إلكترونيًا صحيحًا أو رقم هاتف مصري صحيحًا');
      return;
    }

    setLoading(true);
    setError('');
    setBanDetails(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: isValidEmailInput(identifier) ? identifier.trim() : normalizedPhone, password })
      });
      const data = await res.json();
      if (res.ok) onLoginSuccess(data.token, data.user);
      else if (res.status === 403 && data.banned_until) setBanDetails(data);
      else setError(data.error || 'فشل تسجيل الدخول');
    } catch {
      setError('حدث خطأ في الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title="سجل دخولك إلى" subtitle="دخول أكثر أماناً مع تحقق أوضح من البريد والهاتف وكلمة المرور.">
      <FloatingIcon icon={Bell} className="top-[18%] left-[12%] w-16 h-16 md:w-20 md:h-20" delay={0.2} />
      <FloatingIcon icon={User} className="bottom-[20%] right-[10%] w-14 h-14 md:w-16 md:h-16" delay={1} />
      <FloatingIcon icon={Sparkles} className="top-[30%] right-[20%] w-14 h-14 md:w-16 md:h-16" delay={1.6} />
      <Card className="auth-card-shell w-full p-6 md:p-10 rounded-[2rem] md:rounded-[2.5rem] relative overflow-hidden">
        <button onClick={onBack} className="absolute top-6 md:top-8 right-6 md:right-8 p-3 text-slate-200 hover:text-white hover:bg-white/10 border border-white/10 rounded-2xl transition-all hover:rotate-90 z-20"><X size={28} /></button>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_34%),linear-gradient(180deg,transparent,rgba(255,255,255,0.03))]" />
        <div className="text-center mb-8 md:mb-10 relative z-10">
          <motion.div initial={{ opacity: 0, rotate: -10, scale: 0.9 }} animate={{ opacity: 1, rotate: [-8, 0, -4], scale: 1 }} transition={{ duration: 1.3 }} className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 rounded-[1.4rem] md:rounded-[1.8rem] flex items-center justify-center text-white text-3xl md:text-4xl font-black mx-auto mb-4 md:mb-6 shadow-[0_18px_45px_rgba(37,99,235,.28)] ring-1 ring-white/20">ر</motion.div>
          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: [0, -3, 0] }} transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }} className="text-2xl md:text-3xl font-black text-white">تسجيل الدخول</motion.h2>
          <p className="text-sm md:text-base text-slate-300 font-bold mt-2">أدخل بريدك الإلكتروني أو رقم الهاتف المسجل، ثم كلمة المرور.</p>
        </div>
        <form onSubmit={handleSubmit} className="relative z-10 space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-black text-slate-100 mr-2">البريد الإلكتروني أو رقم الهاتف</label>
            <Input type="text" value={email} onChange={e => setEmail(e.target.value)} className="p-4 font-bold transition-all duration-300" placeholder="example@mail.com أو 01xxxxxxxxx" dir="ltr" />
          </div>
          <PasswordField label="كلمة المرور" value={password} onChange={setPassword} placeholder="••••••••" autoComplete="current-password" helperText="أدخل كلمة المرور الخاصة بحسابك المسجل." />
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" onClick={onForgotPassword} className="text-sky-300 font-black hover:text-white transition-all">نسيت كلمة المرور؟</button>
            <span className="text-slate-400 font-bold">حماية أفضل للحسابات الطلابية</span>
          </div>
          {error ? <div className="p-3 bg-rose-500/12 text-rose-100 rounded-2xl text-sm font-bold border border-rose-400/20 text-center">{error}</div> : null}
          {banDetails ? <div className="p-4 bg-amber-500/12 text-amber-100 rounded-2xl text-sm font-bold border border-amber-400/20 leading-7">الحساب موقوف مؤقتاً حتى {new Date(banDetails.banned_until).toLocaleString('ar-EG')}{banDetails.message ? <div className="mt-2 text-amber-200">{banDetails.message}</div> : null}</div> : null}
          <Button
            type="submit"
            disabled={isLoginButtonDisabled}
            loading={loading}
            className="w-full rounded-2xl md:rounded-[1.75rem] px-5 py-4 md:px-6 md:py-4.5 text-sm md:text-base disabled:scale-100 disabled:shadow-none disabled:opacity-70"
            icon={!loading ? <Lock size={18} /> : undefined}
          >
            {loading ? "جاري تسجيل الدخول..." : "دخول إلى المنصة"}
          </Button>
          <div className="text-center pt-2"><span className="text-slate-300 text-sm font-bold">ليس لديك حساب؟ </span><button type="button" onClick={onSwitchToRegister} className="text-sky-300 font-black hover:text-white transition-all">سجل الآن</button></div>
        </form>
        <div className="mt-6 border-t border-white/10 pt-5 text-center">
          <p className="mb-3 text-xs font-black uppercase tracking-[0.18em] text-slate-400">تابع المنصة</p>
          <PlatformSocialLinks settings={branding} className="justify-center" />
        </div>
      </Card>
      <div className="mt-6 lg:hidden"><TopStudentsShowcase compact variant="circles" /></div>
    </AuthCard>
  );
};

const ForgotPasswordForm = ({ onBackToLogin, onBack }: any) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ identifier: '', birth_date: '', password: '', confirmPassword: '' });
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const identifier = form.identifier.trim();
    const normalizedPhone = normalizeEgyptPhoneInput(identifier);
    if (!identifier || !form.birth_date) return setError('يرجى إدخال البريد أو الهاتف وتاريخ الميلاد');
    if (!isValidEmailInput(identifier) && !isValidEgyptPhoneInput(normalizedPhone)) return setError('أدخل بريدًا إلكترونيًا صحيحًا أو رقم هاتف مصري صحيحًا');
    setLoading(true); setError(''); setSuccess('');
    try {
      const res = await fetch('/api/auth/forgot-password/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: isValidEmailInput(identifier) ? identifier : normalizedPhone, birth_date: form.birth_date }) });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'تعذر التحقق من بيانات الحساب');
      setResetToken(data.reset_token || '');
      setStep(2);
      setSuccess('تم التحقق من الحساب. أدخل كلمة مرور جديدة قوية.');
    } catch {
      setError('حدث خطأ في الاتصال بالخادم');
    } finally { setLoading(false); }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const passwordError = getStrongPasswordError(form.password);
    if (passwordError) return setError(passwordError);
    if (form.password !== form.confirmPassword) return setError('كلمتا المرور غير متطابقتين');
    setLoading(true); setError(''); setSuccess('');
    try {
      const res = await fetch('/api/auth/forgot-password/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reset_token: resetToken, password: form.password }) });
      const data = await res.json();
      if (!res.ok) return setError(data.error || 'تعذر تحديث كلمة المرور');
      setSuccess(data.message || 'تم تحديث كلمة المرور بنجاح');
      setTimeout(() => onBackToLogin(), 1200);
    } catch {
      setError('حدث خطأ في الاتصال بالخادم');
    } finally { setLoading(false); }
  };

  return (
    <AuthCard compact maxWidth="max-w-2xl" title="استعادة كلمة المرور" subtitle="تحقق من بيانات الحساب ثم أنشئ كلمة مرور جديدة قوية.">
      <Card className="auth-card-shell w-full p-6 md:p-10 rounded-[2rem] md:rounded-[2.5rem] relative overflow-hidden">
        <button onClick={onBack} className="absolute top-6 md:top-8 right-6 md:right-8 p-3 text-slate-200 hover:text-white hover:bg-white/10 border border-white/10 rounded-2xl transition-all hover:rotate-90 z-20"><X size={28} /></button>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_34%),linear-gradient(180deg,transparent,rgba(255,255,255,0.03))]" />
        <div className="text-center mb-8 md:mb-10 relative z-10">
          <div className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 rounded-[1.4rem] md:rounded-[1.8rem] flex items-center justify-center text-white text-3xl md:text-4xl font-black mx-auto mb-4 md:mb-6 shadow-[0_18px_45px_rgba(37,99,235,.28)] ring-1 ring-white/20">ر</div>
          <h2 className="text-2xl md:text-3xl font-black text-white">نسيت كلمة المرور</h2>
          <p className="text-sm md:text-base text-slate-300 font-bold mt-2">{step === 1 ? 'أدخل البريد أو الهاتف مع تاريخ الميلاد للتحقق من صاحب الحساب.' : 'أنشئ كلمة مرور جديدة قوية للحساب.'}</p>
        </div>
        <form onSubmit={step === 1 ? handleVerify : handleReset} className="space-y-6">
          {step === 1 ? <>
            <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">البريد الإلكتروني أو رقم الهاتف</label><input type="text" value={form.identifier} onChange={e => setForm({ ...form, identifier: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" placeholder="example@mail.com أو 01xxxxxxxxx" dir="ltr" /></div>
            <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">تاريخ الميلاد</label><input type="date" value={form.birth_date} onChange={e => setForm({ ...form, birth_date: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" max={new Date().toISOString().split('T')[0]} /></div>
          </> : <>
            <PasswordField className="" label="كلمة المرور الجديدة" value={form.password} onChange={(value) => setForm({ ...form, password: value })} placeholder="مثال: Secure123" autoComplete="new-password" showStrength helperText="اجعلها قوية وصعبة التخمين." />
            <PasswordField className="" label="تأكيد كلمة المرور الجديدة" value={form.confirmPassword} onChange={(value) => setForm({ ...form, confirmPassword: value })} placeholder="أعد إدخال كلمة المرور" autoComplete="new-password" />
            <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-300/20 text-sky-100 text-sm font-bold leading-7">يشترط أن تحتوي كلمة المرور على 8 أحرف على الأقل، مع حرف كبير وحرف صغير ورقم.</div>
          </>}
          {error ? <div className="p-3 bg-rose-500/12 text-rose-100 rounded-2xl text-sm font-bold border border-rose-400/20 text-center">{error}</div> : null}
          {success ? <div className="p-3 bg-emerald-500/12 text-emerald-100 rounded-2xl text-sm font-bold border border-emerald-400/20 text-center">{success}</div> : null}
          <button type="submit" disabled={loading} className="w-full bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white py-4 rounded-2xl font-black hover:brightness-110 transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50">{loading ? 'جارٍ التنفيذ...' : step === 1 ? 'التحقق من الحساب' : 'حفظ كلمة المرور الجديدة'}</button>
          <div className="text-center pt-2"><button type="button" onClick={onBackToLogin} className="text-sky-300 font-black hover:text-white transition-all">العودة إلى تسجيل الدخول</button></div>
        </form>
      </Card>
    </AuthCard>
  );
};

const egyptGovernorateOptions = [
  { value: 'alexandria', label: 'الإسكندرية' },
  { value: 'cairo', label: 'القاهرة' },
  { value: 'giza', label: 'الجيزة' },
  { value: 'beheira', label: 'البحيرة' },
  { value: 'dakahlia', label: 'الدقهلية' },
  { value: 'gharbia', label: 'الغربية' },
  { value: 'kafr_el_sheikh', label: 'كفر الشيخ' },
  { value: 'sharqia', label: 'الشرقية' },
  { value: 'monufia', label: 'المنوفية' },
  { value: 'qalyubia', label: 'القليوبية' },
  { value: 'port_said', label: 'بورسعيد' },
  { value: 'ismailia', label: 'الإسماعيلية' },
  { value: 'suez', label: 'السويس' },
  { value: 'damietta', label: 'دمياط' },
  { value: 'minya', label: 'المنيا' },
  { value: 'assiut', label: 'أسيوط' },
  { value: 'sohag', label: 'سوهاج' },
  { value: 'qena', label: 'قنا' },
  { value: 'luxor', label: 'الأقصر' },
  { value: 'aswan', label: 'أسوان' }
];

const secondaryTrackOptions = [
  { value: 'scientific', label: 'أدبي' },
  { value: 'literary', label: 'علمي' }
];

const isSecondaryGradeValue = (grade?: string | null) => String(grade || '').includes('_sec');
const getGovernorateLabel = (value?: string | null) => egyptGovernorateOptions.find((item) => item.value === value)?.label || 'غير محددة';
const getStudyTrackLabel = (value?: string | null) => secondaryTrackOptions.find((item) => item.value === value)?.label || 'غير محددة';

const RegisterForm = ({ onRegisterSuccess, onSwitchToLogin, onBack }: any) => {
  const [formData, setFormData] = useState({
    first_name: '',
    second_name: '',
    third_name: '',
    name: '',
    email: '',
    phone: '',
    parent_phone: '',
    birth_date: '',
    governorate: 'alexandria',
    study_track: '',
    gender: 'male',
    password: '',
    confirmPassword: '',
    grade: '1st_prep'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const hasStartedConfirmPassword = formData.confirmPassword.length > 0;
  const passwordsMatch = hasStartedConfirmPassword && formData.password === formData.confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return;
    }
    const passwordError = getStrongPasswordError(formData.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (!isValidNameInput(formData.first_name) || !isValidNameInput(formData.second_name) || !isValidNameInput(formData.third_name)) {
      setError('يرجى كتابة اسم صحيح في كل جزء من الاسم');
      return;
    }
    if (!isValidEmailInput(formData.email.trim())) {
      setError('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    const normalizedPhone = normalizeEgyptPhoneInput(formData.phone);
    const normalizedParentPhone = normalizeEgyptPhoneInput(formData.parent_phone);
    if (!isValidEgyptPhoneInput(normalizedPhone)) {
      setError('يرجى إدخال رقم هاتف مصري صحيح للطالب');
      return;
    }
    if (!isValidEgyptPhoneInput(normalizedParentPhone)) {
      setError('يرجى إدخال رقم هاتف مصري صحيح لولي الأمر');
      return;
    }
    if (normalizedPhone === normalizedParentPhone) {
      setError('رقم الطالب يجب أن يختلف عن رقم ولي الأمر');
      return;
    }
    if (!formData.birth_date) {
      setError('يرجى اختيار تاريخ الميلاد');
      return;
    }
    if (!formData.governorate) {
      setError('يرجى اختيار المحافظة');
      return;
    }
    if (isSecondaryGradeValue(formData.grade) && !formData.study_track) {
      setError('يرجى اختيار الشعبة للمرحلة الثانوية');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const fullName = [formData.first_name, formData.second_name, formData.third_name].map((item) => item.trim()).filter(Boolean).join(' ');
      const cleanedData = {
        ...formData,
        name: fullName,
        first_name: formData.first_name.trim(),
        second_name: formData.second_name.trim(),
        third_name: formData.third_name.trim(),
        email: formData.email.trim(),
        phone: normalizedPhone,
        parent_phone: normalizedParentPhone,
        study_track: isSecondaryGradeValue(formData.grade) ? formData.study_track : ''
      };
      const { confirmPassword, ...registerData } = cleanedData;
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerData)
      });
      const data = await res.json();
      if (res.ok) onRegisterSuccess(data.token, data.user);
      else setError(data.error || 'فشل إنشاء الحساب');
    } catch {
      setError('حدث خطأ في الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden auth-shell">
      <div className="theme-auth-background absolute inset-0"></div>
      <div className="hero-glow-orb absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-500/16 rounded-full blur-3xl -ml-48 -mt-48"></div>
      <div className="hero-glow-orb absolute bottom-0 right-0 w-96 h-96 bg-cyan-400/16 rounded-full blur-3xl -mr-48 -mb-48" style={{ animationDelay: '1.1s' }}></div>
      <div className="hero-glow-orb absolute top-[18%] right-[18%] h-56 w-56 rounded-full bg-violet-400/12 blur-[120px]" style={{ animationDelay: '2s' }}></div>

      <button onClick={onBack} className="absolute top-8 right-8 p-3 text-slate-200 hover:text-white transition-all hover:rotate-90 border border-white/10 rounded-2xl bg-white/5">
        <X size={32} />
      </button>

      <Card as={motion.div} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="auth-card-shell w-full max-w-4xl p-6 md:p-10 rounded-[2rem] md:rounded-[2.5rem] overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_34%),linear-gradient(180deg,transparent,rgba(255,255,255,0.03))]" />
        <div className="text-center mb-8 md:mb-10 relative z-10">
          <div className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 rounded-[1.4rem] md:rounded-[1.8rem] flex items-center justify-center text-white text-3xl md:text-4xl font-black mx-auto mb-4 md:mb-6 shadow-[0_18px_45px_rgba(37,99,235,.28)] ring-1 ring-white/20">ر</div>
          <h2 className="text-2xl md:text-3xl font-black text-white">إنشاء حساب جديد</h2>
          <p className="text-sm md:text-base text-slate-300 font-bold mt-2">انضم لأسرة الدكتور في اللغة العربية وابدأ رحلة التفوق</p>
        </div>

        <form onSubmit={handleSubmit} className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">الاسم الأول</label><Input type="text" value={formData.first_name} onChange={e => setFormData({ ...formData, first_name: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="الاسم الأول" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">الاسم الثاني</label><Input type="text" value={formData.second_name} onChange={e => setFormData({ ...formData, second_name: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="الاسم الثاني" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">الاسم الثالث</label><Input type="text" value={formData.third_name} onChange={e => setFormData({ ...formData, third_name: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="الاسم الثالث" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">البريد الإلكتروني</label><Input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="example@mail.com" dir="ltr" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">رقم الهاتف</label><Input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" maxLength={11} /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">رقم ولي الأمر واتساب</label><Input type="tel" value={formData.parent_phone} onChange={e => setFormData({ ...formData, parent_phone: e.target.value })} className="p-4 font-bold transition-all duration-300" placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" maxLength={11} /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">الصف الدراسي</label><CustomDropdown value={formData.grade} onChange={(value) => setFormData({ ...formData, grade: value, study_track: isSecondaryGradeValue(value) ? formData.study_track : '' })} options={[{ value: '1st_prep', label: 'الصف الأول الإعدادي' }, { value: '2nd_prep', label: 'الصف الثاني الإعدادي' }, { value: '3rd_prep', label: 'الصف الثالث الإعدادي' }, { value: '1st_sec', label: 'الصف الأول الثانوي' }, { value: '2nd_sec', label: 'الصف الثاني الثانوي' }, { value: '3rd_sec', label: 'الصف الثالث الثانوي' }]} placeholder="اختر الصف الدراسي" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">المحافظة</label><CustomDropdown value={formData.governorate} onChange={(value) => setFormData({ ...formData, governorate: value })} options={egyptGovernorateOptions} placeholder="اختر المحافظة" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">تاريخ الميلاد</label><Input type="date" value={formData.birth_date} onChange={e => setFormData({ ...formData, birth_date: e.target.value })} className="p-4 font-bold transition-all duration-300" max={new Date().toISOString().split('T')[0]} /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-100 mr-2">النوع</label><CustomDropdown value={formData.gender} onChange={(value) => setFormData({ ...formData, gender: value })} options={[{ value: 'male', label: 'ذكر' }, { value: 'female', label: 'أنثى' }]} placeholder="اختر النوع" /></div>
          {isSecondaryGradeValue(formData.grade) ? <div className="space-y-2 md:col-span-2"><label className="block text-sm font-black text-slate-100 mr-2">الشعبة</label><CustomDropdown value={formData.study_track} onChange={(value) => setFormData({ ...formData, study_track: value })} options={secondaryTrackOptions} placeholder="اختر الشعبة" /></div> : null}

          <PasswordField
            className="md:col-span-2"
            label="كلمة المرور"
            value={formData.password}
            onChange={(value) => setFormData({ ...formData, password: value })}
            placeholder="اكتب كلمة مرور قوية"
            autoComplete="new-password"
            showStrength
            helperText="يُفضّل استخدام حروف وأرقام وعدم مشاركة كلمة المرور مع أي شخص."
          />
          <div className="md:col-span-2 space-y-3">
            <PasswordField
              className=""
              label="تأكيد كلمة المرور"
              value={formData.confirmPassword}
              onChange={(value) => setFormData({ ...formData, confirmPassword: value })}
              placeholder="أعد كتابة كلمة المرور"
              autoComplete="new-password"
            />
            {hasStartedConfirmPassword ? (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-black ${passwordsMatch ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-100' : 'border-rose-400/30 bg-rose-500/12 text-rose-100'}`}
              >
                {passwordsMatch ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                <span>{passwordsMatch ? 'كلمتا المرور متطابقتان' : 'كلمتا المرور غير متطابقتين'}</span>
              </motion.div>
            ) : null}
          </div>

          {error ? <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="md:col-span-2 p-4 bg-rose-500/12 text-rose-100 rounded-2xl text-sm font-bold text-center border border-rose-400/20">{error}</motion.div> : null}
          <div className="md:col-span-2 auth-panel-soft rounded-2xl px-4 py-4 text-sm font-bold leading-7 text-sky-100">يشترط أن تكون الأسماء صحيحة، ورقم الهاتف مصريًا صحيحًا، وكلمة المرور 8 أحرف على الأقل مع حرف كبير وحرف صغير ورقم.</div>
          <button disabled={loading} className="md:col-span-2 fresh-button w-full py-5 rounded-2xl font-black text-lg transition-all disabled:opacity-50 active:scale-95">{loading ? 'جاري إنشاء الحساب...' : 'إنشاء حساب مجاني'}</button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-slate-300 font-bold">لديك حساب بالفعل؟</p>
          <button onClick={onSwitchToLogin} className="text-sky-300 font-black mt-2 hover:underline">سجل دخولك الآن</button>
        </div>
      </Card>
    </div>
  );
};



const CompactLessonCard = React.memo(({ lesson, onWatch, onTakeExam, setSelectedLessonId, layout = 'grid' }: any) => {
  const { apiFetch } = useAuth();
  const [isSaved, setIsSaved] = useState(!!lesson.is_saved);
  const [isRequesting, setIsRequesting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await apiFetch(`/api/lessons/${lesson.id}/save`, {
      method: 'POST'
    });
    if (res) {
      const data = await res.json();
      if (res.ok) setIsSaved(data.saved);
    }
  };

  const handleRequestCode = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRequesting(true);
    const res = await apiFetch('/api/requests/code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson_id: lesson.id })
    });
    if (res && res.ok) {
      alert('تم إرسال طلب الكود بنجاح');
    }
    setIsRequesting(false);
  };

  // GRID LAYOUT
  if (layout === 'grid') {
    return (
      <motion.div whileHover={{ y: -5, rotateX: 2, rotateY: -2 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }} className="h-full [transform-style:preserve-3d]">
        <SurfaceCard className="lesson-3d-card h-full overflow-hidden group flex flex-col">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[1.35rem] border border-white/10 bg-slate-900/70 m-2.5 shadow-[0_18px_40px_rgba(15,23,42,0.35)]">
            {lesson.image_url && !imageFailed ? (
              <img src={lesson.image_url} alt={lesson.title} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" onError={() => setImageFailed(true)} />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.28),transparent_55%),linear-gradient(180deg,rgba(15,23,42,0.95),rgba(15,23,42,0.82))]">
                <Video className="text-sky-200" size={42} />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/25 to-transparent" />
            <div className="absolute top-3 left-3 flex items-center gap-2">
              <button onClick={handleSave} className={`h-11 w-11 rounded-2xl border backdrop-blur-md transition-all ${isSaved ? 'border-rose-400/40 bg-rose-500 text-white shadow-lg shadow-rose-500/30' : 'border-white/20 bg-slate-950/55 text-slate-100 hover:border-rose-300/40 hover:text-rose-200'}`} aria-label="حفظ">
                <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} className="mx-auto" />
              </button>
              <InfoBadge tone="primary" icon={Sparkles}>{getGradeLabel(lesson.grade)}</InfoBadge>
              <InfoBadge tone="secondary" icon={BookOpen}>{lesson.category || 'نحو'}</InfoBadge>
            </div>
            <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-black text-sky-200/90">{lesson.course_name || 'درس مباشر'}</p>
                <h3 className="text-base font-black text-white leading-tight line-clamp-2 mt-1">{lesson.title}</h3>
              </div>
              {lesson.exam_id ? <div className="h-11 w-11 rounded-2xl bg-white/10 border border-white/10 text-white flex items-center justify-center"><FileText size={18} /></div> : null}
            </div>
          </div>

          <div className="px-3.5 pb-3.5 pt-0.5 flex-1 flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <LessonStatusBadges lesson={lesson} />
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-700">{lesson.category || 'نحو'}</span>
              <p className="text-xs font-black text-amber-200/90">القسم: {lesson.category || 'نحو'}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3">
                <p className="text-[11px] font-black text-slate-400">الحالة</p>
                <p className="text-sm font-black text-white mt-1">{lesson.is_completed ? 'مكتمل' : lesson.progress_percent > 0 ? 'قيد المتابعة' : 'جديد'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3">
                <p className="text-[11px] font-black text-slate-400">التقدم</p>
                <p className="text-sm font-black text-white mt-1">{lesson.progress_percent || 0}%</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3">
                <p className="text-[11px] font-black text-slate-400">المرفقات</p>
                <p className="text-sm font-black text-white mt-1">{Array.isArray(lesson.attachments) ? lesson.attachments.length : 0}</p>
              </div>
            </div>
            <p className="text-sm leading-7 text-slate-300 line-clamp-2 min-h-[3.5rem]">{lesson.description || 'شرح منظم مع مرفقات واختبار مرتبط داخل نفس المسار التعليمي.'}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <PrimaryButton onClick={() => lesson.can_access ? onWatch(lesson) : alert(lesson.access_reason || 'غير متاح')} variant="primary" className="flex-1 min-w-[120px] py-2.5 text-sm">
                {lesson.can_access ? (lesson.progress_percent > 0 ? 'استكمال الدرس' : 'ابدأ المشاهدة') : 'مغلق الآن'}
              </PrimaryButton>
              <PrimaryButton onClick={() => setSelectedLessonId?.(lesson.id)} variant="ghost" className="py-2.5 px-3 text-sm">التفاصيل</PrimaryButton>
              {lesson.exam_id ? <PrimaryButton onClick={() => onTakeExam?.(lesson.exam_id)} variant="secondary" className="py-2.5 px-3 text-sm">الاختبار</PrimaryButton> : null}
              {!lesson.can_access && lesson.type === 'code' ? <PrimaryButton onClick={handleRequestCode} variant="neutral" className="py-2.5 px-3 text-sm" disabled={isRequesting}>{isRequesting ? 'جارٍ الطلب...' : 'اطلب كود'}</PrimaryButton> : null}
            </div>
          </div>
        </SurfaceCard>
      </motion.div>
    );
  }

  // LIST LAYOUT (horizontal for lessons page - MINIMAL)
  return (
    <motion.div whileHover={{ y: -1.5 }}>
      <SurfaceCard className="p-2.5 md:p-3">
        <div className="flex flex-col md:flex-row gap-2.5 items-start">
          {/* THUMBNAIL - SQUARE */}
          <div className="w-full md:w-32 shrink-0">
            <div className="aspect-square rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
              {lesson.image_url ? <img src={lesson.image_url} alt={lesson.title} className="w-full h-full object-cover" /> : <Video className="text-slate-300" size={32} />}
            </div>
          </div>
          
          {/* MINIMAL CONTENT */}
          <div className="flex-1 min-w-0 space-y-1.5">
            {/* TITLE + COURSE BADGE */}
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900 leading-snug line-clamp-2">{lesson.title}</h3>
              <InfoBadge tone="primary" icon={BookOpen} className="shrink-0">{lesson.course_name || 'درس'}</InfoBadge>
            </div>

            {/* STATUS BADGES */}
            <LessonStatusBadges lesson={lesson} />

            {/* 3 KEY INFO ITEMS */}
            <div className="flex flex-wrap gap-1.5 text-[9px] font-bold">
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-1.5 py-0.5 text-slate-600">
                صف: {getGradeLabel(lesson.grade)}
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-1.5 py-0.5 text-slate-600">
                {lesson.exam_id ? '📋 اختبار' : ''}{Array.isArray(lesson.attachments) && lesson.attachments.length > 0 ? `📎 ${lesson.attachments.length} ملفات` : ''}
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-lg px-1.5 py-0.5 text-slate-600">
                {lesson.is_completed ? '✓ مكتمل' : (lesson.progress_percent || 0) > 0 ? `${lesson.progress_percent}% جاري` : 'جديد'}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <PrimaryButton onClick={() => lesson.can_access ? onWatch(lesson) : alert(lesson.access_reason || 'غير متاح')} variant="primary" className="py-1 text-xs h-auto white-space-nowrap">
                {lesson.can_access ? ((lesson.progress_percent || 0) > 0 ? 'استكمال' : 'ابدأ') : 'مغلق'}
              </PrimaryButton>
              <PrimaryButton onClick={() => setSelectedLessonId?.(lesson.id)} variant="neutral" className="py-1 text-xs h-auto">تفاصيل</PrimaryButton>
              {lesson.exam_id && <PrimaryButton onClick={() => onTakeExam?.(lesson.exam_id)} variant="ghost" className="py-1 text-xs h-auto">اختبار</PrimaryButton>}
            </div>
          </div>
        </div>
      </SurfaceCard>
    </motion.div>
  );
});

const LessonCard = React.memo(({ lesson, onWatch, onTakeExam, onViewDetails }: any) => (
  <CompactLessonCard lesson={lesson} onWatch={onWatch} onTakeExam={onTakeExam} setSelectedLessonId={onViewDetails} layout="grid" />
));

const Lessons = ({ onWatch, onTakeExam, searchQuery }: any) => {
  const [lessons, setLessons] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [accessFilter, setAccessFilter] = useState('');
  const [contentFilter, setContentFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [lessonCourseFilter, setLessonCourseFilter] = useState<number | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const { apiFetch, user } = useAuth();
  const activeTermMode = useActiveTermMode(true);
  const termOptions = getAvailableTermOptions(activeTermMode, { includeAll: true });

  useEffect(() => {
    const fetchData = async () => {
      const [lessonsRes, coursesRes, examsRes] = await Promise.all([
        apiFetch(`/api/lessons?grade=${user?.grade || ''}`),
        apiFetch(`/api/courses?grade=${user?.grade || ''}`),
        apiFetch(`/api/exams?grade=${user?.grade || ''}`),
      ]);

      if (lessonsRes) {
        const lessonsData = await lessonsRes.json();
        if (Array.isArray(lessonsData)) setLessons(lessonsData);
      }
      if (coursesRes) {
        const coursesData = await coursesRes.json();
        if (Array.isArray(coursesData)) setCourses(coursesData);
      }
      if (examsRes) {
        const examsData = await examsRes.json();
        if (Array.isArray(examsData)) setExams(examsData);
      }
    };

    fetchData();
  }, [apiFetch, user?.grade]);

  const normalizedQuery = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

  const courseNameMap = useMemo(
    () => new Map(courses.map((course: any) => [course.id, String(course.name || '').toLowerCase()])),
    [courses]
  );

  const termAwareLessons = useMemo(
    () => lessons.filter((lesson) => isItemVisibleForActiveTerm(lesson.term_scope, activeTermMode)),
    [lessons, activeTermMode]
  );

  const filteredLessons = useMemo(() => termAwareLessons.filter((lesson) => {
    const lessonTitle = String(lesson.title || '').toLowerCase();
    const lessonDescription = String(lesson.description || '').toLowerCase();
    const lessonCourseName = String(lesson.course_id ? (courseNameMap.get(lesson.course_id) || String(lesson.course_name || '').toLowerCase()) : '');

    const matchesSearch = !normalizedQuery
      || lessonTitle.includes(normalizedQuery)
      || lessonDescription.includes(normalizedQuery)
      || lessonCourseName.includes(normalizedQuery);

    const matchesType = !typeFilter || lesson.type === typeFilter;
    const matchesAccess = accessFilter === '' ? true : accessFilter === 'open' ? lesson.can_access : !lesson.can_access;
    const matchesCourseFilter = !lessonCourseFilter || lesson.course_id === lessonCourseFilter;
    const matchesTerm = !termFilter || String(lesson.term_scope || 'term_1') === termFilter;
    const matchesCategory = !categoryFilter || String(lesson.category || 'نحو') === categoryFilter;

    return matchesSearch && matchesType && matchesAccess && matchesCourseFilter && matchesTerm && matchesCategory;
  }), [termAwareLessons, courseNameMap, normalizedQuery, typeFilter, accessFilter, lessonCourseFilter, termFilter, categoryFilter]);

  const visibleCourses = useMemo(() => courses
    .map((course: any) => {
      const courseLessons = filteredLessons.filter((lesson) => lesson.course_id === course.id);
      const progressAverage = courseLessons.length > 0 ? Math.round(courseLessons.reduce((sum: number, lesson: any) => sum + (lesson.progress_percent || 0), 0) / courseLessons.length) : 0;
      return {
        ...course,
        thumbnail: course.image_url || courseLessons.find((lesson: any) => lesson.image_url)?.image_url || '',
        lessons: courseLessons,
        openCount: courseLessons.filter((lesson) => lesson.can_access).length,
        completedCount: courseLessons.filter((lesson) => lesson.is_completed).length,
        examCount: courseLessons.filter((lesson) => lesson.exam_id).length,
        progressAverage
      };
    })
    .filter((course: any) => course.lessons.length > 0), [courses, filteredLessons]);

  const standaloneLessons = useMemo(() => filteredLessons.filter((lesson) => !lesson.course_id), [filteredLessons]);

  const selectedCourse = useMemo(
    () => visibleCourses.find((course: any) => course.id === selectedCourseId) || courses.find((course: any) => course.id === selectedCourseId) || null,
    [visibleCourses, courses, selectedCourseId]
  );

  const selectedLesson = useMemo(
    () => filteredLessons.find((lesson) => lesson.id === selectedLessonId) || termAwareLessons.find((lesson) => lesson.id === selectedLessonId) || null,
    [filteredLessons, termAwareLessons, selectedLessonId]
  );

  const linkedExam = useMemo(
    () => selectedLesson?.exam_id ? exams.find((exam: any) => exam.id === selectedLesson.exam_id) : null,
    [exams, selectedLesson]
  );

  const selectedLessonAttachments = useMemo(
    () => Array.isArray(selectedLesson?.attachments) ? selectedLesson.attachments : [],
    [selectedLesson]
  );

  const selectedLessonCollection = useMemo(
    () => selectedLesson?.course_id ? termAwareLessons.filter((lesson) => lesson.course_id === selectedLesson.course_id) : termAwareLessons.filter((lesson) => !lesson.course_id),
    [selectedLesson, termAwareLessons]
  );

  const selectedLessonIndex = useMemo(
    () => selectedLesson ? selectedLessonCollection.findIndex((lesson) => lesson.id === selectedLesson.id) : -1,
    [selectedLessonCollection, selectedLesson]
  );

  const previousLesson = selectedLessonIndex > 0 ? selectedLessonCollection[selectedLessonIndex - 1] : null;
  const nextLesson = selectedLessonIndex >= 0 && selectedLessonIndex < selectedLessonCollection.length - 1 ? selectedLessonCollection[selectedLessonIndex + 1] : null;
  const relatedLessons = useMemo(
    () => selectedLesson ? selectedLessonCollection.filter((lesson) => lesson.id !== selectedLesson.id).slice(0, 3) : [],
    [selectedLesson, selectedLessonCollection]
  );

  const lessonSummary = useMemo(() => {
    const totalAttachments = filteredLessons.reduce((sum: number, lesson: any) => sum + (Array.isArray(lesson.attachments) ? lesson.attachments.length : 0), 0);
    const completedLessons = filteredLessons.filter((lesson) => lesson.is_completed).length;
    const inProgressLessons = filteredLessons.filter((lesson) => (lesson.progress_percent || 0) > 0 && !lesson.is_completed).length;
    const accessibleLessons = filteredLessons.filter((lesson) => lesson.can_access);
    const generalProgress = accessibleLessons.length > 0 ? Math.round(accessibleLessons.reduce((sum: number, lesson: any) => sum + (lesson.progress_percent || 0), 0) / accessibleLessons.length) : 0;

    return {
      totalAttachments,
      completedLessons,
      inProgressLessons,
      generalProgress
    };
  }, [filteredLessons]);

  const { totalAttachments, completedLessons, inProgressLessons, generalProgress } = lessonSummary;

  useEffect(() => {
    if (selectedCourseId && !courses.some((course: any) => course.id === selectedCourseId)) setSelectedCourseId(null);
  }, [selectedCourseId, courses]);

  useEffect(() => {
    if (selectedLessonId && !lessons.some((lesson: any) => lesson.id === selectedLessonId)) setSelectedLessonId(null);
  }, [selectedLessonId, lessons]);

  useEffect(() => {
    const handler = (event: any) => {
      const lessonId = Number(event?.detail?.lessonId || 0);
      if (!lessonId) return;
      setSelectedLessonId(lessonId);
      setSelectedCourseId(null);
      setLessonCourseFilter(null);
      window.setTimeout(() => {
        document.getElementById('lesson-details-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    };
    window.addEventListener('openLessonDetails', handler as EventListener);
    return () => window.removeEventListener('openLessonDetails', handler as EventListener);
  }, []);

  const resetView = () => {
    setSelectedCourseId(null);
    setSelectedLessonId(null);
    setContentFilter('all');
    setLessonCourseFilter(null);
  };

  const resetFilters = () => {
    setTypeFilter('');
    setAccessFilter('');
    resetView();
  };

  const renderLessonListCard = (lesson: any) => (
    <CompactLessonCard key={lesson.id} lesson={lesson} onWatch={onWatch} onTakeExam={onTakeExam} setSelectedLessonId={setSelectedLessonId} layout="list" />
  );

  if (selectedLesson) {
    const examStatusTone = linkedExam?.already_taken ? 'success' : linkedExam?.can_take ? 'violet' : 'warning';
    const examStatusLabel = linkedExam?.already_taken ? 'تم الحل' : linkedExam?.can_take ? 'ابدأ الاختبار' : 'غير متاح';

    return (
      <div className="space-y-6 md:space-y-8">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-500">
          <button onClick={resetView} className="text-primary hover:text-blue-700">المكتبة</button>
          <ChevronLeft size={16} />
          {selectedLesson.course_id ? <><button onClick={() => { setSelectedLessonId(null); setSelectedCourseId(selectedLesson.course_id); }} className="text-primary hover:text-blue-700">{selectedLesson.course_name || 'الكورس'}</button><ChevronLeft size={16} /></> : null}
          <span className="text-slate-900">{selectedLesson.title}</span>
        </div>

        <SurfaceCard className="overflow-hidden border-0 shadow-xl bg-gradient-to-l from-slate-950 via-slate-900 to-primary text-white">
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
              <div>
                <p className="text-white/70 font-black mb-2">تفاصيل الدرس</p>
                <h2 className="text-2xl md:text-4xl font-black leading-tight">{selectedLesson.title}</h2>
                <p className="text-white/80 leading-7 mt-3 max-w-3xl">الآن الطالب أمام مسار واضح: شاهد الفيديو، افتح الملفات، ادخل الاختبار، ثم انتقل للدرس السابق أو التالي بدون تشتت.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <InfoBadge tone="primary" icon={BookOpen}>{selectedLesson.course_name || 'درس مباشر'}</InfoBadge>
                <InfoBadge tone="slate">{getTermLabel(selectedLesson.term_scope)}</InfoBadge>
                <InfoBadge tone="secondary">{selectedLesson.category || 'نحو'}</InfoBadge>
                <InfoBadge tone={selectedLesson.can_access ? 'success' : 'warning'} icon={selectedLesson.can_access ? CheckCircle : Lock}>{selectedLesson.can_access ? 'متاح للمشاهدة' : 'الوصول مقفل'}</InfoBadge>
                <InfoBadge tone={examStatusTone} icon={FileText}>{linkedExam ? examStatusLabel : 'بدون اختبار'}</InfoBadge>
              </div>
            </div>
            <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
              <StatCard label="التقدم" value={`${selectedLesson.progress_percent || 0}%`} hint="داخل هذا الدرس" tone="primary" />
              <StatCard label="المرفقات" value={selectedLessonAttachments.length} hint="ملفات متاحة" tone="slate" />
              <StatCard label="الاختبار" value={linkedExam ? 1 : 0} hint={linkedExam ? examStatusLabel : 'غير مربوط'} tone="violet" />
              <StatCard label="الحالة" value={selectedLesson.is_completed ? 'تم' : (selectedLesson.progress_percent || 0) > 0 ? 'جاري' : 'جديد'} hint="وضع الدرس" tone="secondary" />
              <StatCard label="المسار" value={selectedLessonCollection.length} hint="عدد الدروس في نفس المسار" tone="slate" />
            </div>
          </div>
        </SurfaceCard>

        <div className="grid grid-cols-1 xl:grid-cols-[1.15fr,0.85fr] gap-4 md:gap-6">
          <SurfaceCard className="p-6 md:p-8">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-xl md:text-2xl font-black text-slate-900">مشاهدة الدرس</h3>
                <p className="text-slate-500 text-sm font-bold mt-1">فيديو واضح مع انتقال مباشر إلى المشاهدة المحمية.</p>
              </div>
              <InfoBadge tone="success" icon={Play}>{selectedLesson.can_access ? 'جاهز الآن' : 'يتطلب تفعيل'}</InfoBadge>
            </div>
            <div className="aspect-video rounded-[1.75rem] overflow-hidden bg-slate-100 flex items-center justify-center mb-5 border border-slate-100">
              {selectedLesson.image_url ? <img src={selectedLesson.image_url} alt={selectedLesson.title} className="w-full h-full object-cover" /> : <Video className="text-slate-300" size={56} />}
            </div>
            <div className="space-y-4">
              <p className="text-slate-600 leading-8 text-sm md:text-base">{selectedLesson.description || 'سيظهر هنا وصف مختصر يساعد الطالب على فهم محتوى الدرس قبل المشاهدة.'}</p>
              <ProgressBar value={selectedLesson.progress_percent || 0} label="تقدمك داخل هذا الدرس" />
              {!selectedLesson.can_access && selectedLesson.access_reason ? <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700 leading-7">{selectedLesson.access_reason}</div> : null}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PrimaryButton onClick={() => selectedLesson.can_access ? onWatch(selectedLesson) : alert(selectedLesson.access_reason || 'هذا الدرس غير متاح حالياً')}>{selectedLesson.can_access ? ((selectedLesson.progress_percent || 0) > 0 ? 'استكمال المشاهدة' : 'تشغيل الدرس') : 'الوصول غير متاح'}</PrimaryButton>
                <PrimaryButton onClick={() => setSelectedLessonId(null)} variant="ghost">الرجوع إلى قائمة الدروس</PrimaryButton>
              </div>
            </div>
          </SurfaceCard>

          <div className="space-y-4 md:space-y-6">
            <SurfaceCard className="p-5 md:p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-black text-slate-900 text-lg">الاختبار المرتبط</h3>
                  <p className="text-xs text-slate-500 font-bold mt-1">ابدأ أو راجع حالة الاختبار من نفس صفحة الدرس.</p>
                </div>
                <InfoBadge tone={examStatusTone} icon={FileText}>{linkedExam ? examStatusLabel : 'غير موجود'}</InfoBadge>
              </div>
              {linkedExam ? (
                <div className="space-y-4">
                  <div className="rounded-[1.5rem] bg-slate-50 border border-slate-100 p-4">
                    <p className="font-black text-slate-900">{linkedExam.title}</p>
                    <p className="text-sm text-slate-500 leading-7 mt-2">{linkedExam.already_taken ? 'لقد أنهيت هذا الاختبار بالفعل ويمكنك مراجعة نتيجتك من صفحة النتائج.' : linkedExam.can_take ? 'الاختبار متاح الآن ويمكنك الدخول مباشرة.' : linkedExam.lock_reason || 'الاختبار غير متاح حالياً.'}</p>
                  </div>
                  <PrimaryButton onClick={() => linkedExam.can_take ? onTakeExam(linkedExam.id) : linkedExam.already_taken ? alert('تم حل الاختبار بالفعل ويمكنك مراجعة النتيجة من صفحة النتائج.') : alert(linkedExam.lock_reason || 'الاختبار غير متاح الآن')} variant={linkedExam.can_take ? 'secondary' : 'ghost'} className="w-full">{linkedExam.already_taken ? 'تم الحل' : linkedExam.can_take ? 'ابدأ الاختبار الآن' : 'الاختبار غير متاح'}</PrimaryButton>
                </div>
              ) : <EmptyState icon={FileText} title="لا يوجد اختبار مربوط بهذا الدرس" description="عند ربط اختبار بهذا الدرس سيظهر هنا مع حالة واضحة للبدء أو الإنهاء." />}
            </SurfaceCard>

            <SurfaceCard className="p-5 md:p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-black text-slate-900 text-lg">ملفات الدرس</h3>
                  <p className="text-xs text-slate-500 font-bold mt-1">قسم واضح للمرفقات والـ PDF داخل صفحة الدرس.</p>
                </div>
                <InfoBadge tone={selectedLessonAttachments.length > 0 ? 'primary' : 'slate'} icon={Download}>{selectedLessonAttachments.length} ملف</InfoBadge>
              </div>
              {selectedLessonAttachments.length > 0 ? (
                <div className="space-y-3">
                  {selectedLessonAttachments.map((file: any, index: number) => {
                    const isPdf = String(file?.url || '').toLowerCase().includes('.pdf') || String(file?.name || '').toLowerCase().includes('.pdf');
                    return (
                      <div key={`${file.url}-${index}`} className="rounded-[1.5rem] border border-slate-100 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-black text-slate-900 truncate">{file.name || `ملف ${index + 1}`}</p>
                          <p className="text-xs text-slate-500 font-bold mt-1">{isPdf ? 'ملف PDF' : 'مرفق إضافي'} جاهز للفتح أو التحميل</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a href={file.url} target="_blank" rel="noreferrer" className="px-4 py-2.5 rounded-xl bg-primary text-white font-black hover:bg-blue-700 transition-colors inline-flex items-center gap-2"><FileText size={16} /> فتح</a>
                          <a href={file.url} target="_blank" rel="noreferrer" download className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-black hover:bg-slate-50 transition-colors inline-flex items-center gap-2"><Download size={16} /> تحميل</a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : <EmptyState icon={Download} title="لا توجد ملفات لهذا الدرس" description="عند رفع ملفات أو مذكرات سيجدها الطالب هنا بشكل مستقل وواضح." />}
            </SurfaceCard>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[0.85fr,1.15fr] gap-4 md:gap-6">
          <SurfaceCard className="p-5 md:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-black text-slate-900 text-lg">التنقل داخل المسار</h3>
                <p className="text-xs text-slate-500 font-bold mt-1">انتقل للدرس السابق أو التالي مباشرة.</p>
              </div>
              <InfoBadge tone="primary" icon={BookOpen}>{selectedLessonCollection.length} درس</InfoBadge>
            </div>
            <div className="space-y-3">
              <button disabled={!previousLesson} onClick={() => previousLesson && setSelectedLessonId(previousLesson.id)} className={`w-full text-right rounded-[1.5rem] border p-4 transition-all ${previousLesson ? 'border-slate-100 bg-slate-50 hover:border-primary/20 hover:bg-primary/5' : 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'}`}><div className="flex items-center justify-between gap-3"><div><div className="text-xs font-black text-slate-400 mb-1">الدرس السابق</div><div className="font-black text-slate-900">{previousLesson?.title || 'لا يوجد درس سابق'}</div></div><ChevronRight size={18} className="text-slate-400" /></div></button>
              <button disabled={!nextLesson} onClick={() => nextLesson && setSelectedLessonId(nextLesson.id)} className={`w-full text-right rounded-[1.5rem] border p-4 transition-all ${nextLesson ? 'border-slate-100 bg-slate-50 hover:border-primary/20 hover:bg-primary/5' : 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'}`}><div className="flex items-center justify-between gap-3"><div><div className="text-xs font-black text-slate-400 mb-1">الدرس التالي</div><div className="font-black text-slate-900">{nextLesson?.title || 'لا يوجد درس تالي'}</div></div><ChevronLeft size={18} className="text-slate-400" /></div></button>
            </div>
          </SurfaceCard>

          <SurfaceCard className="p-5 md:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-black text-slate-900 text-lg">دروس مرتبطة</h3>
                <p className="text-xs text-slate-500 font-bold mt-1">اقتراحات سريعة من نفس المسار.</p>
              </div>
              <InfoBadge tone="slate" icon={Play}>{relatedLessons.length} دروس</InfoBadge>
            </div>
            {relatedLessons.length > 0 ? (
              <div className="space-y-3">
                {relatedLessons.map((lesson: any) => (
                  <button key={lesson.id} onClick={() => setSelectedLessonId(lesson.id)} className="w-full text-right rounded-[1.5rem] border border-slate-100 bg-slate-50 p-4 hover:border-primary/20 hover:bg-primary/5 transition-colors"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="font-black text-slate-900 truncate">{lesson.title}</p><p className="text-xs text-slate-500 font-bold mt-1">{lesson.can_access ? 'متاح الآن' : lesson.access_reason || 'غير متاح حالياً'}</p></div><div className="shrink-0 px-3 py-1 rounded-full text-[11px] font-black bg-white border border-slate-200 text-slate-600">{lesson.progress_percent || 0}%</div></div></button>
                ))}
              </div>
            ) : <EmptyState icon={BookOpen} title="لا توجد دروس أخرى في هذا المسار" description="عند إضافة المزيد من الدروس سيظهر التنقل هنا تلقائياً." />}
          </SurfaceCard>
        </div>
      </div>
    );
  }

  if (selectedCourse) {
    const courseLessons = lessons.filter((lesson: any) => lesson.course_id === selectedCourse.id);
    const courseExamCount = courseLessons.filter((lesson: any) => lesson.exam_id).length;
    const courseCompletedCount = courseLessons.filter((lesson: any) => lesson.is_completed).length;
    const courseOpenCount = courseLessons.filter((lesson: any) => lesson.can_access).length;
    const courseProgress = courseLessons.length > 0 ? Math.round(courseLessons.reduce((sum: number, lesson: any) => sum + (lesson.progress_percent || 0), 0) / courseLessons.length) : 0;

    return (
      <div className="space-y-6 md:space-y-8">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-500"><button onClick={resetView} className="text-primary hover:text-blue-700">المكتبة</button><ChevronLeft size={16} /><span className="text-slate-900">{selectedCourse.name}</span></div>
        <SurfaceCard className="p-6 md:p-8 bg-gradient-to-l from-slate-950 via-primary to-sky-700 text-white border-0 shadow-xl animated-surface">
          <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
            <div className="flex-1">
              <p className="text-white/75 font-black mb-2">صفحة الكورس</p>
              <h2 className="text-2xl md:text-4xl font-black">{selectedCourse.name}</h2>
              <p className="text-white/85 leading-7 mt-3 max-w-3xl">محطة واضحة قبل الدخول للدروس: صورة خاصة بالكورس، الدروس، الاختبارات، ونسبة التقدم في واجهة أكثر حداثة.</p>
            </div>
            <div className="w-full xl:w-72 rounded-[1.75rem] overflow-hidden bg-white/10 border border-white/10 min-h-[170px]">
              {selectedCourse.thumbnail ? <img src={selectedCourse.thumbnail} alt={selectedCourse.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-white/70"><BookOpen size={52} /></div>}
            </div>
            <div className="w-full xl:w-[360px] rounded-[1.75rem] bg-white/10 border border-white/10 p-4">
              <div className="flex items-center justify-between text-sm font-black text-white/80 mb-2"><span>نسبة إكمال الكورس</span><span>{courseProgress}%</span></div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden"><div className="h-full bg-white rounded-full" style={{ width: `${courseProgress}%` }} /></div>
            </div>
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mt-6">
            <StatCard label="عدد الدروس" value={courseLessons.length} hint="داخل هذا الكورس" tone="primary" />
            <StatCard label="الاختبارات" value={courseExamCount} hint="مرتبطة بدروس الكورس" tone="violet" />
            <StatCard label="المكتمل" value={courseCompletedCount} hint="تمت مشاهدته" tone="secondary" />
            <StatCard label="المتاح الآن" value={courseOpenCount} hint="جاهز للدخول" tone="slate" />
          </div>
          <div className="mt-5"><PrimaryButton onClick={() => { const targetLesson = courseLessons.find((lesson: any) => lesson.can_access && !lesson.is_completed) || courseLessons.find((lesson: any) => lesson.can_access) || courseLessons[0]; if (targetLesson) setSelectedLessonId(targetLesson.id); }} className="bg-white text-primary hover:bg-slate-100">استكمال التعلم</PrimaryButton></div>
        </SurfaceCard>
        {courseLessons.length > 0 ? <div className="space-y-3">{courseLessons.map((lesson: any) => renderLessonListCard(lesson))}</div> : <EmptyState icon={BookOpen} title="لا توجد دروس داخل هذا الكورس حالياً" description="عند إضافة دروس لهذا الكورس ستظهر هنا بنفس التسلسل والتنظيم." />}
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <SurfaceCard className="p-6 md:p-8">
        <SectionHeader eyebrow="مكتبة الطالب" title="الكورسات ثم الدروس" description="Hierarchy أوضح: ابدأ من الكورس، ثم الدرس، وبعدها صفحة التفاصيل والاختبار. كل حالة أصبحت أوضح على مستوى الإتاحة، المرفقات، الاختبارات، والتقدم." action={searchQuery ? <InfoBadge tone="primary" icon={Search}>نتائج البحث: {searchQuery}</InfoBadge> : null} />
        <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 mt-6">
          <StatCard label="الكورسات" value={visibleCourses.length} hint="بعد تطبيق الفلاتر" tone="primary" />
          <StatCard label="الدروس" value={filteredLessons.length} hint="إجمالي المحتوى الظاهر" tone="slate" />
          <StatCard label="قيد التقدم" value={inProgressLessons} hint="بدأتها ولم تُكملها" tone="secondary" />
          <StatCard label="المكتملة" value={completedLessons} hint="تمت مشاهدتها" tone="violet" />
          <StatCard label="التقدم العام" value={`${generalProgress}%`} hint={`${totalAttachments} مرفق ظاهر الآن`} tone="slate" />
        </div>
      </SurfaceCard>

      <FilterBar typeFilter={typeFilter} setTypeFilter={setTypeFilter} accessFilter={accessFilter} setAccessFilter={setAccessFilter} contentFilter={contentFilter} setContentFilter={setContentFilter} lessonCourseFilter={lessonCourseFilter} setLessonCourseFilter={setLessonCourseFilter} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} visibleCourses={visibleCourses} onReset={resetFilters} />

      {(contentFilter === 'all' || contentFilter === 'courses') && visibleCourses.length > 0 ? (
        <div className="space-y-4">
          <div><h3 className="text-xl md:text-2xl font-black text-slate-900">الكورسات المتاحة</h3><p className="text-slate-500 font-bold text-sm mt-1">كل كورس أصبح محطة واضحة قبل الوصول إلى الدروس.</p></div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 md:gap-3">
            {visibleCourses.map((course: any) => (
              <motion.button whileHover={{ y: -2 }} key={course.id} onClick={() => { setSelectedCourseId(course.id); setSelectedLessonId(null); }} className="text-right">
                <SurfaceCard className="p-3 md:p-3.5 h-full hover:border-primary/20 transition-all animated-surface soft-animated-border">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 mb-2 border border-slate-100">
                    {course.thumbnail ? <img src={course.thumbnail} alt={course.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-primary/50 bg-gradient-to-l from-primary/10 to-sky-100"><BookOpen size={36} /></div>}
                  </div>
                  <div className="flex items-start justify-between gap-2 mb-2"><div><p className="text-[10px] font-black text-primary mb-0.5">كورس</p><h4 className="text-sm md:text-base font-black text-slate-900 mb-0.5 line-clamp-2">{course.name}</h4><p className="text-xs text-slate-500 leading-tight line-clamp-1">انقر لعرض التفاصيل.</p></div><div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"><BookOpen size={18} /></div></div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 mb-2"><StatCard label="دروس" value={course.lessons.length} tone="slate" /><StatCard label="متاح" value={course.openCount} tone="secondary" /><StatCard label="اختبار" value={course.examCount} tone="violet" /><StatCard label="تقدم" value={`${course.progressAverage}%`} tone="primary" /></div>
                  <PrimaryButton variant="ghost" className="w-full animated-button py-1.5 text-xs h-auto">فتح</PrimaryButton>
                </SurfaceCard>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      {(contentFilter === 'all' || contentFilter === 'lessons') && standaloneLessons.length > 0 ? (
        <div className="space-y-4"><div><h3 className="text-xl md:text-2xl font-black text-slate-900">دروس مباشرة</h3><p className="text-slate-500 font-bold text-sm mt-1">هذه الدروس غير مرتبطة بكورس لكنها تحافظ على نفس نظام الكروت والمسافات.</p></div><div className="space-y-3">{standaloneLessons.map((lesson: any) => renderLessonListCard(lesson))}</div></div>
      ) : null}

      {contentFilter === 'lessons' && filteredLessons.length > 0 ? (
        <div className="space-y-4"><div><h3 className="text-xl md:text-2xl font-black text-slate-900">كل الدروس</h3><p className="text-slate-500 font-bold text-sm mt-1">نتائج مصفاة حسب اختياراتك الحالية.</p></div><div className="space-y-3">{filteredLessons.map((lesson: any) => renderLessonListCard(lesson))}</div></div>
      ) : null}

      {((contentFilter === 'all' || contentFilter === 'courses') && visibleCourses.length === 0 && standaloneLessons.length === 0) || (contentFilter === 'lessons' && filteredLessons.length === 0) ? (
        <EmptyState icon={Search} title={searchQuery ? 'لا توجد نتائج مطابقة' : 'لا يوجد محتوى ظاهر حالياً'} description={searchQuery ? 'جرّب تغيير كلمات البحث أو الفلاتر لرؤية دروس وكورسات أكثر.' : 'عند رفع محتوى أو تغيير الفلاتر سيظهر هنا بشكل منظم.'} action={<PrimaryButton onClick={resetFilters} variant="ghost">إعادة ضبط العرض</PrimaryButton>} />
      ) : null}
    </div>
  );
};

const ExamCard = React.memo(({ exam, onTakeExam }: any) => {
  const stateTone = exam.already_taken ? 'success' : exam.can_take ? 'violet' : 'warning';
  const stateLabel = exam.already_taken ? 'تم الحل' : exam.can_take ? 'ابدأ الاختبار' : 'غير متاح';

  return (
    <SurfaceCard className="p-5 md:p-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-black text-xl text-slate-900 mb-2">{exam.title}</h3>
            <p className="text-slate-500 text-sm leading-7">{exam.exam_type === 'comprehensive' ? `امتحان شامل: ${(exam.lesson_titles || []).join(' • ') || 'أكثر من درس'}` : `الدرس: ${exam.lesson_title || 'امتحان عام'}`} • الصف: {getGradeLabel(exam.grade || exam.exam_grade || exam.lesson_grade)} • {getTermLabel(exam.term_scope || exam.lesson_term_scope)}</p>
          </div>
          <InfoBadge tone={stateTone} icon={FileText}>{stateLabel}</InfoBadge>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs font-bold text-slate-500">
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">الوقت: {exam.time_limit} دقيقة</div>
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">الحالة: {stateLabel}</div>
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 col-span-2">المحاولات: {exam.attempts_used || 0} / {exam.attempts_label || exam.attempts_allowed || 1}</div>
        </div>

        {exam.lock_reason ? <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-700">{exam.lock_reason}</div> : null}
        {exam.already_taken ? <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">تم أداء هذا الاختبار مسبقاً ويمكنك مراجعة نتيجتك من صفحة النتائج.</div> : null}

        <PrimaryButton onClick={() => exam.can_take ? onTakeExam(exam.id) : alert(exam.lock_reason || 'الامتحان غير متاح الآن')} variant={exam.can_take ? 'secondary' : 'ghost'} className="w-full">
          {exam.can_take ? 'ابدأ الاختبار' : exam.already_taken ? 'تم الحل' : 'غير متاح'}
        </PrimaryButton>
      </div>
    </SurfaceCard>
  );
});

const Exams = ({ onTakeExam, searchQuery = '' }: any) => {
  const [exams, setExams] = useState<any[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const { apiFetch, user } = useAuth();
  const activeTermMode = useActiveTermMode(true);
  const visibleTermOptions = getAvailableTermOptions(activeTermMode, { includeAll: true });

  useEffect(() => {
    const fetchData = async () => {
      const res = await apiFetch(`/api/exams?grade=${user?.grade || ''}`);
      if (res) {
        const data = await res.json();
        if (Array.isArray(data)) setExams(data);
      }
    };
    fetchData();
  }, [apiFetch, user?.grade]);

  const normalizedExamSearch = useMemo(() => String(searchQuery || '').toLowerCase(), [searchQuery]);

  const termAwareExams = useMemo(
    () => exams.filter((exam: any) => isItemVisibleForActiveTerm(exam.term_scope || exam.lesson_term_scope, activeTermMode)),
    [exams, activeTermMode]
  );

  const filteredExams = useMemo(() => termAwareExams.filter((e:any) => {
    const matchesSearch = !normalizedExamSearch || [e.title, e.lesson_title, ...(Array.isArray(e.lesson_titles) ? e.lesson_titles : [])].join(' ').toLowerCase().includes(normalizedExamSearch);
    const examGrade = String(e.grade || e.exam_grade || e.lesson_grade || '');
    const examTerm = String(e.term_scope || e.lesson_term_scope || 'term_1');
    const matchesGrade = !gradeFilter || examGrade === gradeFilter;
    const matchesType = !examTypeFilter || String(e.exam_type || 'lesson') === examTypeFilter;
    const matchesTerm = !termFilter || examTerm === termFilter;
    return matchesSearch && matchesGrade && matchesType && matchesTerm;
  }), [termAwareExams, normalizedExamSearch, gradeFilter, examTypeFilter, termFilter]);

  return (
    <div className="space-y-6 md:space-y-8">
      <SectionHeader eyebrow="الاختبارات" title={`امتحانات ${getGradeLabel(user?.grade)}`} description="حالة كل اختبار أصبحت أوضح: ابدأ الآن، تم الحل، أو غير متاح." action={searchQuery ? <InfoBadge tone="primary" icon={Search}>{searchQuery}</InfoBadge> : null} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <CustomDropdown value={gradeFilter} onChange={setGradeFilter} options={gradeOptions} placeholder="كل الصفوف" />
        <CustomDropdown value={examTypeFilter} onChange={setExamTypeFilter} options={[{ value: '', label: 'كل الامتحانات' }, { value: 'lesson', label: 'عادي' }, { value: 'comprehensive', label: 'شامل' }]} placeholder="نوع الامتحان" />
        <CustomDropdown value={termFilter} onChange={setTermFilter} options={visibleTermOptions} placeholder="الترم" />
      </div>
      {filteredExams.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-6">
          {filteredExams.map((exam) => (
            <ExamCard key={exam.id} exam={exam} onTakeExam={onTakeExam} />
          ))}
        </div>
      ) : (
        <EmptyState icon={FileText} title="لا توجد امتحانات مطابقة حالياً" description="جرّب تغيير البحث أو انتظر حتى يتم نشر امتحانات جديدة لصفك الدراسي." />
      )}
    </div>
  );
};


const loadImageElement = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('تعذر تحميل قالب الشهادة'));
  image.src = src;
});

const fitFontSize = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, minSize: number, weight = 900) => {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px "Cairo", "Tahoma", Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
};

const renderCertificateCanvas = async (canvas: HTMLCanvasElement, certificate: any, templateUrl: string) => {
  const template = await loadImageElement(normalizePlatformImageUrl(templateUrl) || '/exam-reward-certificate.jpg');
  const width = template.naturalWidth || 1440;
  const height = template.naturalHeight || 1024;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تجهيز الشهادة');

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(template, 0, 0, width, height);

  const frameWidth = Math.max(18, Math.round(width * 0.012));
  const frameGradient = ctx.createLinearGradient(0, 0, width, 0);
  frameGradient.addColorStop(0, '#2563eb');
  frameGradient.addColorStop(0.45, '#2563eb');
  frameGradient.addColorStop(0.55, '#f59e0b');
  frameGradient.addColorStop(1, '#f59e0b');

  ctx.save();
  ctx.lineWidth = frameWidth;
  ctx.strokeStyle = frameGradient;
  ctx.shadowColor = 'rgba(37, 99, 235, 0.2)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeRect(frameWidth / 2, frameWidth / 2, width - frameWidth, height - frameWidth);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  const studentName = String(certificate?.student_name || '').trim() || 'اسم الطالب';
  const certificateSubject = String(certificate?.certificate_subject || '').trim() || 'المادة';
  const rewardLabel = String(certificate?.reward_label || 'مكافأة الامتحان').trim();

  ctx.fillStyle = '#14357b';
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 14;
  const nameFont = fitFontSize(ctx, studentName, 540, 90, 80, 900);
  ctx.font = `900 ${nameFont}px "Cairo", "Tahoma", Arial, sans-serif`;
  ctx.fillText(studentName, 1500, 800);

  ctx.shadowBlur = 10;
  ctx.fillStyle = '#22408a';
  const subjectFont = fitFontSize(ctx, certificateSubject, 220, 80, 70, 800);
  ctx.font = `800 ${subjectFont}px "Cairo", "Tahoma", Arial, sans-serif`;
  ctx.fillText(certificateSubject, 1185, 975);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f4bd3e';
  ctx.font = '800 28px "Cairo", "Tahoma", Arial, sans-serif';
  ctx.fillText(rewardLabel, 1110, 260);
};

const CertificateRewardModal = ({ certificate, onClose, settings }: { certificate: any; onClose: () => void; settings?: any }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const draw = async () => {
      if (!certificate || !canvasRef.current) return;
      setLoading(true);
      setError(null);
      try {
        await renderCertificateCanvas(canvasRef.current, certificate, settings?.certificate_template_url || defaultPlatformSettings.certificate_template_url);
        if (active) setLoading(false);
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'تعذر تجهيز الشهادة');
          setLoading(false);
        }
      }
    };
    draw();
    return () => {
      active = false;
    };
  }, [certificate, settings?.certificate_template_url]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    const safeName = String(certificate?.student_name || 'student').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'student';
    link.href = canvas.toDataURL('image/png');
    link.download = `certificate-${safeName}.png`;
    link.click();
  };

  if (!certificate) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm p-4 sm:p-6" onClick={onClose}>
      <div className="mx-auto flex h-full max-w-6xl items-center justify-center" onClick={(e) => e.stopPropagation()}>
        <motion.div initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="w-full max-h-[95vh] overflow-hidden rounded-[2rem] border border-slate-700/40 bg-slate-950 shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-xl font-black text-slate-100">{certificate.reward_label || 'مكافأة الامتحان'}</h3>
              <p className="mt-1 text-sm font-bold text-slate-400">يمكنك معاينة الشهادة وتحميلها مباشرة.</p>
            </div>
            <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-600/60 text-slate-300 transition hover:bg-slate-800">
              <X size={20} />
            </button>
          </div>
          <div className="max-h-[calc(95vh-96px)] overflow-auto bg-slate-950/95 p-4 sm:p-6">
            <div className="mx-auto max-w-5xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] bg-slate-900/90 px-4 py-3 shadow-sm shadow-slate-900/30">
                <div className="text-right">
                  <p className="text-sm font-black text-slate-100">{certificate.student_name}</p>
                  <p className="text-xs font-bold text-slate-400">{certificate.certificate_subject || 'المادة'}</p>
                </div>
                <button onClick={handleDownload} className="inline-flex items-center gap-2 rounded-2xl bg-secondary px-5 py-3 text-sm font-black text-white shadow-lg shadow-secondary/20 transition hover:scale-[1.02]">
                  <Download size={18} />
                  تحميل الشهادة
                </button>
              </div>
              <div className="overflow-hidden rounded-[1.75rem] bg-slate-900/95 p-3 shadow-xl shadow-blue-900/30 sm:p-5">
                {loading ? <div className="flex min-h-[420px] items-center justify-center text-center text-slate-400 font-black">جارٍ تجهيز الشهادة...</div> : null}
                {error ? <div className="flex min-h-[420px] items-center justify-center text-center text-red-500 font-black">{error}</div> : null}
                <canvas ref={canvasRef} className={`w-full rounded-[1.25rem] ${loading || error ? 'hidden' : 'block'}`} />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>,
    document.body
  );
};

const ExamReviewScreen = ({ reviewData, onClose, actionLabel = 'العودة للدروس', onOpenCertificate }: any) => {
  const totalPoints = reviewData.totalPossible || reviewData.total_possible || 0;
  const percentage = totalPoints ? (reviewData.score / totalPoints) * 100 : 0;
  const statusText = reviewData.status === 'pending_review'
    ? 'تم إرسال إجاباتك وبانتظار مراجعة المدرس'
    : reviewData.status === 'pass'
      ? 'مبروك! لقد نجحت'
      : 'للأسف، لم تجتز الامتحان';
  const reviewItems = reviewData.questionReviews || [];
  const canOpenCertificate = !!reviewData.show_certificates && !!reviewData.certificate_available && !!reviewData.certificate;
  const shouldShowRank = !!reviewData.show_ranking && !!reviewData.leaderboard_rank;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-3xl mx-auto bg-white p-10 rounded-[3rem] shadow-2xl border border-white text-center">
      <div className={`w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl font-black ${reviewData.status === 'pending_review' ? 'bg-amber-100 text-amber-600' : reviewData.status === 'pass' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
        {Math.round(percentage)}%
      </div>
      <h2 className="text-3xl font-black text-slate-900 mb-2">{statusText}</h2>
      <p className="text-slate-500 font-bold mb-3">لقد حصلت على {reviewData.score} من {totalPoints} درجة</p>
      {reviewData.feedback_message ? <div className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700">{reviewData.feedback_message}</div> : null}
      {shouldShowRank ? <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-black text-amber-700">أنت الآن ضمن الأوائل وحصلت على المركز #{reviewData.leaderboard_rank}</div> : null}
      {canOpenCertificate ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 overflow-hidden rounded-[2rem] border border-secondary/20 bg-gradient-to-l from-secondary/15 via-amber-50 to-white p-5 text-right shadow-lg shadow-amber-100/70">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-black text-secondary shadow-sm">
                <Sparkles size={16} />
                المكافأة جاهزة للاستلام
              </div>
              <p className="text-lg font-black text-slate-900">مبروك 🎉 تم تفعيل المكافأة لهذه النتيجة بنجاح.</p>
              <p className="text-sm font-bold text-slate-600">يمكنك فتح الشهادة الآن أو تحميلها مباشرة من الزر التالي.</p>
            </div>
            <button onClick={() => onOpenCertificate?.(reviewData.certificate)} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-secondary to-amber-400 px-6 py-4 text-sm font-black text-white shadow-xl shadow-amber-200 transition hover:scale-[1.02]">
              <Trophy size={18} />
              فتح المكافأة الآن
            </button>
          </div>
        </motion.div>
      ) : <div className="mb-8" />}

      {reviewItems.length > 0 && (
        <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 text-right mb-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div>
              <h3 className="font-black text-xl">مراجعة الأسئلة</h3>
              <span className="text-slate-400 text-sm">تظهر أسفل النتيجة مباشرة مع حالة كل سؤال ودرجته</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-white px-4 py-3 border border-slate-200">
                <p className="text-xs font-bold text-slate-400">عدد الأسئلة</p>
                <p className="text-lg font-black text-slate-900">{reviewItems.length}</p>
              </div>
              <div className="rounded-2xl bg-white px-4 py-3 border border-slate-200">
                <p className="text-xs font-bold text-slate-400">الدرجة النهائية</p>
                <p className="text-lg font-black text-primary">{reviewData.score} / {totalPoints}</p>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            {reviewItems.map((item: any, index: number) => (
              <div key={item.question_id} className="rounded-3xl border border-slate-200 p-4 bg-white text-right">
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-black">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">السؤال {index + 1}</span>
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">{item.earned_points ?? 0} / {item.question_points ?? 0} درجة</span>
                    </div>
                    <p className="font-black text-slate-900">{item.content}</p>
                  </div>
                  <span className={`inline-flex px-3 py-1 rounded-full text-sm font-black ${item.status === 'correct' ? 'bg-green-100 text-green-600' : item.status === 'wrong' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                    {item.status === 'correct' ? 'صحيح' : item.status === 'wrong' ? 'خطأ' : 'قيد المراجعة'}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm text-slate-600">
                  <div className="space-y-1 rounded-2xl bg-slate-50 p-3">
                    <p className="font-black text-slate-900">إجابتك</p>
                    <p className="break-words">{item.student_answer || 'لم تُجب'}</p>
                  </div>
                  <div className="space-y-1 rounded-2xl bg-slate-50 p-3">
                    <p className="font-black text-slate-900">الإجابة الصحيحة</p>
                    <p className="break-words">{item.correct_answer || (item.status === 'pending_review' ? 'سيتم مراجعتها يدوياً' : 'غير متاحة')}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {canOpenCertificate ? (
          <button onClick={() => onOpenCertificate?.(reviewData.certificate)} className="inline-flex items-center gap-2 bg-secondary text-white px-8 py-4 rounded-2xl font-black text-lg shadow-xl shadow-secondary/20 hover:scale-105 transition-transform">
            <Trophy size={20} />
            {reviewData.certificate?.reward_label || 'مكافأة الامتحان'}
          </button>
        ) : null}
        <button onClick={onClose} className="bg-primary text-white px-12 py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-105 transition-transform">{actionLabel}</button>
      </div>
    </motion.div>
  );
};

const ExamTaking = ({ examId, onFinish }: any) => {
  const { settings } = usePublicPlatformData();
  const [exam, setExam] = useState<any>(null);
  const [answers, setAnswers] = useState<any>({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [resultData, setResultData] = useState<any>(null);
  const [activeCertificate, setActiveCertificate] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string>('');
  const { token, apiFetch } = useAuth();

  useEffect(() => {
    apiFetch(`/api/exams/${examId}`)
      .then(async res => {
        if (!res) return;
        const data = await res.json();
        if (!res.ok) {
          setError(data.error);
          return;
        }
        setExam(data);
        setTimeLeft(data.time_limit * 60);
        setStartedAt(new Date().toISOString());
      });
  }, [examId]);

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || showResult) return;
    const timer = setInterval(() => {
      setTimeLeft(v => (v as number) - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, showResult]);

  useEffect(() => {
    if (timeLeft === 0 && !showResult) {
      handleSubmit();
    }
  }, [timeLeft]);

  if (error) return (
    <div className="max-w-xl mx-auto bg-white p-10 rounded-[2.5rem] shadow-2xl text-center">
      <div className="w-20 h-20 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
        <AlertCircle size={40} />
      </div>
      <h2 className="text-2xl font-black text-slate-900 mb-4">{error}</h2>
      <button onClick={onFinish} className="bg-primary text-white px-8 py-3 rounded-xl font-bold">العودة للدروس</button>
    </div>
  );

  if (!exam) return <div className="p-20 text-center font-bold text-slate-400">جاري تحميل الامتحان...</div>;

  const questions = exam.questions;
  const question = questions[currentQuestion];

  const handleAnswer = (val: any) => {
    setAnswers({ ...answers, [question.id]: val });
  };

  const handleSubmit = async () => {
    const res = await apiFetch('/api/exams/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exam_id: examId, answers, started_at: startedAt, duration_seconds: exam?.time_limit ? (exam.time_limit * 60 - (timeLeft || 0)) : 0 })
    });
    if (res) {
      const data = await res.json();
      setResultData(data);
      setShowResult(true);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (showResult) {
    return <>
      <ExamReviewScreen reviewData={resultData} onClose={onFinish} onOpenCertificate={setActiveCertificate} />
      {activeCertificate ? <CertificateRewardModal certificate={activeCertificate} settings={settings} onClose={() => setActiveCertificate(null)} /> : null}
    </>;
  }
  return (
    <div className="max-w-3xl mx-auto bg-white p-6 md:p-10 rounded-[2.5rem] shadow-2xl border border-white relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-2 bg-slate-100">
        <motion.div 
          className="h-full bg-primary" 
          initial={{ width: 0 }} 
          animate={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
        />
      </div>

      <div className="flex justify-between items-center mb-10 mt-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900">{exam.title}</h2>
          <div className="flex items-center gap-2 text-red-500 font-black mt-1">
            <Clock size={18} />
            <span>{formatTime(timeLeft || 0)}</span>
          </div>
        </div>
        <div className="bg-slate-50 px-6 py-3 rounded-2xl border border-slate-100">
          <span className="text-primary font-black text-lg">{currentQuestion + 1}</span>
          <span className="text-slate-300 mx-2">/</span>
          <span className="text-slate-400 font-bold">{questions.length}</span>
        </div>
      </div>

      <div className="mb-10">
        <div className="flex items-center gap-3 mb-6">
          <span className="bg-primary/10 text-primary text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
            {question.type === 'mcq' ? 'سؤال اختياري' : question.type === 'true_false' ? 'صح أم خطأ' : 'سؤال مقالي'}
          </span>
          <span className="text-slate-400 text-sm font-bold">{question.points} نقاط</span>
        </div>
        <p className="text-xl md:text-2xl font-black text-slate-800 mb-8 leading-relaxed">{question.content}</p>
        
        {question.type === 'essay' ? (
          <div className="space-y-3">
            <textarea 
              className="w-full p-6 bg-slate-50 border-2 border-slate-100 rounded-3xl focus:border-primary focus:ring-0 outline-none transition-all font-bold min-h-[220px] text-lg"
              placeholder="اكتب إجابتك هنا بالتفصيل..."
              value={answers[question.id] || ''}
              onChange={(e) => handleAnswer(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
              <span>السؤال المقالي يحتاج مراجعة المدرس بعد التسليم.</span>
              <span>{String(answers[question.id] || '').trim().length} حرف</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {question.options.map((opt: any) => (
              <button
                key={opt.id}
                onClick={() => handleAnswer(opt.id)}
                className={`w-full text-right p-5 rounded-[1.5rem] border-2 transition-all font-bold text-lg flex items-center justify-between group ${answers[question.id] === opt.id ? 'border-primary bg-primary/5 text-primary shadow-lg shadow-primary/5' : 'border-slate-50 bg-slate-50 hover:border-slate-200 text-slate-600'}`}
              >
                <span>{opt.text}</span>
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${answers[question.id] === opt.id ? 'border-primary bg-primary' : 'border-slate-300'}`}>
                  {answers[question.id] === opt.id && <div className="w-2 h-2 bg-white rounded-full" />}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-between items-center pt-6 border-t border-slate-50">
        <button 
          disabled={currentQuestion === 0}
          onClick={() => setCurrentQuestion(v => v - 1)}
          className="px-8 py-4 rounded-2xl font-black text-slate-400 hover:text-slate-600 transition-colors disabled:opacity-0"
        >السابق</button>
        
        {currentQuestion === questions.length - 1 ? (
          <button 
            onClick={handleSubmit} 
            disabled={!answers[question.id]}
            className="px-10 py-4 rounded-2xl font-black bg-secondary text-white shadow-xl shadow-secondary/20 hover:scale-105 transition-transform disabled:opacity-50"
          >إنهاء الامتحان</button>
        ) : (
          <button 
            onClick={() => setCurrentQuestion(v => v + 1)} 
            disabled={!answers[question.id]}
            className="px-10 py-4 rounded-2xl font-black bg-primary text-white shadow-xl shadow-primary/20 hover:scale-105 transition-transform disabled:opacity-50"
          >السؤال التالي</button>
        )}
      </div>
    </div>
  );
};

const getRewardMeta = (resultItem: any) => {
  const rewardEnabled = !!resultItem?.show_certificates;
  const rankingEnabled = !!resultItem?.show_ranking;
  const rank = Number(resultItem?.leaderboard_rank || 0);
  const rewardAvailable = !!resultItem?.certificate_available;
  return {
    rewardEnabled,
    rankingEnabled,
    rank,
    rewardAvailable,
    showRankBadge: rankingEnabled && rank > 0,
    showRewardButton: rewardEnabled && rewardAvailable,
  };
};

const Results = () => {
  const { settings } = usePublicPlatformData();
  const [results, setResults] = useState<any[]>([]);
  const [reviewData, setReviewData] = useState<any>(null);
  const [reviewLoadingId, setReviewLoadingId] = useState<number | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [activeCertificate, setActiveCertificate] = useState<any>(null);
  const { token, apiFetch } = useAuth();

  useEffect(() => {
    apiFetch('/api/results/my')
      .then(res => res?.json())
      .then(data => {
        if (Array.isArray(data)) setResults(data);
      });
  }, []);

  const handleReview = async (resultId: number) => {
    setReviewError(null);
    setReviewLoadingId(resultId);
    try {
      const res = await apiFetch(`/api/results/${resultId}/review`);
      if (!res) {
        setReviewError('تعذر الاتصال بالسيرفر');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'تعذر تحميل المراجعة');
        return;
      }
      setReviewData(data);
    } catch (error: any) {
      setReviewError(error?.message || 'حدث خطأ غير متوقع');
    } finally {
      setReviewLoadingId(null);
    }
  };

  const handleOpenReward = async (resultItem: any) => {
    setReviewError(null);
    if (resultItem?.certificate_available && resultItem?.certificate_preview) {
      setActiveCertificate(resultItem.certificate_preview);
      return;
    }
    setReviewLoadingId(Number(resultItem.id));
    try {
      const res = await apiFetch(`/api/results/${resultItem.id}/review`);
      if (!res) {
        setReviewError('تعذر الاتصال بالسيرفر');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'تعذر تجهيز المكافأة');
        return;
      }
      if (!data.certificate) {
        setReviewError('مكافأة الامتحان غير متاحة لهذه النتيجة حالياً.');
        return;
      }
      setResults((prev) => prev.map((item) => Number(item.id) === Number(resultItem.id) ? { ...item, certificate_preview: data.certificate, certificate_available: true, leaderboard_rank: data.leaderboard_rank, reward_label: data.certificate?.reward_label || item.reward_label } : item));
      setActiveCertificate(data.certificate);
    } catch (error: any) {
      setReviewError(error?.message || 'حدث خطأ غير متوقع');
    } finally {
      setReviewLoadingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="text-3xl font-bold">نتائج الامتحانات</h2>
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-right min-w-[760px]">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="p-4 font-bold">الامتحان</th>
              <th className="p-4 font-bold">الدرجة</th>
              <th className="p-4 font-bold">الحالة</th>
              <th className="p-4 font-bold">التاريخ</th>
              <th className="p-4 font-bold">الإجراء</th>
            </tr>
          </thead>
          <tbody>
            {results.map((res) => {
              const isReviewLoading = reviewLoadingId === Number(res.id);
              const rewardMeta = getRewardMeta(res);
              return (
                <tr key={res.id} className="border-b border-slate-50 align-top">
                  <td className="p-4 font-bold text-slate-900">{res.exam_title}</td>
                  <td className="p-4 text-primary font-bold">{res.score} / {res.total_possible}</td>
                  <td className="p-4">
                    <div className="flex flex-col gap-2">
                      <span className={`inline-flex w-fit px-3 py-1 rounded-full text-xs font-black ${res.status === 'pass' ? 'bg-green-100 text-green-700' : res.status === 'pending_review' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600'}`}>
                        {res.status === 'pass' ? 'ناجح' : res.status === 'pending_review' ? 'بانتظار المراجعة' : 'راسب'}
                      </span>
                      {rewardMeta.showRankBadge ? <span className="text-xs font-black text-amber-700">المركز الحالي: #{rewardMeta.rank}</span> : null}
                      {rewardMeta.showRewardButton ? (
                        <motion.div initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="relative overflow-hidden rounded-2xl border border-secondary/20 bg-gradient-to-l from-secondary/15 via-amber-50 to-white px-3 py-3 text-xs font-black text-secondary shadow-sm">
                          <div className="absolute inset-y-0 left-0 w-16 bg-white/40 blur-2xl" />
                          <div className="relative flex items-center gap-2">
                            <Sparkles size={15} className="shrink-0" />
                            <span>مبروك! المكافأة مفعلة ويمكنك فتحها الآن.</span>
                          </div>
                        </motion.div>
                      ) : rewardMeta.rewardEnabled ? (
                        <span className="text-xs font-bold text-slate-500">المكافأة مفعلة لهذا الامتحان، وتظهر تلقائياً عند تحقق الشروط.</span>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">زر مراجعة الامتحان يفتح مراجعة الأسئلة فقط.</span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-slate-500 text-sm">{new Date(res.completed_at).toLocaleDateString('ar-EG')}</td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReview(res.id)}
                        disabled={!!reviewLoadingId}
                        className="bg-primary/10 text-primary px-4 py-2 rounded-xl font-bold hover:bg-primary hover:text-white transition-colors disabled:opacity-50"
                        title="يفتح مراجعة الامتحان والأسئلة الصحيحة والخاطئة"
                      >
                        {isReviewLoading ? 'جاري التحميل...' : 'مراجعة الامتحان'}
                      </button>
                      {rewardMeta.showRewardButton ? (
                        <button
                          type="button"
                          onClick={() => handleOpenReward(res)}
                          disabled={!!reviewLoadingId}
                          className="inline-flex items-center gap-2 bg-gradient-to-l from-secondary to-amber-400 text-white px-4 py-2 rounded-xl font-black shadow-lg shadow-amber-200 hover:scale-[1.03] transition-all disabled:opacity-50"
                          title="يفتح شهادة المكافأة للعرض أو التحميل"
                        >
                          <Sparkles size={16} />
                          {isReviewLoading ? 'جاري التجهيز...' : 'استلام المكافأة'}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {reviewError && (
        <div className="text-red-500 font-bold">{reviewError}</div>
      )}
      {reviewData && (
        <div className="pt-8">
          <ExamReviewScreen reviewData={reviewData} onClose={() => setReviewData(null)} actionLabel="إغلاق المراجعة" onOpenCertificate={setActiveCertificate} />
        </div>
      )}
      {activeCertificate ? <CertificateRewardModal certificate={activeCertificate} settings={settings} onClose={() => setActiveCertificate(null)} /> : null}
    </div>
  );
};


const ExamReports = () => {
  const { apiFetch } = useAuth();
  const [exams, setExams] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [examFilter, setExamFilter] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [resultsLoading, setResultsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/exams');
        const data = res ? await res.json() : [];
        if (cancelled) return;
        const normalized = Array.isArray(data) ? data : [];
        setExams(normalized);
        const latestId = normalized[0]?.id;
        if (latestId) {
          setExamFilter('latest');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiFetch]);

  const visibleExams = exams.filter((exam: any) => {
    const matchesGrade = !gradeFilter || String(exam.grade || exam.exam_grade || exam.lesson_grade || '') === gradeFilter;
    const matchesCategory = !categoryFilter || String(exam.category || exam.exam_category || 'نحو') === categoryFilter;
    return matchesGrade && matchesCategory;
  });
  const selectedExam = examFilter === 'latest'
    ? visibleExams[0] || null
    : visibleExams.find((exam: any) => String(exam.id) === String(examFilter)) || null;

  useEffect(() => {
    let cancelled = false;
    if (!selectedExam?.id) {
      setResults([]);
      return;
    }
    (async () => {
      setResultsLoading(true);
      try {
        const res = await apiFetch(`/api/admin/exams/${selectedExam.id}/results`);
        const data = res ? await res.json() : [];
        if (!cancelled) setResults(Array.isArray(data) ? data : []);
      } finally {
        if (!cancelled) setResultsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [apiFetch, selectedExam?.id]);

  const filteredResults = results.filter((item: any) => {
    const matchesGrade = !gradeFilter || String(item.student_grade || '') === gradeFilter;
    const matchesCategory = !categoryFilter || String(item.exam_category || selectedExam?.category || selectedExam?.exam_category || 'نحو') === categoryFilter;
    return matchesGrade && matchesCategory;
  });
  const reportStats = {
    exams: visibleExams.length,
    students: filteredResults.length,
    avg: filteredResults.length ? Math.round(filteredResults.reduce((sum: number, item: any) => sum + Number(item.score || 0), 0) / filteredResults.length) : 0
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="لوحة سريعة"
        title="تقارير الامتحان"
        description="اطلع بسرعة على أسماء الطلاب الذين أدوا الامتحان ودرجاتهم، مع فلترة حسب الصف والقسم واختيار آخر امتحان أو أي امتحان آخر."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="الامتحانات الظاهرة" value={reportStats.exams} hint="بحسب فلتر الصف الحالي" tone="violet" />
        <StatCard label="الطلاب في التقرير" value={reportStats.students} hint="عدد من أدوا الامتحان المختار" tone="primary" />
        <StatCard label="متوسط الدرجات" value={reportStats.avg} hint="متوسط تقريبي سريع" tone="secondary" />
      </div>

      <SurfaceCard className="p-5 md:p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-black text-slate-200">الصف</label>
            <CustomDropdown
              value={gradeFilter}
              onChange={setGradeFilter}
              options={gradeOptions}
              placeholder="اختر الصف"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-black text-slate-200">القسم</label>
            <CustomDropdown
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={LESSON_CATEGORY_OPTIONS}
              placeholder="اختر القسم"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-black text-slate-200">الامتحان</label>
            <CustomDropdown
              value={examFilter}
              onChange={setExamFilter}
              options={[
                { value: 'latest', label: visibleExams[0] ? `آخر امتحان • ${visibleExams[0].title}` : 'آخر امتحان' },
                ...visibleExams.map((exam: any) => ({ value: String(exam.id), label: `${exam.title} • ${getGradeLabel(exam.grade || exam.exam_grade || exam.lesson_grade || '')}` }))
              ]}
              placeholder="اختر الامتحان"
              disabled={!visibleExams.length}
            />
          </div>
        </div>

        {selectedExam ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <InfoBadge tone="violet" icon={FileText}>{selectedExam.title}</InfoBadge>
            <InfoBadge tone="primary" icon={Users}>{getGradeLabel(selectedExam.grade || selectedExam.exam_grade || selectedExam.lesson_grade || '')}</InfoBadge>
            <InfoBadge tone="secondary" icon={BookOpen}>{selectedExam.category || selectedExam.exam_category || 'نحو'}</InfoBadge>
            <InfoBadge tone="slate" icon={Clock}>{selectedExam.time_limit || 0} دقيقة</InfoBadge>
          </div>
        ) : null}
      </SurfaceCard>

      {loading ? (
        <EmptyState icon={Clock} title="جاري تحميل التقارير" description="يتم تجهيز قائمة الامتحانات والنتائج الآن." />
      ) : !visibleExams.length ? (
        <EmptyState icon={FileText} title="لا توجد امتحانات" description="لم يتم العثور على امتحانات مطابقة للصف المحدد." />
      ) : (
        <SurfaceCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right">
              <thead className="bg-white/5 border-b border-white/10 text-slate-200">
                <tr>
                  <th className="p-4 font-black">#</th>
                  <th className="p-4 font-black">اسم الطالب</th>
                  <th className="p-4 font-black">الصف</th>
                  <th className="p-4 font-black">القسم</th>
                  <th className="p-4 font-black">الدرجة</th>
                  <th className="p-4 font-black">الحالة</th>
                  <th className="p-4 font-black">التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {resultsLoading ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-300 font-bold">جاري تحميل نتائج الامتحان...</td>
                  </tr>
                ) : filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-300 font-bold">لا يوجد طلاب أدوا هذا الامتحان حتى الآن.</td>
                  </tr>
                ) : (
                  filteredResults.map((item: any, index: number) => (
                    <tr key={item.id || `${item.user_id}-${index}`} className="border-b border-white/5 text-slate-100">
                      <td className="p-4 font-bold text-slate-300">{index + 1}</td>
                      <td className="p-4 font-black">{item.student_name}</td>
                      <td className="p-4 text-slate-300">{getGradeLabel(item.student_grade)}</td>
                      <td className="p-4 text-slate-300">{item.exam_category || selectedExam?.category || selectedExam?.exam_category || 'نحو'}</td>
                      <td className="p-4 font-black text-sky-200">{item.score ?? 0} / {item.total_possible ?? 0}</td>
                      <td className="p-4">
                        <InfoBadge tone={item.status === 'pass' ? 'success' : item.status === 'pending_review' ? 'warning' : 'danger'}>
                          {item.status === 'pass' ? 'ناجح' : item.status === 'pending_review' ? 'بانتظار المراجعة' : 'راسب'}
                        </InfoBadge>
                      </td>
                      <td className="p-4 text-sm text-slate-300">{item.completed_at ? new Date(item.completed_at).toLocaleDateString('ar-EG') : '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
};

const Codes = () => {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const { apiFetch } = useAuth();

  const handleActivate = async () => {
    const res = await apiFetch('/api/codes/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    if (res) {
      const data = await res.json();
      if (res.ok) {
        setMsg({ type: 'success', text: `تم تفعيل الكود بنجاح${data.lesson_title ? ` لدرس: ${data.lesson_title}` : '!'} ` });
        setCode('');
      } else {
        setMsg({ type: 'error', text: data.error });
      }
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-8 text-center">
      <div className="bg-primary/10 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto text-primary">
        <Key size={40} />
      </div>
      <div>
        <h2 className="text-3xl font-bold mb-2">تفعيل كود الوصول</h2>
        <p className="text-slate-500">أدخل الكود الذي حصلت عليه لتفعيل الدرس أو الكورس</p>
      </div>
      <div className="space-y-4">
        <input 
          type="text" 
          value={code} 
          onChange={e => setCode(e.target.value)}
          placeholder="أدخل الكود هنا"
          className="w-full p-4 bg-white border-2 border-slate-100 rounded-2xl text-center text-2xl font-bold tracking-widest focus:border-primary outline-none"
        />
        {msg.text && <p className={`font-bold ${msg.type === 'success' ? 'text-secondary' : 'text-red-500'}`}>{msg.text}</p>}
        <button onClick={handleActivate} className="w-full bg-primary text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-primary/20">تفعيل الآن</button>
      </div>
    </div>
  );
};

const ManageLessons = ({ searchQuery = '' }: any) => {
  const activeTermMode = useActiveTermMode(true);
  const defaultEditableTerm = activeTermMode === 'all' ? 'term_1' : activeTermMode;
  const [lessons, setLessons] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<any>({ isOpen: false, onConfirm: () => {}, title: '', message: '' });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);
  const [formData, setFormData] = useState<any>({ title: '', description: '', video_url: '', image_url: '', grade: '1st_prep', term_scope: defaultEditableTerm, category: 'نحو', type: 'free', price: 0, course_id: null as number | null, exam_id: null as number | null, attachments: [] as Array<{ url: string; name: string }> });
  const [createExamWithLesson, setCreateExamWithLesson] = useState(false);
  const [lessonExamForm, setLessonExamForm] = useState<any>({ title: '', time_limit: 30, pass_mark: 50, attempts_mode: 'limited', attempts_allowed: 1, show_certificates: false, show_ranking: false, term_scope: defaultEditableTerm, certificate_subject: '', questions: [] as any[], currentQuestion: { content: '', type: 'mcq', options: [{ text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }], points: 1 } });
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseGrade, setNewCourseGrade] = useState('1st_prep');
  const [newCourseImage, setNewCourseImage] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [courseCreationError, setCourseCreationError] = useState('');
  const { token, apiFetch, fileUpload, fileUploadAttachment } = useAuth();
  const emptyLessonExamQuestion = () => ({ content: '', type: 'mcq', options: [{ text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }], points: 1 });
  const syncLessonExamOptions = (type: string) => type === 'essay' ? [] : type === 'true_false' ? [{ text: 'صح', isCorrect: false }, { text: 'خطأ', isCorrect: false }] : [{ text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }, { text: '', isCorrect: false }];
  const addLessonExamQuestion = () => {
    const current = lessonExamForm.currentQuestion || emptyLessonExamQuestion();
    if (!String(current.content || '').trim()) return alert('اكتب سؤالاً واحداً على الأقل داخل الامتحان المرتبط');
    const normalized = {
      ...current,
      content: String(current.content || '').trim(),
      points: Number(current.points || 1),
      options: current.type === 'essay' ? [] : (current.options || []).filter((o: any) => String(o.text || '').trim()).map((o: any) => ({ text: String(o.text || '').trim(), isCorrect: !!o.isCorrect }))
    };
    if (current.type !== 'essay') {
      if ((normalized.options || []).length < 2) return alert('أضف خيارين على الأقل لسؤال الامتحان المرتبط');
      if ((normalized.options || []).filter((o: any) => o.isCorrect).length !== 1) return alert('حدد إجابة صحيحة واحدة في سؤال الامتحان المرتبط');
    }
    setLessonExamForm((prev: any) => ({ ...prev, questions: [...(prev.questions || []), { ...normalized, tempId: Date.now() + Math.random() }], currentQuestion: emptyLessonExamQuestion() }));
  };

  const fetchLessons = async () => {
    const res = await apiFetch('/api/lessons');
    if (res) setLessons(await res.json());
  };

  const fetchCourses = async (grade?: string) => {
    const targetGrade = grade || formData.grade;
    const res = await apiFetch(`/api/courses?grade=${targetGrade}`);
    if (res) {
      const coursesData = await res.json();
      setCourses(coursesData);
      setAvailableCourses(coursesData);
    }
  };

  const fetchExams = async (grade?: string) => {
    const targetGrade = grade || formData.grade;
    const res = await apiFetch(`/api/exams?grade=${targetGrade}`);
    if (res) {
      const examsData = await res.json();
      setExams(Array.isArray(examsData) ? examsData : []);
    }
  };

  const termAwareLessons = lessons.filter((lesson: any) => isItemVisibleForActiveTerm(lesson.term_scope, activeTermMode));
  const termAwareExams = exams.filter((exam: any) => isItemVisibleForActiveTerm(exam.term_scope || exam.lesson_term_scope, activeTermMode));
  const visibleTermOptions = getAvailableTermOptions(activeTermMode, { includeAll: true });
  const editableTermOptions = getAvailableTermOptions(activeTermMode);

  const courseOptions: Array<{ id: number; name: string }> = Array.from(
    new Map<string, { id: number; name: string }>(
      termAwareLessons
        .filter((l: any) => !gradeFilter || l.grade === gradeFilter)
        .filter((l: any) => l.course_id != null)
        .map((l: any) => [String(l.course_id), { id: Number(l.course_id), name: l.course_name || 'بدون كورس' }])
    ).values()
  );

  const filteredLessons = termAwareLessons.filter(l => {
    const matchesGrade = !gradeFilter || l.grade === gradeFilter;
    const matchesCourse = courseFilter === ''
      ? true
      : courseFilter === '__no_course__'
        ? l.course_id == null
        : l.course_id === Number(courseFilter);
    const matchesType = !typeFilter || l.type === typeFilter;
    const matchesCategory = !categoryFilter || String(l.category || 'نحو') === categoryFilter;
    const q = String(searchQuery || '').trim().toLowerCase();
    const matchesSearch = !q || [l.title, l.description, l.course_name, l.category, getGradeLabel(l.grade), l.exam_title].join(' ').toLowerCase().includes(q);
    return matchesGrade && matchesCourse && matchesType && matchesCategory && matchesSearch && (!termFilter || String(l.term_scope || 'term_1') === termFilter);
  });

  const groupedLessonSections = filteredLessons.reduce((acc: any[], lesson: any) => {
    const key = lesson.course_id != null ? `course-${lesson.course_id}` : 'no_course';
    const group = acc.find(section => section.id === key);
    if (group) {
      group.lessons.push(lesson);
    } else {
      acc.push({
        id: key,
        courseName: lesson.course_name || 'دروس بدون كورس',
        hasCourse: lesson.course_id != null,
        lessons: [lesson]
      });
    }
    return acc;
  }, [] as Array<{ id: string; courseName: string; hasCourse: boolean; lessons: any[] }>);

  useEffect(() => { 
    fetchLessons();
    fetchCourses();
    fetchExams();
  }, []);

  useEffect(() => {
    if (showCourseForm) {
      setNewCourseGrade(formData.grade);
    }
  }, [formData.grade, showCourseForm]);

  // Fetch courses and exams when grade changes in the lesson form
  useEffect(() => {
    if (showAdd) {
      fetchCourses(formData.grade);
      fetchExams(formData.grade);
    }
  }, [formData.grade, showAdd]);

  const handleCreateCourse = async () => {
    setCourseCreationError('');
    const name = String(newCourseName || '').trim();
    const grade = String(newCourseGrade || '').trim();
    if (!name) {
      setCourseCreationError('اسم الكورس مطلوب');
      return;
    }
    if (!grade) {
      setCourseCreationError('الصف الدراسي مطلوب');
      return;
    }

    setCreatingCourse(true);
    const res = await apiFetch('/api/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, grade, image_url: newCourseImage }),
    });
    setCreatingCourse(false);

    if (!res) return;
    const data = await res.json();
    if (!res.ok) {
      setCourseCreationError(data?.error || 'تعذر إنشاء الكورس');
      return;
    }

    await fetchCourses(grade);
    setNewCourseName('');
    setNewCourseImage('');
    setShowCourseForm(false);
    if (grade === formData.grade) {
      setFormData({ ...formData, course_id: data?.id || null });
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEditing = Boolean((formData as any).id);
    const lessonPayload = { ...formData, exam_id: isEditing ? formData.exam_id : null, term_scope: normalizeTermScope(formData.term_scope, defaultEditableTerm) };
    const url = isEditing ? `/api/lessons/${(formData as any).id}` : '/api/lessons';
    const method = isEditing ? 'PUT' : 'POST';

    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lessonPayload)
    });
    if (!res) return;

    const data = await res.json();
    if (!res.ok) {
      alert(data?.error || 'تعذر حفظ الدرس، تأكد من صحة البيانات');
      return;
    }

    let linkedExamId = formData.exam_id;
    const lessonId = Number((formData as any).id || data?.id);
    if (createExamWithLesson && lessonExamForm.title.trim()) {
      if (!(lessonExamForm.questions || []).length) {
        alert('أضف سؤالاً واحداً على الأقل للامتحان المرتبط قبل حفظ الدرس');
        return;
      }
      const examRes = await apiFetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lessonExamForm.title.trim(),
          lesson_id: lessonId,
          grade: formData.grade,
          time_limit: Number(lessonExamForm.time_limit || 30),
          pass_mark: Number(lessonExamForm.pass_mark || 50),
          attempts_allowed: Number(lessonExamForm.attempts_allowed || 1),
          term_scope: normalizeTermScope(lessonExamForm.term_scope || formData.term_scope, defaultEditableTerm),
          certificate_subject: String(lessonExamForm.certificate_subject || '').trim(),
          exam_type: 'lesson'
        })
      });
      if (!examRes?.ok) {
        const examError = examRes ? await examRes.json().catch(() => ({})) : {};
        alert(examError?.error || 'تم حفظ الدرس لكن تعذر إنشاء الامتحان المرتبط');
        return;
      }
      const examData = await examRes.json();
      linkedExamId = Number(examData?.id || 0) || linkedExamId;
      for (const question of lessonExamForm.questions || []) {
        const qRes = await apiFetch(`/api/exams/${linkedExamId}/questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: question.type, content: question.content, points: question.points, options: question.type === 'essay' ? [] : question.options })
        });
        if (!qRes?.ok) {
          const err = qRes ? await qRes.json().catch(() => ({})) : {};
          alert(err?.error || 'تم حفظ الدرس والامتحان لكن بعض الأسئلة لم تُحفظ');
          return;
        }
      }
      await apiFetch(`/api/exams/${linkedExamId}/publish`, { method: 'POST' });
      if (linkedExamId) {
        await apiFetch(`/api/lessons/${lessonId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...formData, term_scope: normalizeTermScope(formData.term_scope, defaultEditableTerm), exam_id: linkedExamId })
        });
      }
    }

    setShowAdd(false);
    setCreateExamWithLesson(false);
    setLessonExamForm({ title: '', time_limit: 30, pass_mark: 50, attempts_mode: 'limited', attempts_allowed: 1, show_certificates: false, show_ranking: false, term_scope: defaultEditableTerm, certificate_subject: '', questions: [], currentQuestion: emptyLessonExamQuestion() });
    setFormData({ title: '', description: '', video_url: '', image_url: '', grade: '1st_prep', term_scope: defaultEditableTerm, category: 'نحو', type: 'free', price: 0, course_id: null, exam_id: null, attachments: [] });
    fetchLessons();
    fetchCourses();
    fetchExams();
  };

  const handleEdit = (lesson: any) => {
    setFormData({ ...lesson, term_scope: normalizeTermScope(lesson.term_scope, defaultEditableTerm), category: lesson.category || 'نحو', attachments: lesson.attachments || [] });
    setCreateExamWithLesson(false);
    setLessonExamForm({ title: lesson.title ? `امتحان ${lesson.title}` : '', time_limit: 30, pass_mark: 50, attempts_mode: 'limited', attempts_allowed: 1, show_certificates: false, show_ranking: false, term_scope: normalizeTermScope(lesson.term_scope, defaultEditableTerm), certificate_subject: '', questions: [], currentQuestion: emptyLessonExamQuestion() });
    setShowAdd(true);
  };

  const handleDelete = (id: number) => {
    setConfirmConfig({
      isOpen: true,
      title: 'حذف الدرس',
      message: 'هل أنت متأكد من حذف هذا الدرس؟ سيتم حذف جميع البيانات المرتبطة به.',
      onConfirm: async () => {
        const res = await apiFetch(`/api/lessons/${id}`, { method: 'DELETE' });
        if (res && res.ok) {
          fetchLessons();
          alert('تم حذف الدرس بنجاح');
        }
      }
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-start gap-6 pb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-3">
            <h2 className="text-3xl md:text-4xl font-black text-slate-900">إدارة الدروس</h2>
            <span className="bg-gradient-to-l from-primary/10 to-primary/5 text-primary px-4 py-2 rounded-full text-sm font-bold border border-primary/20">
              إجمالي الدروس: {filteredLessons.length}
            </span>
          </div>
          <p className="text-slate-500 font-medium text-sm md:text-base">إدارة وعرض الدروس المضافة للمنصة</p>
        </div>
        <button onClick={() => { setCreateExamWithLesson(false); setLessonExamForm({ title: '', time_limit: 30, pass_mark: 50, attempts_mode: 'limited', attempts_allowed: 1, show_certificates: false, show_ranking: false, term_scope: defaultEditableTerm, certificate_subject: '', questions: [], currentQuestion: emptyLessonExamQuestion() }); setShowAdd(true); }} className="bg-primary text-white px-6 py-3 rounded-xl font-bold whitespace-nowrap hover:bg-blue-700 transition-colors shadow-md hover:shadow-lg">إضافة درس جديد</button>
      </div>

      {showAdd && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-[2rem] shadow-xl border border-slate-100 mb-8"
        >
          <form onSubmit={handleAdd} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">عنوان الدرس</label>
                <input 
                  placeholder="مثلاً: الاستعارة المكنية" 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-primary outline-none transition-all font-bold" 
                  value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})} 
                  
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">رابط الفيديو (YouTube)</label>
                <input 
                  placeholder="https://youtube.com/watch?v=..." 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-primary outline-none transition-all font-bold" 
                  value={formData.video_url} 
                  onChange={e => setFormData({...formData, video_url: e.target.value})} 
                  
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">صورة الدرس (اختيارية)</label>
                <input id="lesson-image-uploader" type="file" accept="image/*" className="hidden" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingImage(true);
                    const res = await fileUpload(file);
                    if (res && res.ok) {
                      const data = await res.json();
                      setFormData((prev: any) => ({...prev, image_url: data.url}));
                    } else {
                      alert('تعذر رفع صورة الدرس، حاول مجدداً');
                    }
                    setUploadingImage(false);
                    e.target.value = '';
                  }} />
                <UploadActionButton label="رفع صورة الدرس" sublabel="زر واضح بدل حقل الرفع التقليدي" busy={uploadingImage} onClick={() => document.getElementById('lesson-image-uploader')?.click()} icon={Camera} />
                {formData.image_url && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={formData.image_url}
                      alt="معاينة صورة الدرس"
                      className="w-full h-40 object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                    <div className="p-3 text-xs text-slate-500 flex items-center justify-between gap-3">
                      <span className="truncate">{formData.image_url}</span>
                      <button
                        type="button"
                        className="text-primary font-black"
                        onClick={() => setFormData({...formData, image_url: ''})}
                      >
                        إزالة
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">مرفقات PDF (اختيارية)</label>
                <input id="lesson-attachments-uploader" type="file" accept="application/pdf" multiple className="hidden" onChange={async (e) => {
                    const files = Array.from(e.target.files || []) as File[];
                    if (!files.length) return;
                    setUploadingAttachments(true);
                    for (const file of files) {
                      const res = await fileUploadAttachment(file);
                      if (res && res.ok) {
                        const data = await res.json();
                        setFormData((prev: any) => ({
                          ...prev,
                          attachments: [
                            ...prev.attachments,
                            { url: data.url, name: file.name },
                          ],
                        }));
                      } else {
                        let errorMsg = 'تعذر رفع ملف PDF';
                        try {
                          const errorData = await res?.json();
                          if (errorData?.error) errorMsg += ': ' + errorData.error;
                        } catch {
                          // ignore
                        }
                        alert(errorMsg);
                      }
                    }
                    setUploadingAttachments(false);
                    e.target.value = '';
                  }}
                />
                <UploadActionButton label="رفع ملفات PDF" sublabel="يمكنك رفع أكثر من ملف مرة واحدة" busy={uploadingAttachments} onClick={() => document.getElementById('lesson-attachments-uploader')?.click()} icon={Download} variant="file" />
                {uploadingAttachments && <p className="text-slate-500 text-sm">جاري رفع المرفقات...</p>}
                {formData.attachments.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {formData.attachments.map((attachment: any, index: number) => (
                      <div key={`${attachment.url}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                        <span className="truncate">{attachment.name}</span>
                        <button
                          type="button"
                          className="text-red-500 font-semibold"
                          onClick={() => setFormData((prev: any) => ({
                            ...prev,
                            attachments: prev.attachments.filter((_: any, i: number) => i !== index),
                          }))}
                        >
                          إزالة
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">الصف الدراسي</label>
                <CustomDropdown
                  value={formData.grade}
                  onChange={(value) => setFormData({ ...formData, grade: value })}
                  options={[
                    { value: '1st_prep', label: 'الأول الإعدادي' },
                    { value: '2nd_prep', label: 'الثاني الإعدادي' },
                    { value: '3rd_prep', label: 'الثالث الإعدادي' },
                    { value: '1st_sec', label: 'الأول الثانوي' },
                    { value: '2nd_sec', label: 'الثاني الثانوي' },
                    { value: '3rd_sec', label: 'الثالث الثانوي' }
                  ]}
                  placeholder="اختر الصف الدراسي"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">قسم الدرس</label>
                <CustomDropdown
                  value={formData.category || 'نحو'}
                  onChange={(value) => setFormData({ ...formData, category: value || 'نحو' })}
                  options={LESSON_CATEGORY_OPTIONS.filter((option) => option.value)}
                  placeholder="اختر قسم الدرس"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">الكورس (اختياري)</label>
                <CustomDropdown
                  value={formData.course_id ? String(formData.course_id) : ''}
                  onChange={(value) => setFormData({ ...formData, course_id: value ? Number(value) : null })}
                  options={[
                    { value: '', label: 'بدون كورس' },
                    ...availableCourses.map((course: any) => ({
                      value: course.id.toString(),
                      label: course.name
                    }))
                  ]}
                  placeholder="بدون كورس"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="text-primary font-black text-sm hover:text-primary/80 transition-colors"
                    onClick={() => {
                      setShowCourseForm(!showCourseForm);
                      setNewCourseName('');
                      setNewCourseImage('');
                      setCourseCreationError('');
                      setNewCourseGrade(formData.grade);
                    }}
                  >
                    إضافة كورس جديد
                  </button>
                  <span className="text-xs text-slate-500">يمكنك إضافة كورس جديد هنا إذا لم يكن موجوداً.</span>
                </div>
              </div>
              {showCourseForm && (
                  <div className="space-y-3 p-4 bg-slate-50 border border-slate-100 rounded-3xl">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">اسم الكورس</label>
                      <input
                        type="text"
                        className="w-full p-3 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-primary outline-none transition-all text-sm"
                        value={newCourseName}
                        onChange={e => setNewCourseName(e.target.value)}
                        placeholder="مثلاً: البلاغة المتقدمة"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">الصف الدراسي</label>
                      <CustomDropdown
                        value={newCourseGrade}
                        onChange={(value) => setNewCourseGrade(value)}
                        options={[
                          { value: '1st_prep', label: 'الأول الإعدادي' },
                          { value: '2nd_prep', label: 'الثاني الإعدادي' },
                          { value: '3rd_prep', label: 'الثالث الإعدادي' },
                          { value: '1st_sec', label: 'الأول الثانوي' },
                          { value: '2nd_sec', label: 'الثاني الثانوي' },
                          { value: '3rd_sec', label: 'الثالث الثانوي' }
                        ]}
                        placeholder="اختر الصف الدراسي"
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">صورة الكورس</label>
                      <input id="course-image-uploader" type="file" accept="image/*" className="hidden" onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingImage(true);
                        const res = await fileUpload(file);
                        if (res && res.ok) {
                          const data = await res.json();
                          setNewCourseImage(data.url);
                        } else {
                          alert('تعذر رفع صورة الكورس');
                        }
                        setUploadingImage(false);
                        e.target.value = '';
                      }} />
                      <UploadActionButton label="رفع صورة الكورس" sublabel="ستظهر في صفحة الكورسات" busy={uploadingImage} onClick={() => document.getElementById('course-image-uploader')?.click()} icon={Camera} />
                      {newCourseImage ? <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white"><img src={newCourseImage} alt="صورة الكورس" className="w-full h-32 object-cover" /></div> : null}
                    </div>
                    {courseCreationError ? <p className="text-xs text-red-500">{courseCreationError}</p> : null}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={creatingCourse}
                        onClick={handleCreateCourse}
                        className="bg-primary text-white px-4 py-2 rounded-2xl text-sm font-black hover:bg-blue-700 transition-colors disabled:opacity-50"
                      >
                        {creatingCourse ? 'جارٍ الإنشاء...' : 'حفظ الكورس'}
                      </button>
                      <button
                        type="button"
                        className="text-slate-500 hover:text-slate-700 text-sm font-black transition-colors"
                        onClick={() => setShowCourseForm(false)}
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">الترم</label>
                <CustomDropdown value={normalizeTermScope(formData.term_scope, defaultEditableTerm)} onChange={(value) => setFormData({ ...formData, term_scope: normalizeTermScope(value, defaultEditableTerm) })} options={editableTermOptions} placeholder="اختر الترم" />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">نوع الدرس</label>
                <CustomDropdown
                  value={formData.type}
                  onChange={(value) => setFormData({ ...formData, type: value })}
                  options={[
                    { value: 'free', label: 'مجاني' },
                    { value: 'paid', label: 'مدفوع' },
                    { value: 'code', label: 'بكود' }
                  ]}
                  placeholder="اختر نوع الدرس"
                />
              </div>
              {(formData.type === 'paid' || formData.type === 'code') && (
                <div className="space-y-2 md:col-span-2">
                  <label className="block text-sm font-black text-slate-100 mr-2">سعر الدرس</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="مثلاً: 15"
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-primary outline-none transition-all font-bold"
                    value={formData.price}
                    onChange={e => setFormData({ ...formData, price: Number(e.target.value) })}
                    required={true}
                  />
                </div>
              )}
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-black text-slate-100 mr-2">وصف الدرس</label>
                <textarea 
                  placeholder="اكتب وصفاً مختصراً لمحتوى الدرس..." 
                  className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-primary outline-none transition-all font-bold min-h-[120px]" 
                  value={formData.description} 
                  onChange={e => setFormData({...formData, description: e.target.value})} 
                />
              </div>
              {createExamWithLesson ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.courses_limit} onChange={e => setFormData({...formData, courses_limit: e.target.value})} placeholder="مثلاً 2" />
                </div>
              ) : null}
              {formData.code_type === 'lessons_bundle' ? (
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-100 mr-2">عدد الدروس</label>
                  <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.lessons_limit} onChange={e => setFormData({...formData, lessons_limit: e.target.value})} placeholder="مثلاً 5" />
                </div>
              ) : null}
            </div>
            <div className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5 space-y-4">
              <label className="flex items-center gap-3 font-black text-slate-800">
                <input type="checkbox" checked={createExamWithLesson} onChange={(e) => { setCreateExamWithLesson(e.target.checked); if (e.target.checked && !lessonExamForm.title) setLessonExamForm((prev:any) => ({ ...prev, title: formData.title ? `امتحان ${formData.title}` : '' })); }} />
                إنشاء امتحان مرتبط مع الدرس في نفس الخطوة
              </label>
              {createExamWithLesson ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  <input className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold" placeholder="عنوان الامتحان" value={lessonExamForm.title} onChange={(e) => setLessonExamForm({ ...lessonExamForm, title: e.target.value })} />
                  <input type="number" className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold" placeholder="المدة بالدقائق" value={lessonExamForm.time_limit} onChange={(e) => setLessonExamForm({ ...lessonExamForm, time_limit: e.target.value })} />
                  <input type="number" className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold" placeholder="درجة النجاح" value={lessonExamForm.pass_mark} onChange={(e) => setLessonExamForm({ ...lessonExamForm, pass_mark: e.target.value })} />
                  <CustomDropdown value={normalizeTermScope(lessonExamForm.term_scope)} onChange={(value) => setLessonExamForm({ ...lessonExamForm, term_scope: normalizeTermScope(value) })} options={editableTermOptions} placeholder="اختر الترم" />
                  <CustomDropdown value={lessonExamForm.attempts_mode || 'limited'} onChange={(value) => setLessonExamForm({ ...lessonExamForm, attempts_mode: value, attempts_allowed: value === 'unlimited' ? 1 : (lessonExamForm.attempts_allowed || 1) })} options={[{ value: 'limited', label: 'عدد دخول محدد' }, { value: 'unlimited', label: 'مفتوح بدون حد' }]} placeholder="نوع الدخول" />
                  {lessonExamForm.attempts_mode !== 'unlimited' ? <input type="number" min="1" className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold" placeholder="عدد المحاولات" value={lessonExamForm.attempts_allowed} onChange={(e) => setLessonExamForm({ ...lessonExamForm, attempts_allowed: e.target.value })} /> : <div className="w-full p-4 bg-emerald-50 border border-emerald-200 rounded-2xl font-bold text-emerald-700">الطالب يمكنه الدخول بدون حد</div>}
                  <label className="flex items-center justify-between gap-3 w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold"><span>تفعيل شهادات التقدير</span><input type="checkbox" checked={!!lessonExamForm.show_certificates} onChange={(e) => setLessonExamForm({ ...lessonExamForm, show_certificates: e.target.checked })} /></label>
                  <label className="flex items-center justify-between gap-3 w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold"><span>تفعيل الترتيب والمراكز</span><input type="checkbox" checked={!!lessonExamForm.show_ranking} onChange={(e) => setLessonExamForm({ ...lessonExamForm, show_ranking: e.target.checked })} /></label>
                  {lessonExamForm.show_certificates ? <input className="w-full p-4 bg-white border border-slate-200 rounded-2xl font-bold md:col-span-2 xl:col-span-2" placeholder="اسم المادة على الشهادة" value={lessonExamForm.certificate_subject || ''} onChange={(e) => setLessonExamForm({ ...lessonExamForm, certificate_subject: e.target.value })} /> : null}
                </div>
              ) : null}
              {createExamWithLesson ? (
                <div className="rounded-[1.75rem] border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3"><h4 className="font-black text-slate-900">أسئلة الامتحان المرتبط</h4><span className="text-xs font-black text-slate-500">{(lessonExamForm.questions || []).length} سؤال</span></div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <CustomDropdown value={lessonExamForm.currentQuestion?.type || 'mcq'} onChange={(value) => setLessonExamForm((prev:any) => ({ ...prev, currentQuestion: { ...(prev.currentQuestion || emptyLessonExamQuestion()), type: value, options: syncLessonExamOptions(value) } }))} options={[{ value: 'mcq', label: 'اختياري' }, { value: 'true_false', label: 'صح / خطأ' }, { value: 'essay', label: 'مقالي' }]} placeholder="نوع السؤال" />
                    <input type="number" min="1" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold" placeholder="الدرجة" value={lessonExamForm.currentQuestion?.points || 1} onChange={(e) => setLessonExamForm((prev:any) => ({ ...prev, currentQuestion: { ...(prev.currentQuestion || emptyLessonExamQuestion()), points: Number(e.target.value || 1) } }))} />
                    <button type="button" onClick={addLessonExamQuestion} className="bg-primary text-white px-6 py-3 rounded-2xl font-black">إضافة السؤال</button>
                  </div>
                  <textarea className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold min-h-[110px]" placeholder="اكتب نص السؤال" value={lessonExamForm.currentQuestion?.content || ''} onChange={(e) => setLessonExamForm((prev:any) => ({ ...prev, currentQuestion: { ...(prev.currentQuestion || emptyLessonExamQuestion()), content: e.target.value } }))} />
                  {(lessonExamForm.currentQuestion?.type || 'mcq') !== 'essay' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(lessonExamForm.currentQuestion?.options || []).map((option:any, index:number) => (
                        <div key={index} className="flex items-center gap-2">
                          <button type="button" className={`w-10 h-10 rounded-xl border font-black ${option.isCorrect ? 'bg-green-500 text-white border-green-500' : 'bg-white text-slate-500 border-slate-200'}`} onClick={() => setLessonExamForm((prev:any) => ({ ...prev, currentQuestion: { ...(prev.currentQuestion || emptyLessonExamQuestion()), options: (prev.currentQuestion?.options || []).map((opt:any, i:number) => ({ ...opt, isCorrect: i === index })) } }))}>✓</button>
                          <input className="flex-1 p-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold" placeholder={`الخيار ${index + 1}`} value={option.text || ''} onChange={(e) => setLessonExamForm((prev:any) => ({ ...prev, currentQuestion: { ...(prev.currentQuestion || emptyLessonExamQuestion()), options: (prev.currentQuestion?.options || []).map((opt:any, i:number) => i === index ? { ...opt, text: e.target.value } : opt) } }))} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {(lessonExamForm.questions || []).length ? <div className="space-y-2">{lessonExamForm.questions.map((question:any, index:number) => <div key={question.tempId || index} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3"><div><p className="font-black text-slate-900">سؤال {index + 1}</p><p className="text-sm text-slate-500">{question.content}</p></div><button type="button" className="text-red-500 font-black" onClick={() => setLessonExamForm((prev:any) => ({ ...prev, questions: (prev.questions || []).filter((_:any, qIndex:number) => qIndex !== index) }))}>حذف</button></div>)}</div> : null}
                </div>
              ) : null}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="bg-secondary text-white px-10 py-4 rounded-2xl font-black shadow-lg shadow-secondary/20 hover:scale-105 transition-transform">حفظ الدرس</button>
              <button type="button" onClick={() => setShowAdd(false)} className="bg-slate-100 text-slate-500 px-10 py-4 rounded-2xl font-black hover:bg-slate-200 transition-colors">إلغاء</button>
            </div>
          </form>
        </motion.div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 p-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3 min-w-[210px] sm:min-w-[240px]"><label className="text-xs font-semibold text-slate-500 whitespace-nowrap">الترم:</label><CustomDropdown value={termFilter} onChange={setTermFilter} options={visibleTermOptions} placeholder="كل الترمين" /></div>
          <div className="flex items-center gap-3 min-w-[210px] sm:min-w-[240px]">
            <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">تصفية حسب الصف:</label>
            <CustomDropdown
              value={gradeFilter}
              onChange={(value) => setGradeFilter(value)}
              options={gradeOptions}
              placeholder="كل الصفوف"
              className="min-w-[190px]"
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">تصفية حسب الكورس:</label>
            <CustomDropdown
              value={courseFilter}
              onChange={(value) => setCourseFilter(value)}
              options={[
                { value: '', label: 'كل الكورسات' },
                { value: '__no_course__', label: 'بدون كورس' },
                ...courseOptions.map(course => ({
                  value: course.id.toString(),
                  label: course.name
                }))
              ]}
              placeholder="كل الكورسات"
              className="min-w-[170px]"
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">تصفية حسب النوع:</label>
            <CustomDropdown
              value={typeFilter}
              onChange={(value) => setTypeFilter(value)}
              options={[
                { value: '', label: 'كل الأنواع' },
                { value: 'free', label: 'مجاني' },
                { value: 'paid', label: 'مدفوع' },
                { value: 'code', label: 'بالكود' }
              ]}
              placeholder="كل الأنواع"
              className="min-w-[150px]"
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">تصفية حسب القسم:</label>
            <CustomDropdown
              value={categoryFilter}
              onChange={(value) => setCategoryFilter(value)}
              options={LESSON_CATEGORY_OPTIONS}
              placeholder="كل الأقسام"
              className="min-w-[150px]"
            />
          </div>

          <button
            type="button"
            onClick={() => { setGradeFilter(''); setCourseFilter(''); setTypeFilter(''); setCategoryFilter(''); setTermFilter(''); }}
            className="h-10 px-4 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 text-sm font-semibold hover:bg-slate-200 transition-colors"
          >
            إعادة تعيين
          </button>
        </div>

        <div className="space-y-4 p-4">
          {groupedLessonSections.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-500">
              لا توجد دروس مطابقة
            </div>
          ) : (
            groupedLessonSections.map(section => (
              <div key={section.id} className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{section.courseName}</h3>
                      <p className="text-slate-500 text-sm">{section.lessons.length} درس</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 2xl:grid-cols-3">
                  {section.lessons.map((l: any) => (
                    <div key={l.id}>
                      <AdminLessonCard
                        lesson={l}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <ConfirmModal 
        isOpen={confirmConfig.isOpen}
        onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
      />
    </div>
  );
};

// ⭐ NEXT-GEN VISUAL EFFECTS SYSTEM
const GlowEffect = ({ children, intensity = 1 }: any) => (
  <div className="relative group">
    {children}
    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-[1.75rem] bg-gradient-to-r from-blue-500 via-transparent to-cyan-500 blur-2xl -z-10" style={{ filter: `blur(${25 * intensity}px)` }} />
  </div>
);

const AnimatedGradientBg = () => (
  <>
    <div className="fixed inset-0 -z-50">
      {/* Base dark background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900" />
      
      {/* Animated gradient orbs */}
      <motion.div
        animate={{ x: [0, 100, 0], y: [0, 50, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-0 left-1/4 w-96 h-96 bg-gradient-to-r from-blue-600/20 to-transparent rounded-full blur-3xl"
      />
      <motion.div
        animate={{ x: [0, -80, 0], y: [0, 100, 0] }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut', delay: 5 }}
        className="absolute bottom-0 right-1/4 w-96 h-96 bg-gradient-to-r from-cyan-500/15 to-transparent rounded-full blur-3xl"
      />
      
      {/* Subtle noise texture overlay */}
      <div className="absolute inset-0 opacity-5" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' result='noise'/%3E%3C/filter%3E%3Crect width='400' height='400' fill='white' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`
      }} />
    </div>
  </>
);

const ManageExams = ({ initialExamType = '', searchQuery = '' }: any) => {
  const activeTermMode = useActiveTermMode(true);
  const defaultEditableTerm = activeTermMode === 'all' ? 'term_1' : activeTermMode;
  const [exams, setExams] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState(initialExamType || '');
  const [lessonAccessFilter, setLessonAccessFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [showResults, setShowResults] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const [selectedResult, setSelectedResult] = useState<any>(null);
  const [resultQuestions, setResultQuestions] = useState<any[]>([]);
  const [confirmConfig, setConfirmConfig] = useState<any>({ isOpen: false, onConfirm: () => {}, title: '', message: '' });
  const [formData, setFormData] = useState<{
    title: string;
    lesson_id: string;
    grade: string;
    time_limit: number;
    pass_mark: number;
    start_date: string;
    start_time: string;
    end_date: string;
    end_time: string;
    exam_type: string;
    term_scope: 'term_1' | 'term_2' | 'none';
    category: string;
    related_lesson_ids: number[];
    attempts_mode: string;
    attempts_allowed: number;
    show_certificates: boolean;
    show_ranking: boolean;
    certificate_subject: string;
  }>({
    title: '',
    lesson_id: '',
    grade: '1st_prep',
    time_limit: 30,
    pass_mark: 50,
    start_date: '',
    start_time: '',
    end_date: '',
    end_time: '',
    exam_type: 'lesson',
    term_scope: defaultEditableTerm,
    category: 'نحو',
    related_lesson_ids: [] as number[],
    attempts_mode: 'limited',
    attempts_allowed: 1,
    show_certificates: false,
    show_ranking: false,
    certificate_subject: ''
  });
  const emptyQuestion = () => ({
    content: '',
    type: 'mcq',
    options: [
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false }
    ],
    points: 1
  });
  const [qData, setQData] = useState<any>(emptyQuestion());
  const [draftQuestions, setDraftQuestions] = useState<any[]>([]);
  const { apiFetch } = useAuth();

  const fetchData = async () => {
    const [resExams, resLessons] = await Promise.all([apiFetch('/api/exams'), apiFetch('/api/lessons')]);
    if (resExams) setExams(await resExams.json());
    if (resLessons) setLessons(await resLessons.json());
  };

  const fetchQuestions = async (examId: number) => {
    const res = await apiFetch(`/api/exams/${examId}`);
    if (res) {
      const data = await res.json();
      setDraftQuestions(Array.isArray(data.questions) ? data.questions.map((q: any) => ({
        ...q,
        tempId: q.id,
        options: Array.isArray(q.options) ? q.options.map((o: any) => ({ text: o.text, isCorrect: o.is_correct === 1 })) : []
      })) : []);
    }
  };

  const fetchResults = async (examId: number) => {
    const res = await apiFetch(`/api/admin/exams/${examId}/results`);
    if (res) setResults(await res.json());
  };

  const fetchResultDetails = async (result: any) => {
    const res = await apiFetch(`/api/exams/${result.exam_id}`);
    if (res) {
      const data = await res.json();
      setResultQuestions(data.questions);
      setSelectedResult(result);
    }
  };

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { if (initialExamType) setExamTypeFilter(initialExamType); }, [initialExamType]);
  useEffect(() => { if (showResults) fetchResults(showResults.id); }, [showResults]);

  const resetExamForm = () => {
    setFormData({ title: '', lesson_id: '', grade: '1st_prep', time_limit: 30, pass_mark: 50, start_date: '', start_time: '', end_date: '', end_time: '', exam_type: 'lesson', term_scope: defaultEditableTerm, category: 'نحو', related_lesson_ids: [], attempts_mode: 'limited', attempts_allowed: 1, show_certificates: false, show_ranking: false, certificate_subject: '' });
    setQData(emptyQuestion());
    setDraftQuestions([]);
    setEditingExam(null);
  };

  const openCreateModal = () => {
    resetExamForm();
    setShowAdd(true);
  };

  const openEditMeta = (exam: any) => {
    setEditingExam(exam);
    const start = exam.start_date ? new Date(exam.start_date) : null;
    const end = exam.end_date ? new Date(exam.end_date) : null;
    setFormData({
      title: exam.title,
      lesson_id: exam.lesson_id || '',
      grade: exam.grade || exam.lesson_grade || '1st_prep',
      time_limit: exam.time_limit || 30,
      pass_mark: exam.pass_mark || 50,
      start_date: start && !Number.isNaN(start.getTime()) ? start.toISOString().slice(0, 10) : '',
      start_time: start && !Number.isNaN(start.getTime()) ? start.toISOString().slice(11, 16) : '',
      end_date: end && !Number.isNaN(end.getTime()) ? end.toISOString().slice(0, 10) : '',
      end_time: end && !Number.isNaN(end.getTime()) ? end.toISOString().slice(11, 16) : '',
      exam_type: exam.exam_type || 'lesson',
      term_scope: normalizeTermScope(exam.term_scope || exam.lesson_term_scope, defaultEditableTerm),
      category: exam.category || exam.exam_category || 'نحو',
      related_lesson_ids: Array.isArray(exam.related_lesson_ids) ? exam.related_lesson_ids : (() => { try { return JSON.parse(exam.related_lesson_ids || '[]'); } catch { return []; } })(),
      attempts_mode: exam.attempts_mode || 'limited',
      attempts_allowed: exam.attempts_allowed || 1,
      show_certificates: !!exam.show_certificates,
      show_ranking: !!exam.show_ranking,
      certificate_subject: exam.certificate_subject || ''
    });
    fetchQuestions(exam.id);
    setQData(emptyQuestion());
    setShowAdd(true);
  };

  const syncQuestionOptions = (type: string) => {
    if (type === 'true_false') return [{ text: 'صح', isCorrect: false }, { text: 'خطأ', isCorrect: false }];
    if (type === 'essay') return [];
    return qData.options?.length ? qData.options : emptyQuestion().options;
  };

  const validateQuestion = () => {
    if (!String(qData.content || '').trim()) {
      alert('اكتب نص السؤال أولاً');
      return false;
    }
    if (qData.type !== 'essay') {
      const filledOptions = qData.options.filter((o: any) => String(o.text || '').trim());
      if (filledOptions.length < 2) {
        alert('يجب إضافة خيارين على الأقل');
        return false;
      }
      const correctCount = filledOptions.filter((o: any) => o.isCorrect).length;
      if (correctCount !== 1) {
        alert('حدد إجابة صحيحة واحدة فقط');
        return false;
      }
    }
    return true;
  };

  const addQuestionToDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateQuestion()) return;
    const normalized = {
      ...qData,
      content: String(qData.content || '').trim(),
      points: Number(qData.points || 1),
      options: qData.type === 'essay' ? [] : qData.options.filter((o: any) => String(o.text || '').trim()).map((o: any) => ({ text: String(o.text).trim(), isCorrect: !!o.isCorrect })),
      tempId: (qData as any).tempId || Date.now() + Math.random()
    };
    setDraftQuestions((prev) => {
      const exists = prev.some((q: any) => q.tempId === normalized.tempId);
      return exists ? prev.map((q: any) => q.tempId === normalized.tempId ? normalized : q) : [...prev, normalized];
    });
    setQData(emptyQuestion());
  };

  const editDraftQuestion = (question: any) => {
    setQData({ ...question, options: question.options?.length ? question.options : syncQuestionOptions(question.type) });
  };

  const removeDraftQuestion = (tempId: any) => {
    setDraftQuestions((prev) => prev.filter((q: any) => q.tempId !== tempId));
    if ((qData as any).tempId === tempId) setQData(emptyQuestion());
  };

  const buildExamPayload = () => {
    const linkedLesson = lessons.find((lesson: any) => String(lesson.id) === String(formData.lesson_id));
    return {
      title: formData.title,
      lesson_id: formData.lesson_id === '' ? null : Number(formData.lesson_id),
      grade: linkedLesson?.grade || formData.grade,
      time_limit: Number(formData.time_limit),
      pass_mark: Number(formData.pass_mark),
      start_date: formData.start_date ? `${formData.start_date}T${formData.start_time || '00:00'}` : null,
      end_date: formData.end_date ? `${formData.end_date}T${formData.end_time || '23:59'}` : null,
      exam_type: formData.exam_type,
      term_scope: normalizeTermScope(formData.term_scope, defaultEditableTerm),
      category: formData.category || 'نحو',
      related_lesson_ids: formData.exam_type === 'comprehensive' ? formData.related_lesson_ids : [],
      attempts_mode: formData.attempts_mode || 'limited',
      attempts_allowed: formData.attempts_mode === 'unlimited' ? null : Number(formData.attempts_allowed || 1),
      show_certificates: !!(formData as any).show_certificates,
      show_ranking: !!(formData as any).show_ranking,
      certificate_subject: String((formData as any).certificate_subject || '').trim()
    };
  };

  const saveExamWithQuestions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return alert('عنوان الامتحان مطلوب');
    if (!draftQuestions.length) return alert('أضف سؤالاً واحداً على الأقل قبل نشر الامتحان');
    const payload = buildExamPayload();
    const url = editingExam ? `/api/exams/${editingExam.id}` : '/api/exams';
    const method = editingExam ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res) return;
    const data = await res.json();
    if (!res.ok) return alert(data?.error || 'تعذر حفظ بيانات الامتحان');
    const examId = editingExam?.id || data?.id;

    if (editingExam) {
      const existingRes = await apiFetch(`/api/exams/${examId}`);
      if (existingRes) {
        const existingData = await existingRes.json();
        const existingQuestions = Array.isArray(existingData.questions) ? existingData.questions : [];
        for (const question of existingQuestions) {
          await apiFetch(`/api/questions/${question.id}`, { method: 'DELETE' });
        }
      }
    }

    for (const question of draftQuestions) {
      const qRes = await apiFetch(`/api/exams/${examId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: question.type,
          content: question.content,
          points: question.points,
          options: question.type === 'essay' ? [] : question.options
        })
      });
      if (!qRes || !qRes.ok) {
        const err = qRes ? await qRes.json().catch(() => ({})) : {};
        alert(err?.error || 'تم حفظ الامتحان لكن حدثت مشكلة أثناء حفظ بعض الأسئلة');
        return;
      }
    }

    const publishRes = await apiFetch(`/api/exams/${examId}/publish`, { method: 'POST' });
    if (!publishRes || !publishRes.ok) {
      const err = publishRes ? await publishRes.json().catch(() => ({})) : {};
      return alert(err?.error || 'تم حفظ البيانات لكن تعذر نشر الامتحان الآن');
    }

    setShowAdd(false);
    resetExamForm();
    fetchData();
    alert(editingExam ? 'تم تحديث الامتحان ونشره كاملًا بعد إضافة الأسئلة' : 'تم نشر الامتحان كاملًا بالأسئلة بنجاح');
  };

  const termAwareLessons = lessons.filter((lesson: any) => isItemVisibleForActiveTerm(lesson.term_scope, activeTermMode));
  const termAwareExams = exams.filter((exam: any) => isItemVisibleForActiveTerm(exam.term_scope || exam.lesson_term_scope, activeTermMode));
  const visibleTermOptions = getAvailableTermOptions(activeTermMode, { includeAll: true });
  const editableTermOptions = getAvailableTermOptions(activeTermMode);

  const filteredExams = termAwareExams.filter((exam: any) => {
    const examGrade = String(exam.exam_grade || exam.grade || exam.lesson_grade || '');
    const examTerm = String(exam.term_scope || exam.lesson_term_scope || 'term_1');
    const lessonAccess = String(exam.lesson_type || '').trim();
    const status = String(exam.status || 'published').trim();
    const matchesGrade = !gradeFilter || examGrade === gradeFilter;
    const matchesType = !examTypeFilter || String(exam.exam_type || 'lesson') === examTypeFilter;
    const matchesLessonAccess = !lessonAccessFilter || lessonAccess === lessonAccessFilter;
    const matchesTerm = !termFilter || examTerm === termFilter;
    const matchesCategory = !categoryFilter || String(exam.category || exam.exam_category || 'نحو') === categoryFilter;
    const matchesStatus = !statusFilter || status === statusFilter;
    const q = String(searchQuery || '').trim().toLowerCase();
    const matchesSearch = !q || [exam.title, exam.lesson_title, ...(Array.isArray(exam.lesson_titles) ? exam.lesson_titles : [])].join(' ').toLowerCase().includes(q);
    return matchesGrade && matchesType && matchesLessonAccess && matchesTerm && matchesCategory && matchesStatus && matchesSearch;
  });

  const publishExam = async (examId: number) => {
    const publishRes = await apiFetch(`/api/exams/${examId}/publish`, { method: 'POST' });
    if (!publishRes) return;
    const data = await publishRes.json().catch(() => ({}));
    if (!publishRes.ok) {
      alert(data?.error || 'تعذر نشر الامتحان الآن');
      return;
    }
    fetchData();
    alert('تم نشر الامتحان بنجاح');
  };

  const deleteExam = (id: number) => {
    setConfirmConfig({
      isOpen: true,
      title: 'حذف الامتحان',
      message: 'هل أنت متأكد من حذف هذا الامتحان؟ سيتم حذف جميع الأسئلة والنتائج المرتبطة به.',
      onConfirm: async () => {
        const res = await apiFetch(`/api/exams/${id}`, { method: 'DELETE' });
        if (res && res.ok) fetchData();
      }
    });
  };

  return (
    <>
      <AnimatedGradientBg />
      <div className="relative z-10 space-y-8">
        {/* HERO HEADER - Floating with glow */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-3">
              <motion.h2 
                className="text-4xl md:text-5xl font-black bg-gradient-to-r from-white via-blue-100 to-cyan-100 bg-clip-text text-transparent"
                animate={{ opacity: [0.9, 1, 0.9] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                إدارة الامتحانات
              </motion.h2>
              <p className="text-slate-300 font-bold text-lg leading-relaxed max-w-2xl">
                منصة متقدمة لإنشاء وإدارة الامتحانات مع تجربة ثنائية الاتجاه لا مثيل لها
              </p>
            </div>
            <GlowEffect intensity={1.2}>
              <motion.button
                onClick={openCreateModal}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-8 py-4 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-black rounded-2xl shadow-2xl hover:shadow-cyan-500/50 transition-all duration-300 relative"
              >
                <span className="relative z-10 flex items-center gap-2">
                  <Sparkles size={20} />
                  إنشاء امتحان جديد
                </span>
              </motion.button>
            </GlowEffect>
          </div>
        </motion.div>

        {/* FORM MODAL - Glass morphism */}
        {showAdd && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="relative backdrop-blur-xl bg-slate-950/40 border border-blue-500/20 rounded-3xl p-6 md:p-10 shadow-2xl space-y-8 overflow-hidden group"
          >
            {/* Glow border effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 via-transparent to-cyan-500/20 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            
            <form onSubmit={saveExamWithQuestions} className="relative z-10 space-y-8">
              {/* Form header */}
              <div className="space-y-2 pb-4 border-b border-slate-700/50">
                <h3 className="text-2xl font-black text-white">{editingExam ? 'تعديل الامتحان' : 'إنشاء امتحان جديد'}</h3>
                <p className="text-slate-400">أضف كل تفاصيل الامتحان والأسئلة معاً</p>
              </div>

              {/* Basic Info Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">عنوان الامتحان</label>
                  <input 
                    className="w-full p-4 bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold transition-all duration-300"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="مثلاً: اختبار الوحدة الأولى"
                    required
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">نوع الامتحان</label>
                  <CustomDropdown
                    value={formData.exam_type}
                    onChange={(value) => setFormData({ ...formData, exam_type: value, lesson_id: value === 'lesson' ? formData.lesson_id : '', related_lesson_ids: value === 'comprehensive' ? formData.related_lesson_ids : [] })}
                    options={[
                      { value: 'lesson', label: 'امتحان على درس واحد' },
                      { value: 'comprehensive', label: 'امتحان شامل على أكثر من درس' }
                    ]}
                    placeholder="نوع الامتحان"
                  />
                </motion.div>
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.18 }} className="space-y-3 lg:col-span-2">
                  {formData.exam_type === 'lesson' ? (<>
                    <label className="text-sm font-black text-slate-200 uppercase tracking-wide">الدرس المرتبط</label>
                    <CustomDropdown
                      value={formData.lesson_id}
                      onChange={(value) => {
                        const linkedLesson = lessons.find((lesson: any) => String(lesson.id) === value);
                        setFormData({ ...formData, lesson_id: value, grade: linkedLesson?.grade || formData.grade });
                      }}
                      options={[{ value: '', label: 'اختر الدرس' }, ...lessons.map((lesson: any) => ({ value: lesson.id.toString(), label: lesson.title }))]}
                      placeholder="اختر الدرس"
                    />
                  </>) : (<>
                    <label className="text-sm font-black text-slate-200 uppercase tracking-wide">الدروس الداخلة في الامتحان الشامل</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-2xl border border-slate-700 bg-slate-900/40 p-4 max-h-64 overflow-auto">
                      {lessons.filter((lesson: any) => lesson.grade === formData.grade).map((lesson: any) => {
                        const checked = formData.related_lesson_ids.includes(Number(lesson.id));
                        return <label key={lesson.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-white font-bold">
                          <input type="checkbox" checked={checked} onChange={(e) => setFormData({ ...formData, related_lesson_ids: e.target.checked ? [...formData.related_lesson_ids, Number(lesson.id)] : formData.related_lesson_ids.filter((id: number) => id !== Number(lesson.id)) })} />
                          <span>{lesson.title}</span>
                        </label>
                      })}
                    </div>
                  </>)}
                </motion.div>
              </div>

              {/* Grade and Scores */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-6">
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">الصف الدراسي</label>
                  <CustomDropdown
                    value={formData.grade}
                    onChange={(value) => setFormData({ ...formData, grade: value })}
                    options={[
                      { value: '1st_prep', label: 'الأول الإعدادي' },
                      { value: '2nd_prep', label: 'الثاني الإعدادي' },
                      { value: '3rd_prep', label: 'الثالث الإعدادي' },
                      { value: '1st_sec', label: 'الأول الثانوي' },
                      { value: '2nd_sec', label: 'الثاني الثانوي' },
                      { value: '3rd_sec', label: 'الثالث الثانوي' }
                    ]}
                    placeholder="اختر الصف الدراسي"
                    disabled={!!formData.lesson_id}
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">نوع عدد مرات الدخول</label>
                  <CustomDropdown
                    value={(formData as any).attempts_mode || 'limited'}
                    onChange={(value) => setFormData({ ...formData, attempts_mode: value, attempts_allowed: value === 'unlimited' ? 1 : ((formData as any).attempts_allowed || 1) })}
                    options={[
                      { value: 'limited', label: 'عدد دخول محدد' },
                      { value: 'unlimited', label: 'مفتوح بدون حد' }
                    ]}
                    placeholder="اختر نوع الدخول"
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">عدد المحاولات</label>
                  {(formData as any).attempts_mode === 'unlimited' ? (
                    <div className="w-full p-4 bg-emerald-500/10 border border-emerald-400/30 text-emerald-100 rounded-xl font-bold">هذا الامتحان مفتوح بدون عدد دخول محدد</div>
                  ) : (
                    <input 
                      type="number"
                      min="1"
                      className="w-full p-4 bg-slate-900/50 border border-slate-700 text-white rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold transition-all duration-300"
                      value={(formData as any).attempts_allowed || 1}
                      onChange={(e) => setFormData({ ...formData, attempts_allowed: Number(e.target.value) })}
                      placeholder="مثلاً 1 أو 2 أو 3"
                    />
                  )}
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">الشهادات والترتيب</label>
                  <div className="grid grid-cols-1 gap-3">
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/50 px-4 py-4 text-white font-bold">
                      <span>تفعيل شهادات التقدير</span>
                      <input type="checkbox" checked={!!(formData as any).show_certificates} onChange={(e) => setFormData({ ...formData, show_certificates: e.target.checked })} />
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/50 px-4 py-4 text-white font-bold">
                      <span>تفعيل الترتيب والمراكز</span>
                      <input type="checkbox" checked={!!(formData as any).show_ranking} onChange={(e) => setFormData({ ...formData, show_ranking: e.target.checked })} />
                    </label>
                  </div>
                </motion.div>

                {!!(formData as any).show_certificates ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="space-y-3"
                  >
                    <label className="text-sm font-black text-slate-200 uppercase tracking-wide">اسم المادة على الشهادة</label>
                    <input 
                      className="w-full p-4 bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold transition-all duration-300"
                      value={(formData as any).certificate_subject || ''}
                      onChange={(e) => setFormData({ ...formData, certificate_subject: e.target.value })}
                      placeholder="مثلاً: اللغة العربية"
                    />
                  </motion.div>
                ) : null}

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">مدة الامتحان (دقائق)</label>
                  <input 
                    type="number"
                    min="1"
                    className="w-full p-4 bg-slate-900/50 border border-slate-700 text-white rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold transition-all"
                    value={formData.time_limit}
                    onChange={(e) => setFormData({ ...formData, time_limit: Number(e.target.value) })}
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">درجة النجاح %</label>
                  <input 
                    type="number"
                    min="0"
                    max="100"
                    className="w-full p-4 bg-slate-900/50 border border-slate-700 text-white rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold transition-all"
                    value={formData.pass_mark}
                    onChange={(e) => setFormData({ ...formData, pass_mark: Number(e.target.value) })}
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">الترم</label>
                  <CustomDropdown
                    value={formData.term_scope}
                    onChange={(value) => setFormData({ ...formData, term_scope: normalizeTermScope(value) })}
                    options={editableTermOptions}
                    placeholder="اختر الترم"
                  />
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.36 }}
                  className="space-y-3"
                >
                  <label className="text-sm font-black text-slate-200 uppercase tracking-wide">القسم</label>
                  <CustomDropdown
                    value={formData.category || 'نحو'}
                    onChange={(value) => setFormData({ ...formData, category: value || 'نحو' })}
                    options={LESSON_CATEGORY_OPTIONS.filter((option) => option.value)}
                    placeholder="اختر القسم"
                  />
                </motion.div>
              </div>

              {/* Date/Time Grid */}
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-slate-200 tracking-wide">موعد الامتحان</h4>
                    <p className="text-xs text-slate-400 mt-1">التاريخ يظهر بالعربي يوم / شهر / سنة مع اختيار وقت أكثر وضوحًا.</p>
                  </div>
                  <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/10 px-4 py-2 text-xs font-black text-cyan-100">
                    {formData.start_date ? `${formatArabicDateVerbose(`${formData.start_date}T00:00:00`)} • ${formatArabicTimeVerbose(formData.start_time || '00:00')}` : 'حدد البداية'}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  <ModernDateField label="تاريخ البداية" value={formData.start_date} min="" helper="يوم / شهر / سنة" onChange={(e: any) => setFormData({ ...formData, start_date: e.target.value })} />
                  <ModernTimeField label="وقت البداية" value={formData.start_time} helper="حدد ساعة البدء" onChange={(e: any) => setFormData({ ...formData, start_time: e.target.value })} quickOptions={['08:00', '10:00', '13:00', '18:00']} />
                  <ModernDateField label="تاريخ النهاية" value={formData.end_date} min={formData.start_date || ''} helper="يوم / شهر / سنة" onChange={(e: any) => setFormData({ ...formData, end_date: e.target.value })} />
                  <ModernTimeField label="وقت النهاية" value={formData.end_time} helper="حدد وقت الإغلاق" onChange={(e: any) => setFormData({ ...formData, end_time: e.target.value })} quickOptions={['12:00', '15:00', '20:00', '23:59']} />
                </div>
              </div>

              {/* Questions Section - Premium card */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="relative backdrop-blur bg-gradient-to-br from-slate-900/60 to-slate-950/60 border border-blue-500/30 rounded-2xl p-6 space-y-6 group"
              >
                {/* Animated glow border */}
                <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none bg-gradient-to-r from-blue-500/30 via-transparent to-cyan-500/30 blur-lg" />
                
                <div className="relative z-10 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-black text-white">بناء الأسئلة</h3>
                      <p className="text-sm text-slate-400 mt-1">أضف الأسئلة قبل نشر الامتحان</p>
                    </div>
                    <motion.div 
                      className="px-4 py-2 bg-gradient-to-r from-blue-500/30 to-cyan-500/30 border border-blue-500/50 rounded-lg"
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <span className="text-cyan-300 font-black">?{draftQuestions.length} أسئلة</span>
                    </motion.div>
                  </div>

                  {/* Questions Grid */}
                  <div className="grid grid-cols-1 xl:grid-cols-[0.9fr,1.1fr] gap-6">
                    {/* Question Builder */}
                    <motion.div 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.45 }}
                      className="space-y-4"
                    >
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-300 uppercase">نوع السؤال</label>
                        <CustomDropdown
                          value={qData.type}
                          onChange={(value) => setQData({ ...qData, type: value, options: value === 'essay' ? [] : value === 'true_false' ? [{ text: 'صح', isCorrect: false }, { text: 'خطأ', isCorrect: false }] : emptyQuestion().options })}
                          options={[
                            { value: 'mcq', label: 'اختياري' },
                            { value: 'true_false', label: 'صح / خطأ' },
                            { value: 'essay', label: 'مقالي' }
                          ]}
                          placeholder="اختر نوع السؤال"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-300 uppercase">نص السؤال</label>
                        <textarea 
                          className="w-full min-h-32 p-4 bg-slate-900/60 border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold resize-none transition-all"
                          value={qData.content}
                          onChange={(e) => setQData({ ...qData, content: e.target.value })}
                          placeholder="اكتب السؤال هنا"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-300 uppercase">الدرجة</label>
                        <input 
                          type="number"
                          min="1"
                          className="w-full p-3 bg-slate-900/60 border border-slate-700 text-white rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold"
                          value={qData.points}
                          onChange={(e) => setQData({ ...qData, points: Number(e.target.value) })}
                        />
                      </div>

                      {qData.type !== 'essay' && (
                        <div className="space-y-3">
                          <label className="text-xs font-black text-slate-300 uppercase">الخيارات</label>
                          {qData.options.map((option: any, index: number) => (
                            <motion.div 
                              key={index}
                              whileHover={{ scale: 1.02 }}
                              className="flex items-center gap-2"
                            >
                              <motion.button 
                                type="button"
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => setQData({ ...qData, options: qData.options.map((opt: any, i: number) => ({ ...opt, isCorrect: i === index })) })}
                                className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-all ${option.isCorrect ? 'bg-gradient-to-br from-emerald-500 to-cyan-500 border-emerald-400 text-white shadow-lg shadow-emerald-500/50' : 'bg-slate-900/50 border-slate-700 text-slate-500 hover:border-blue-500'}`}
                              >
                                <Check size={18} />
                              </motion.button>
                              <input 
                                className="flex-1 p-3 bg-slate-900/50 border border-slate-700 text-white placeholder-slate-600 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 outline-none font-bold"
                                value={option.text}
                                onChange={(e) => setQData({ ...qData, options: qData.options.map((opt: any, i: number) => i === index ? { ...opt, text: e.target.value } : opt) })}
                                placeholder={`الخيار ${index + 1}`}
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-3 pt-2">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={addQuestionToDraft}
                          type="button"
                          className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-black rounded-lg hover:shadow-lg hover:shadow-cyan-500/50 transition-all"
                        >
                          {qData.tempId ? '✓ تحديث السؤال' : '+ إضافة السؤال'}
                        </motion.button>
                        {qData.tempId && (
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            onClick={() => setQData(emptyQuestion())}
                            type="button"
                            className="px-6 py-3 bg-slate-800 text-slate-300 font-black rounded-lg border border-slate-700 hover:border-blue-500 transition-all"
                          >
                            إلغاء
                          </motion.button>
                        )}
                      </div>
                    </motion.div>

                    {/* Questions Preview */}
                    <motion.div 
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 }}
                      className="space-y-3 max-h-96 overflow-y-auto pr-2"
                    >
                      {draftQuestions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <FileText size={40} className="text-slate-700 mb-3" />
                          <p className="text-slate-400 font-bold">ابدأ بإضافة الأسئلة</p>
                        </div>
                      ) : (
                        draftQuestions.map((question: any, index: number) => (
                          <motion.div
                            key={question.tempId}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 + index * 0.05 }}
                            whileHover={{ scale: 1.02, x: 5 }}
                            className="relative group p-4 bg-slate-900/30 border border-slate-700 rounded-lg hover:border-blue-500/50 cursor-pointer transition-all"
                          >
                            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg bg-gradient-to-r from-blue-500/10 to-cyan-500/10" />
                            <div className="relative z-10">
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex-1">
                                  <span className="text-xs font-black text-cyan-400 uppercase">سؤال {index + 1} • {question.points}pt</span>
                                  <p className="text-sm font-bold text-white mt-1 line-clamp-2">{question.content}</p>
                                </div>
                                <div className="flex gap-1">
                                  <motion.button
                                    whileHover={{ scale: 1.2 }}
                                    onClick={() => editDraftQuestion(question)}
                                    type="button"
                                    className="p-1 text-blue-400 hover:text-blue-300"
                                  >
                                    <Edit2 size={16} />
                                  </motion.button>
                                  <motion.button
                                    whileHover={{ scale: 1.2 }}
                                    onClick={() => removeDraftQuestion(question.tempId)}
                                    type="button"
                                    className="p-1 text-rose-400 hover:text-rose-300"
                                  >
                                    <Trash2 size={16} />
                                  </motion.button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        ))
                      )}
                    </motion.div>
                  </div>
                </div>
              </motion.div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-4 pt-4">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="submit"
                  className="flex-1 min-w-48 px-6 py-4 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-black rounded-xl shadow-lg shadow-cyan-500/50 hover:shadow-cyan-500/70 transition-all"
                >
                  {editingExam ? '✓ حفظ التحديثات' : '+ نشر الامتحان'}
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={() => {
                    setShowAdd(false);
                    resetExamForm();
                  }}
                  type="button"
                  className="flex-1 min-w-48 px-6 py-4 bg-slate-900/50 text-slate-300 font-black rounded-xl border border-slate-700 hover:border-slate-600 transition-all"
                >
                  إلغاء
                </motion.button>
              </div>
            </form>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="backdrop-blur-xl bg-slate-950/45 border border-slate-800/80 rounded-3xl p-5 md:p-6 space-y-4"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h3 className="text-xl font-black text-white">تنظيم وعرض الامتحانات</h3>
              <p className="text-slate-400 text-sm mt-1">فلترة سريعة حسب الصف، القسم، نوع الامتحان، نوع الوصول، الترم، وحالة النشر.</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-xs font-black text-cyan-100">
              <Sparkles size={14} />
              إجمالي النتائج: {filteredExams.length} امتحان
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
            <CustomDropdown value={gradeFilter} onChange={setGradeFilter} options={[{ value: '', label: 'كل الصفوف' }, ...gradeOptions.filter((item:any) => item.value)]} placeholder="فلترة الصف" />
            <CustomDropdown value={examTypeFilter} onChange={setExamTypeFilter} options={[{ value: '', label: 'كل الامتحانات' }, { value: 'lesson', label: 'امتحانات الدروس' }, { value: 'comprehensive', label: 'امتحانات شاملة' }]} placeholder="نوع الامتحان" />
            <CustomDropdown value={lessonAccessFilter} onChange={setLessonAccessFilter} options={[{ value: '', label: 'مجاني / مدفوع / بكود' }, { value: 'free', label: 'مجاني' }, { value: 'paid', label: 'مدفوع' }, { value: 'code', label: 'بكود' }]} placeholder="نوع الوصول" />
            <CustomDropdown value={termFilter} onChange={setTermFilter} options={visibleTermOptions} placeholder="الترم" />
            <CustomDropdown value={categoryFilter} onChange={setCategoryFilter} options={LESSON_CATEGORY_OPTIONS} placeholder="القسم" />
            <CustomDropdown value={statusFilter} onChange={setStatusFilter} options={[{ value: '', label: 'كل الحالات' }, { value: 'published', label: 'منشور' }, { value: 'draft', label: 'مسودة' }]} placeholder="حالة النشر" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => { setGradeFilter(''); setExamTypeFilter(initialExamType || ''); setLessonAccessFilter(''); setTermFilter(''); setCategoryFilter(''); setStatusFilter(''); }}
              className="px-4 py-2 rounded-2xl border border-slate-700 bg-slate-900/60 text-slate-200 font-black hover:border-cyan-500/40 transition-all"
            >
              إعادة ضبط الفلاتر
            </button>
            <span className="text-xs text-slate-400">البحث العام من الشريط العلوي ما زال يعمل مع هذه الفلاتر.</span>
          </div>
        </motion.div>

        {/* EXAMS GRID - Premium cards with glow */}
        <motion.div 
          layout
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          {filteredExams.map((exam: any, index: number) => (
            <motion.div
              key={exam.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + index * 0.1 }}
              whileHover={{ y: -8 }}
              className="relative group"
            >
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 via-cyan-500 to-blue-500 rounded-2xl opacity-0 group-hover:opacity-50 blur transition-all duration-500 group-hover:duration-200 animate-pulse" />
              
              <div className="relative backdrop-blur-xl bg-slate-950/60 border border-slate-700/50 group-hover:border-cyan-500/50 rounded-2xl p-6 space-y-4 transition-all duration-300 h-full flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <h3 className="text-xl font-black text-white group-hover:text-cyan-200 transition-colors">{exam.title}</h3>
                    <p className="text-sm text-slate-400 mt-2">{exam.lesson_title || 'امتحان عام'} • {getGradeLabel(exam.grade || exam.exam_grade || exam.lesson_grade)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black ${String(exam.exam_type || 'lesson') === 'comprehensive' ? 'bg-fuchsia-500/20 text-fuchsia-100 border border-fuchsia-500/30' : 'bg-blue-500/20 text-blue-100 border border-blue-500/30'}`}>{String(exam.exam_type || 'lesson') === 'comprehensive' ? 'شامل' : 'درس'}</span>
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black ${String(exam.lesson_type || '') === 'free' ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-500/30' : String(exam.lesson_type || '') === 'paid' ? 'bg-amber-500/20 text-amber-100 border border-amber-500/30' : String(exam.lesson_type || '') === 'code' ? 'bg-violet-500/20 text-violet-100 border border-violet-500/30' : 'bg-slate-700/60 text-slate-200 border border-slate-600/50'}`}>{String(exam.lesson_type || '') === 'free' ? 'مجاني' : String(exam.lesson_type || '') === 'paid' ? 'مدفوع' : String(exam.lesson_type || '') === 'code' ? 'بكود' : 'غير مرتبط'}</span>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-cyan-500/20 text-cyan-100 border border-cyan-500/30">{getTermLabel(exam.term_scope || exam.lesson_term_scope)}</span>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-amber-500/20 text-amber-100 border border-amber-500/30">{exam.category || exam.exam_category || 'نحو'}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <motion.button
                      whileHover={{ scale: 1.2, rotate: 10 }}
                      onClick={() => openEditMeta(exam)}
                      className="p-2 text-blue-400 hover:text-blue-300 bg-slate-900/50 rounded-lg transition-all"
                    >
                      <Edit2 size={18} />
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.2, rotate: 10 }}
                      onClick={() => deleteExam(exam.id)}
                      className="p-2 text-rose-400 hover:text-rose-300 bg-slate-900/50 rounded-lg transition-all"
                    >
                      <Trash2 size={18} />
                    </motion.button>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    { label: 'المدة', value: `${exam.time_limit} دقيقة`, icon: Clock },
                    { label: 'المحاولات', value: `${exam.results_count} طالب`, icon: Users },
                    { label: 'الأسئلة', value: exam.questions_count || 0, icon: FileText },
                    { label: 'الحالة', value: String(exam.status || 'published') === 'published' ? 'منشور' : 'مسودة', icon: Sparkles }
                  ].map((stat, i) => {
                    const Icon = stat.icon;
                    return (
                      <motion.div
                        key={i}
                        whileHover={{ scale: 1.05 }}
                        className="p-3 bg-gradient-to-br from-slate-900/40 to-slate-950/60 border border-slate-700/50 rounded-lg hover:border-cyan-500/30 transition-all"
                      >
                        <div className="flex items-center gap-2">
                          <Icon size={14} className="text-cyan-400" />
                          <span className="text-xs text-slate-400">{stat.label}</span>
                        </div>
                        <p className="text-white font-black mt-1">{stat.value}</p>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-auto pt-4">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => openEditMeta(exam)}
                    className="px-4 py-3 bg-slate-900/60 border border-slate-700 text-slate-200 font-black rounded-lg hover:border-blue-500 hover:text-white transition-all"
                  >
                    تعديل
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setShowResults(exam)}
                    className="px-4 py-3 bg-gradient-to-r from-blue-600/50 to-cyan-600/50 border border-cyan-500/30 text-white font-black rounded-lg hover:from-blue-600 hover:to-cyan-600 transition-all shadow-lg shadow-cyan-500/20"
                  >
                    النتائج
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => publishExam(exam.id)}
                    disabled={String(exam.status || 'published') === 'published'}
                    className={`px-4 py-3 font-black rounded-lg transition-all ${String(exam.status || 'published') === 'published' ? 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-200 cursor-not-allowed' : 'bg-gradient-to-r from-emerald-600/60 to-green-500/60 border border-emerald-400/40 text-white hover:from-emerald-600 hover:to-green-500 shadow-lg shadow-emerald-500/20'}`}
                  >
                    {String(exam.status || 'published') === 'published' ? 'منشور بالفعل' : 'نشر الامتحان'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* RESULTS MODAL - Glass morphism with advanced effects */}
        {showResults && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md p-4 overflow-y-auto flex items-center justify-center"
            onClick={() => setShowResults(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full backdrop-blur-xl bg-slate-950/80 border border-blue-500/30 rounded-3xl shadow-2xl overflow-hidden"
            >
              {/* Glow effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-cyan-500/10 pointer-events-none" />
              
              <div className="relative z-10 p-6 md:p-10 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-3xl font-black text-white">نتائج الامتحان</h3>
                    <p className="text-slate-400 mt-2">{showResults.title}</p>
                  </div>
                  <motion.button
                    whileHover={{ rotate: 90 }}
                    onClick={() => setShowResults(null)}
                    className="p-2 text-slate-400 hover:text-white transition-colors"
                  >
                    <X size={24} />
                  </motion.button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[1fr,1fr] gap-6">
                  {/* Results List */}
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {results.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12">
                        <Users size={48} className="text-slate-700 mb-4" />
                        <p className="text-slate-400 font-bold">لا توجد نتائج بعد</p>
                      </div>
                    ) : (
                      results.map((result: any, idx: number) => (
                        <motion.button
                          key={result.id || `${result.user_id}-${result.exam_id}`}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          whileHover={{ scale: 1.02, x: 5 }}
                          onClick={() => fetchResultDetails(result)}
                          className="relative w-full group"
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg opacity-0 group-hover:opacity-100 blur transition-opacity" />
                          <div className="relative p-4 bg-slate-900/50 border border-slate-700/50 group-hover:border-cyan-500/50 rounded-lg transition-all text-right space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-black text-white">{result.student_name}</p>
                                <p className="text-xs text-slate-400 mt-1">{getGradeLabel(result.student_grade)}</p>
                              </div>
                              <motion.div 
                                className={`px-3 py-1 rounded-full font-black text-sm ${result.status === 'pass' ? 'bg-emerald-500/30 border border-emerald-500/50 text-emerald-200' : result.status === 'pending_review' ? 'bg-amber-500/30 border border-amber-500/50 text-amber-200' : 'bg-rose-500/30 border border-rose-500/50 text-rose-200'}`}
                              >
                                {result.status === 'pass' ? '✓ ناجح' : result.status === 'pending_review' ? '⏳ بانتظار المراجعة' : '✗ لم يجتز'}
                              </motion.div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="px-2 py-1 bg-slate-900/50 rounded text-slate-300">الدرجة: {result.score ?? 0}/{result.total_possible ?? 0}</div>
                              <div className="px-2 py-1 bg-slate-900/50 rounded text-slate-300">{new Date(result.completed_at).toLocaleDateString('ar-EG')}</div>
                            </div>
                          </div>
                        </motion.button>
                      ))
                    )}
                  </div>

                  {/* Details Panel */}
                  <div>
                    {selectedResult ? (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative group"
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg opacity-0 group-hover:opacity-100 blur transition-opacity" />
                        <div className="relative p-6 bg-slate-900/50 border border-slate-700/50 group-hover:border-cyan-500/50 rounded-lg space-y-4 transition-all max-h-96 overflow-y-auto">
                          <div className="space-y-2">
                            <h4 className="text-lg font-black text-white">تفاصيل الطالب</h4>
                            <p className="text-sm text-slate-400">{selectedResult.student_name}</p>
                          </div>

                          <div className="space-y-3">
                            {resultQuestions.map((question: any, idx: number) => {
                              const essay = selectedResult.essays?.find((item: any) => item.question_content === question.content);
                              return (
                                <motion.div
                                  key={question.id}
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  transition={{ delay: idx * 0.05 }}
                                  className="p-3 bg-slate-900/30 border border-slate-700/50 rounded-lg"
                                >
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="text-xs font-black text-cyan-400 uppercase">سؤال {idx + 1}</span>
                                    {question.type === 'essay' && <span className="text-xs text-amber-400">مقالي</span>}
                                  </div>
                                  <p className="text-sm font-bold text-white">{question.content}</p>
                                  {essay && <p className="text-xs text-slate-300 mt-2 p-2 bg-slate-900/50 rounded">الإجابة: {essay.essay_answer || 'لم يكتب'}</p>}
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <FileText size={48} className="text-slate-700 mb-4" />
                        <p className="text-slate-400 font-bold">اختر طالباً لعرض التفاصيل</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        <ConfirmModal isOpen={confirmConfig.isOpen} onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })} onConfirm={confirmConfig.onConfirm} title={confirmConfig.title} message={confirmConfig.message} />
      </div>
    </>
  );
};

const ManageCodes = () => {
  const activeTermMode = useActiveTermMode(true);
  const emptyForm = { code: '', code_prefix: '', batch_count: '1', lesson_id: '', usage_limit: '', expiry_date: '', code_type: 'lesson', grade: '', term_scope: 'none', duration_days: '', courses_limit: '', lessons_limit: '' };
  const [codes, setCodes] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isExportingBatchPdf, setIsExportingBatchPdf] = useState(false);
  const [isExportingListPdf, setIsExportingListPdf] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<any>({ isOpen: false, onConfirm: () => {}, title: '', message: '' });
  const [filterGrade, setFilterGrade] = useState('');
  const [filterCodeType, setFilterCodeType] = useState('');
  const [filterTermScope, setFilterTermScope] = useState('');
  const [latestBatch, setLatestBatch] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>(emptyForm);
  const latestBatchRef = useRef<HTMLDivElement>(null);
  const { apiFetch } = useAuth();

  const codeTypeOptions = useMemo(() => buildUniqueDropdownOptions([
    { value: 'lesson', label: 'كود درس واحد' },
    { value: 'lessons_bundle', label: 'عدد دروس' },
    { value: 'courses_bundle', label: 'عدد كورسات' },
    { value: 'term', label: 'كود ترم' },
    { value: 'annual', label: 'كود سنوي' }
  ]), []);
  const manageCodeGradeOptions = useMemo(() => buildUniqueDropdownOptions([{ value: '', label: 'اختر الصف...' }, ...gradeOptions]), []);
  const filterGradeOptions = useMemo(() => buildUniqueDropdownOptions(gradeOptions), []);

  const codeTypeMeta: any = {
    lesson: { title: 'كود درس واحد', description: 'يفتح درسًا واحدًا محددًا للطالب.' },
    lessons_bundle: { title: 'كود عدد دروس', description: 'يفتح عددًا محددًا من دروس الصف.' },
    courses_bundle: { title: 'كود عدد كورسات', description: 'يفتح محتوى عدد محدد من الكورسات داخل الصف.' },
    term: { title: 'كود ترم', description: 'يفتح محتوى الترم المحدد أو يعمل ككود عام بدون ترم حسب الإعداد.' },
    annual: { title: 'كود سنوي', description: 'يفتح كل دروس الصف طوال المدة أو حتى نهاية الاشتراك.' }
  };

  const normalizeCodeRecord = useCallback((item: any) => ({
    ...item,
    code: String(item?.code || '').trim().toUpperCase(),
    code_type: String(item?.code_type || 'lesson'),
    grade: String(item?.grade || ''),
    term_scope: normalizeTermScope(item?.term_scope, 'none', true),
  }), []);

  const normalizeLessonRecord = useCallback((item: any) => ({
    ...item,
    id: item?.id,
    title: String(item?.title || '').trim(),
    grade: String(item?.grade || ''),
    term_scope: normalizeTermScope(item?.term_scope, 'none', true),
  }), []);

  const dedupeCodes = useCallback((items: any[]) => dedupeCollectionByKey<any>(
    Array.isArray(items) ? items.map(normalizeCodeRecord) : [],
    (item) => String(item?.id || item?.code || `${item?.code_type}-${item?.grade}-${item?.created_at || ''}`)
  ), [normalizeCodeRecord]);

  const dedupeLessons = useCallback((items: any[]) => dedupeCollectionByKey<any>(
    Array.isArray(items) ? items.map(normalizeLessonRecord) : [],
    (item) => String(item?.id || `${item?.title}-${item?.grade}-${item?.term_scope}`)
  ), [normalizeLessonRecord]);

  const getCodeTermScope = useCallback((item: any) => {
    if (['lesson', 'single_lesson'].includes(String(item.code_type || ''))) {
      return normalizeTermScope(
        item.lesson_term_scope || lessons.find((lesson: any) => Number(lesson.id) === Number(item.lesson_id))?.term_scope,
        'none',
        true
      );
    }
    return normalizeTermScope(item.term_scope, 'none', true);
  }, [lessons]);

  const describeCode = useCallback((item: any) => {
    if (['lesson', 'single_lesson'].includes(String(item.code_type))) return `يفتح الدرس: ${lessons.find((l: any) => Number(l.id) === Number(item.lesson_id))?.title || 'درس محدد'}`;
    if (item.code_type === 'lessons_bundle') return `يفتح ${item.lessons_limit || 0} درس/دروس من صف ${getGradeLabel(item.grade || '')}`;
    if (item.code_type === 'courses_bundle') return `يفتح ${item.courses_limit || 0} كورس/كورسات من صف ${getGradeLabel(item.grade || '')}`;
    if (item.code_type === 'term') return getCodeTermScope(item) === 'none' ? `كود بدون ترم لصف ${getGradeLabel(item.grade || '')}` : `يفتح ${getTermLabel(getCodeTermScope(item), true)} لصف ${getGradeLabel(item.grade || '')}`;
    if (item.code_type === 'annual') return `يفتح كل محتوى الصف ${getGradeLabel(item.grade || '')}`;
    return 'كود وصول';
  }, [getCodeTermScope, lessons]);

  const getUsageLabel = useCallback((item: any) => {
    const usageLimit = Number(item?.usage_limit || 0);
    if (!usageLimit || usageLimit >= 1000000) return 'غير محدود';
    return `${Number(item?.used_count || 0)} / ${usageLimit}`;
  }, []);

  const getExpiryLabel = useCallback((item: any) => item?.expiry_date ? formatArabicDateVerbose(item.expiry_date) : 'بدون تاريخ انتهاء', []);
  const getCreatedAtLabel = useCallback((item: any) => item?.created_at ? formatArabicDateVerbose(item.created_at) : 'غير متاح', []);
  const getDurationLabel = useCallback((item: any) => item?.duration_days ? `${item.duration_days} يوم` : 'حسب الإعدادات', []);

  const selectedCodeLesson = useMemo(() => lessons.find((lesson: any) => String(lesson.id) === String(formData.lesson_id)), [lessons, formData.lesson_id]);
  const visibleTermOptions = useMemo(() => getAvailableTermOptions(activeTermMode, { includeAll: true, allowNone: true }), [activeTermMode]);
  const editableCodeTermOptions = useMemo(() => getAvailableTermOptions(activeTermMode, { allowNone: true }), [activeTermMode]);
  const filteredCodes = useMemo(() => codes
    .filter((code: any) => isItemVisibleForActiveTerm(getCodeTermScope(code), activeTermMode, { allowNone: true }))
    .filter((code: any) => (!filterGrade || code.grade === filterGrade) && (!filterCodeType || code.code_type === filterCodeType) && (!filterTermScope || getCodeTermScope(code) === filterTermScope)), [codes, getCodeTermScope, activeTermMode, filterGrade, filterCodeType, filterTermScope]);
  const batchCount = Math.max(1, Number(formData.batch_count || 1));

  const lessonDropdownOptions = useMemo(() => buildUniqueDropdownOptions([
    { value: '', label: 'اختر الدرس...' },
    ...lessons
      .filter((lesson: any) => (!formData.grade || lesson.grade === formData.grade) && isItemVisibleForActiveTerm(lesson.term_scope, activeTermMode))
      .map((lesson: any) => ({ value: String(lesson.id), label: `${lesson.title} • ${getTermLabel(lesson.term_scope)}` }))
  ]), [lessons, formData.grade, activeTermMode]);

  const exportRowsFromCodes = useCallback((items: any[]) => items.map((item: any) => ({
    code: String(item?.code || ''),
    type: codeTypeMeta[item?.code_type]?.title || String(item?.code_type || 'كود'),
    grade: getGradeLabel(item?.grade || ''),
    description: describeCode(item),
    term: getTermLabel(getCodeTermScope(item), true),
    expiry: getExpiryLabel(item),
    createdAt: getCreatedAtLabel(item),
    usage: getUsageLabel(item),
    duration: getDurationLabel(item),
  })), [codeTypeMeta, describeCode, getCodeTermScope, getExpiryLabel, getCreatedAtLabel, getUsageLabel, getDurationLabel]);

  const fetchData = useCallback(async () => {
    const [resCodes, resLessons] = await Promise.all([
      apiFetch('/api/admin/codes'),
      apiFetch('/api/lessons')
    ]);

    if (resCodes) {
      const codePayload = await resCodes.json().catch(() => []);
      setCodes(dedupeCodes(codePayload));
    }

    if (resLessons) {
      const lessonPayload = await resLessons.json().catch(() => []);
      setLessons(dedupeLessons(lessonPayload));
    }
  }, [apiFetch, dedupeCodes, dedupeLessons]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const generateSingleCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = formData.code_prefix ? `${String(formData.code_prefix).toUpperCase().replace(/[^A-Z0-9_-]/g, '')}-` : '';
    const randomLength = Math.max(4, 8 - Math.min(result.length, 4));
    for (let i = 0; i < randomLength; i += 1) result += chars.charAt(Math.floor(Math.random() * chars.length));
    setFormData({ ...formData, code: result.slice(0, 64) });
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setShowAdd(false);
  };

  const validateForm = () => {
    if (['lesson', 'single_lesson'].includes(formData.code_type) && !String(formData.lesson_id || '').trim()) {
      alert('اختر الدرس المرتبط قبل إنشاء الكود.');
      return false;
    }

    if (['lessons_bundle', 'courses_bundle', 'term', 'annual'].includes(formData.code_type) && !String(formData.grade || '').trim()) {
      alert('اختر الصف الدراسي أولاً.');
      return false;
    }

    if (formData.code_type === 'lessons_bundle' && Number(formData.lessons_limit || 0) <= 0) {
      alert('حدد عدد الدروس المطلوب فتحها.');
      return false;
    }

    if (formData.code_type === 'courses_bundle' && Number(formData.courses_limit || 0) <= 0) {
      alert('حدد عدد الكورسات المطلوب فتحها.');
      return false;
    }

    if (batchCount === 1 && String(formData.code || '').trim() && String(formData.code || '').trim().length < 4) {
      alert('يجب أن يكون الكود اليدوي 4 أحرف على الأقل.');
      return false;
    }

    return true;
  };

  const exportCodesCollectionToPdf = useCallback(async (items: any[], scope: 'batch' | 'filtered') => {
    if (!items.length) {
      alert(scope === 'batch' ? 'لا توجد دفعة جاهزة للتصدير حالياً.' : 'لا توجد أكواد مطابقة للتصدير حالياً.');
      return;
    }

    const generatedAtLabel = new Date().toLocaleString('ar-EG');
    const title = scope === 'batch' ? 'دفعة الأكواد الجديدة' : 'تصدير الأكواد من الإدارة';
    const subtitle = scope === 'batch'
      ? `تم تجهيز ${items.length} كود من آخر عملية إنشاء بصيغة PDF جاهزة للطباعة والحفظ.`
      : `تم تصدير ${items.length} كود من النتائج المعروضة حالياً داخل صفحة الإدارة.`;
    const filename = scope === 'batch'
      ? `codes-batch-${new Date().toISOString().slice(0, 10)}`
      : `codes-list-${new Date().toISOString().slice(0, 10)}`;

    if (scope === 'batch') setIsExportingBatchPdf(true);
    else setIsExportingListPdf(true);

    try {
      await exportCodesPdf({
        title,
        subtitle,
        filename,
        generatedAtLabel,
        codes: exportRowsFromCodes(items),
      });
    } catch (error) {
      console.error('PDF export failed', error);
      alert('تعذر إنشاء ملف PDF في المتصفح الحالي. حاول مرة أخرى أو استخدم متصفحًا حديثًا.');
    } finally {
      if (scope === 'batch') setIsExportingBatchPdf(false);
      else setIsExportingListPdf(false);
    }
  }, [exportRowsFromCodes]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const payload = {
        ...formData,
        batch_count: batchCount,
        code: batchCount === 1 ? String(formData.code || '').trim() : '',
        term_scope: normalizeTermScope(formData.term_scope, 'none', true),
      };
      const res = await apiFetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res) return;
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        alert(data?.error || 'تعذر إنشاء الأكواد');
        return;
      }
      const created = dedupeCodes(Array.isArray(data?.codes) ? data.codes : []);
      setLatestBatch(created);
      resetForm();
      await fetchData();
      window.requestAnimationFrame(() => latestBatchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      alert(created.length > 1 ? `تم إنشاء ${created.length} كود بنجاح` : 'تم إنشاء الكود بنجاح');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    setConfirmConfig({
      isOpen: true,
      title: 'حذف الكود',
      message: 'هل أنت متأكد من حذف هذا الكود؟ لن يتمكن الطلاب من استخدامه بعد الآن.',
      onConfirm: async () => {
        const res = await apiFetch(`/api/admin/codes/${id}`, { method: 'DELETE' });
        if (res && res.ok) {
          await fetchData();
          setLatestBatch((prev) => prev.filter((item: any) => Number(item.id) !== Number(id)));
          alert('تم حذف الكود بنجاح');
        }
      }
    });
  };

  const copyBatchCodes = async () => {
    const text = latestBatch.map((item: any, index: number) => `${index + 1}. ${item.code} - ${describeCode(item)}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      alert('تم نسخ الأكواد');
    } catch {
      alert('تعذر نسخ الأكواد من المتصفح الحالي');
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow="منظومة التفعيل"
        title="إدارة الأكواد والاشتراكات"
        description="رتبت شاشة إنشاء الأكواد لتصبح أوضح: تحدد النوع، العدد، والبيانات مرة واحدة، ثم تحصل على كل الأكواد دفعة واحدة مع تصدير PDF فعلي جاهز للطباعة والحفظ."
        action={<PrimaryButton onClick={() => setShowAdd(true)} className="px-6 py-3">إنشاء دفعة أكواد</PrimaryButton>}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <SurfaceCard className="p-5"><p className="text-slate-400 text-sm font-black">إجمالي الأكواد</p><p className="text-3xl font-black text-white mt-2">{codes.length}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-slate-400 text-sm font-black">أكواد فعالة</p><p className="text-3xl font-black text-white mt-2">{codes.filter((c:any) => !c.expiry_date || new Date(c.expiry_date) >= new Date()).length}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-slate-400 text-sm font-black">آخر دفعة</p><p className="text-3xl font-black text-white mt-2">{latestBatch.length}</p></SurfaceCard>
        <SurfaceCard className="p-5"><p className="text-slate-400 text-sm font-black">أكواد الدروس</p><p className="text-3xl font-black text-white mt-2">{codes.filter((c:any) => ['lesson','single_lesson'].includes(String(c.code_type))).length}</p></SurfaceCard>
      </div>

      {latestBatch.length ? (
        <div ref={latestBatchRef} className="bg-white rounded-[2rem] border border-emerald-100 shadow-sm p-6 md:p-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-slate-900">تم إنشاء الدفعة بنجاح</h3>
              <p className="text-slate-500 font-bold mt-2">تم تجهيز {latestBatch.length} كود مع وصف سريع لكل كود وإجراءات مباشرة للنسخ أو تنزيل ملف PDF منسق للطباعة والحفظ.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={copyBatchCodes} className="px-5 py-3 rounded-2xl bg-slate-100 text-slate-700 font-black hover:bg-slate-200 transition-colors">نسخ الأكواد</button>
              <button type="button" onClick={() => exportCodesCollectionToPdf(latestBatch, 'batch')} disabled={isExportingBatchPdf} className="px-5 py-3 rounded-2xl bg-secondary text-white font-black shadow-lg shadow-secondary/20 disabled:opacity-60">{isExportingBatchPdf ? 'جارٍ تجهيز PDF...' : 'تنزيل PDF'}</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {latestBatch.slice(0, 12).map((item: any, index: number) => (
              <div key={item.id || item.code} className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5 space-y-3">
                <div className="flex items-center justify-between gap-3"><span className="text-xs font-black text-slate-400">#{index + 1}</span><span className="text-xs font-black px-3 py-1 rounded-full bg-primary/10 text-primary">{codeTypeMeta[item.code_type]?.title || item.code_type}</span></div>
                <div className="text-xl font-black tracking-[0.25em] text-slate-900 ltr text-left">{item.code}</div>
                <p className="text-sm font-bold text-slate-600 leading-7">{describeCode(item)}</p>
                <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-500">
                  <div className="rounded-xl bg-white px-3 py-2">الاستخدام: <span className="text-slate-900">{getUsageLabel(item)}</span></div>
                  <div className="rounded-xl bg-white px-3 py-2">الصلاحية: <span className="text-slate-900">{getExpiryLabel(item)}</span></div>
                </div>
              </div>
            ))}
          </div>
          {latestBatch.length > 12 ? <p className="text-xs text-slate-500 font-bold">يتم عرض أول 12 كود هنا، وباقي الأكواد موجودة داخل ملف PDF الذي تم تجهيزه للدفعة كاملة.</p> : null}
        </div>
      ) : null}

      {showAdd && (
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-8 rounded-[2rem] shadow-xl border border-slate-100 mb-8">
          <form onSubmit={handleAdd} className="space-y-6">
            <div className="rounded-[1.75rem] border border-sky-400/15 bg-gradient-to-l from-sky-500/10 to-primary/10 p-5">
              <p className="text-sm font-black text-sky-200">{codeTypeMeta[formData.code_type]?.title}</p>
              <p className="text-sm text-slate-300 mt-2 leading-7">{codeTypeMeta[formData.code_type]?.description}</p>
              <p className="text-xs text-slate-400 mt-3">حدد النوع والعدد مرة واحدة، وسيتم إنشاء كل الأكواد تلقائيًا بنفس البيانات، مع إتاحة تصدير الدفعة مباشرة بعد نجاح الإنشاء.</p>
              {selectedCodeLesson ? <p className="text-xs text-slate-400 mt-2">الدرس المختار: <span className="text-white font-black">{selectedCodeLesson.title}</span></p> : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">نوع الكود</label>
                <CustomDropdown value={formData.code_type} onChange={(value) => setFormData({ ...formData, code_type: value, lesson_id: ['lesson', 'single_lesson'].includes(value) ? formData.lesson_id : '', term_scope: ['lesson', 'single_lesson'].includes(value) ? formData.term_scope : normalizeTermScope(formData.term_scope, 'none', true), courses_limit: value === 'courses_bundle' ? formData.courses_limit : '', lessons_limit: value === 'lessons_bundle' ? formData.lessons_limit : '' })} options={codeTypeOptions} placeholder="اختر نوع الكود" />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">عدد الأكواد</label>
                <input type="number" min={1} max={500} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.batch_count} onChange={e => setFormData({ ...formData, batch_count: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">بادئة الأكواد</label>
                <input placeholder="مثلاً: BIO" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.code_prefix} onChange={e => setFormData({ ...formData, code_prefix: e.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">كود يدوي</label>
                <div className="flex gap-2">
                  <input disabled={batchCount > 1} placeholder={batchCount > 1 ? 'متاح فقط عند إنشاء كود واحد' : 'مثلاً: ALRAED2024'} className="flex-1 p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold disabled:opacity-60" value={formData.code} onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })} />
                  <button type="button" disabled={batchCount > 1} onClick={generateSingleCode} className="bg-slate-100 text-slate-600 px-4 rounded-2xl font-black hover:bg-slate-200 transition-colors disabled:opacity-60">توليد</button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">الصف الدراسي المستهدف</label>
                <CustomDropdown value={formData.grade} onChange={(value) => setFormData({ ...formData, grade: value, lesson_id: ['lesson', 'single_lesson'].includes(formData.code_type) ? '' : formData.lesson_id })} options={manageCodeGradeOptions} placeholder="اختر الصف الدراسي" />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">ارتباط الكود بالترم</label>
                <CustomDropdown value={normalizeTermScope(formData.term_scope, 'none', true)} onChange={(value) => setFormData({ ...formData, term_scope: normalizeTermScope(value, 'none', true) })} options={editableCodeTermOptions} placeholder="اختر الترم المناسب" />
              </div>
              {['lesson', 'single_lesson'].includes(formData.code_type) ? (
                <div className="space-y-2 xl:col-span-2">
                  <label className="block text-sm font-black text-slate-100 mr-2">الدرس المرتبط</label>
                  <CustomDropdown value={formData.lesson_id} onChange={(value) => {
                    const linkedLesson = lessons.find((lesson:any) => String(lesson.id) === String(value));
                    setFormData({
                      ...formData,
                      lesson_id: value,
                      grade: linkedLesson?.grade || formData.grade,
                      term_scope: normalizeTermScope(linkedLesson?.term_scope, formData.term_scope || 'none', true)
                    });
                  }} options={lessonDropdownOptions} placeholder="اختر الدرس..." />
                </div>
              ) : null}
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">عدد مرات الاستخدام (اختياري)</label>
                <input type="number" placeholder="اتركه فارغاً لاستخدام غير محدود" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.usage_limit} onChange={e => setFormData({ ...formData, usage_limit: e.target.value })} />
              </div>
              <ModernDateField label="تاريخ انتهاء الكود" value={formData.expiry_date ? getDateInputValue(formData.expiry_date) : ''} helper="يوم / شهر / سنة" onChange={(e: any) => setFormData({ ...formData, expiry_date: e.target.value ? `${e.target.value}T23:59` : '' })} />
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-100 mr-2">مدة الاشتراك بالأيام</label>
                <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.duration_days} onChange={e => setFormData({ ...formData, duration_days: e.target.value })} placeholder="مثلاً 30" />
              </div>

              {formData.code_type === 'courses_bundle' ? (
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-100 mr-2">عدد الكورسات</label>
                  <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.courses_limit} onChange={e => setFormData({ ...formData, courses_limit: e.target.value })} placeholder="مثلاً 2" />
                </div>
              ) : null}
              {formData.code_type === 'lessons_bundle' ? (
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-100 mr-2">عدد الدروس</label>
                  <input type="number" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold" value={formData.lessons_limit} onChange={e => setFormData({ ...formData, lessons_limit: e.target.value })} placeholder="مثلاً 5" />
                </div>
              ) : null}
            </div>

            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-600 leading-7">
              <span className="text-slate-900">ملخص التنفيذ:</span> سيتم إنشاء <span className="text-primary">{batchCount}</span> {batchCount === 1 ? 'كود' : 'أكواد'} من نوع <span className="text-primary">{codeTypeMeta[formData.code_type]?.title}</span> بنفس الإعدادات الحالية.
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button type="submit" disabled={saving} className="bg-secondary text-white px-10 py-4 rounded-2xl font-black shadow-lg shadow-secondary/20 hover:scale-105 transition-transform disabled:opacity-60">{saving ? 'جارٍ الإنشاء...' : batchCount > 1 ? `إنشاء ${batchCount} كود` : 'حفظ الكود'}</button>
              <button type="button" onClick={resetForm} className="bg-slate-100 text-slate-500 px-10 py-4 rounded-2xl font-black hover:bg-slate-200 transition-colors">إلغاء</button>
            </div>
          </form>
        </motion.div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 md:p-6 border-b border-slate-100 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1fr,1fr,1fr,auto] gap-4 items-center">
          <CustomDropdown value={filterCodeType} onChange={setFilterCodeType} options={[{ value: '', label: 'كل الأنواع' }, ...codeTypeOptions]} placeholder="فلترة النوع" />
          <CustomDropdown value={filterGrade} onChange={setFilterGrade} options={filterGradeOptions} placeholder="فلترة الصف" />
          <CustomDropdown value={filterTermScope} onChange={setFilterTermScope} options={visibleTermOptions} placeholder="فلترة الترم" />
          <div className="flex flex-wrap items-center gap-3 justify-end">
            <div className="rounded-2xl bg-slate-50 px-4 py-3 font-bold text-slate-500">المعروض الآن: <span className="text-slate-900">{filteredCodes.length}</span> كود</div>
            <button type="button" onClick={() => exportCodesCollectionToPdf(filteredCodes, 'filtered')} disabled={!filteredCodes.length || isExportingListPdf} className="px-5 py-3 rounded-2xl bg-slate-900 text-white font-black hover:bg-slate-800 transition-colors disabled:opacity-60">{isExportingListPdf ? 'جارٍ تجهيز PDF...' : 'تصدير الأكواد PDF'}</button>
          </div>
        </div>
        <div className="overflow-auto">
          <table className="w-full text-right min-w-[900px]">
            <thead className="bg-slate-50 text-slate-500 text-sm">
              <tr>
                <th className="p-4">الكود</th>
                <th className="p-4">النوع</th>
                <th className="p-4">الوصف</th>
                <th className="p-4">الاستخدام</th>
                <th className="p-4">الصلاحية</th>
                <th className="p-4">الإنشاء</th>
                <th className="p-4">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredCodes.map((c: any) => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
                  <td className="p-4 font-black tracking-[0.2em] text-slate-900 ltr text-left">{c.code}</td>
                  <td className="p-4 font-bold text-slate-700">{codeTypeMeta[c.code_type]?.title || c.code_type}</td>
                  <td className="p-4 font-bold text-slate-600 max-w-[280px]">{describeCode(c)} <span className="block mt-1 text-xs text-slate-400">{getTermLabel(getCodeTermScope(c), true)}</span></td>
                  <td className="p-4 font-bold text-slate-600">{getUsageLabel(c)}</td>
                  <td className="p-4 font-bold text-slate-600">{getExpiryLabel(c)}</td>
                  <td className="p-4 font-bold text-slate-600">{getCreatedAtLabel(c)}</td>
                  <td className="p-4"><button type="button" onClick={() => handleDelete(Number(c.id))} className="px-4 py-2 rounded-xl bg-rose-50 text-rose-600 font-black hover:bg-rose-100 transition-colors">حذف</button></td>
                </tr>
              ))}
              {!filteredCodes.length ? <tr><td colSpan={7} className="p-10 text-center font-black text-slate-400">لا توجد أكواد مطابقة للفلاتر الحالية.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        onConfirm={() => {
          confirmConfig.onConfirm();
          setConfirmConfig({ ...confirmConfig, isOpen: false });
        }}
        onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
      />
    </div>
  );
};
const TeacherProfile = ({ onNavigate }: { onNavigate?: (tab: string) => void }) => {
  const { apiFetch, user, updateUser, fileUpload } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'supervisor';
  const [teacher, setTeacher] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [creatingPost, setCreatingPost] = useState(false);
  const [postForm, setPostForm] = useState<any>({ content: '', image_url: '', attachment_url: '', attachment_name: '', target_grade: 'all' });
  const [postError, setPostError] = useState('');
  const [postSuccess, setPostSuccess] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [editData, setEditData] = useState<any>({
    avatar: '',
    cover_photo: '',
    avatar_position_y: 50,
    cover_position_y: 50
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const profileEndpoint = isStaff ? '/api/profile' : '/api/teacher/profile';
      const [profileRes, postsRes] = await Promise.all([
        apiFetch(profileEndpoint),
        apiFetch('/api/teacher/posts')
      ]);

      if (!cancelled && profileRes?.ok) {
        const data = await profileRes.json();
        setTeacher(data);
        setEditData({
          avatar: data?.avatar || '',
          cover_photo: data?.cover_photo || '',
          avatar_position_y: Number(data?.avatar_position_y ?? 50),
          cover_position_y: Number(data?.cover_position_y ?? 50)
        });
      }

      if (!cancelled && postsRes?.ok) {
        const data = await postsRes.json();
        setPosts(Array.isArray(data) ? data : []);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [apiFetch, isStaff]);

  const handleUpdate = async () => {
    setUpdating(true);
    setUpdateError('');
    setUpdateSuccess('');

    const payload = {
      avatar: editData.avatar || teacher?.avatar || '',
      cover_photo: editData.cover_photo || teacher?.cover_photo || '',
      avatar_position_y: Number(editData.avatar_position_y ?? teacher?.avatar_position_y ?? 50),
      cover_position_y: Number(editData.cover_position_y ?? teacher?.cover_position_y ?? 50)
    };

    const res = await apiFetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res) {
      setUpdateError('فشل الاتصال بالخادم');
      setUpdating(false);
      return;
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setUpdateError(data?.error || 'تعذر حفظ الصور');
      setUpdating(false);
      return;
    }

    setTeacher((prev: any) => ({ ...(prev || {}), ...payload }));
    updateUser(payload);
    setUpdateSuccess('تم تحديث الصورة وصورة الغلاف بنجاح');
    window.setTimeout(() => setUpdateSuccess(''), 2200);
    setIsEditing(false);
    setUpdating(false);
  };

  const displayName = teacher?.name || user?.name || 'المدرس';
  const roleLabel = user?.role === 'admin' ? 'أدمن المنصة' : user?.role === 'supervisor' ? 'مدرس / مشرف' : 'المدرس';

  const resetPostForm = () => {
    setPostForm({ content: '', image_url: '', attachment_url: '', attachment_name: '', target_grade: 'all' });
    setPostError('');
  };

  const handleAttachmentUpload = async (file: File) => {
    setUploadingAttachment(true);
    setPostError('');
    try {
      const res = await fileUpload(file);
      if (!res) throw new Error('فشل الاتصال بالخادم');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) throw new Error(data?.error || 'فشل رفع الملف');
      setPostForm((prev: any) => ({ ...prev, attachment_url: data.url, attachment_name: file.name }));
    } catch (err: any) {
      setPostError(err?.message || 'تعذر رفع المرفق');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleCreatePost = async () => {
    const content = String(postForm.content || '').trim();
    if (!content) {
      setPostError('اكتب محتوى المنشور أولاً');
      return;
    }

    setCreatingPost(true);
    setPostError('');
    setPostSuccess('');
    const res = await apiFetch('/api/teacher/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content,
        image_url: postForm.image_url || '',
        attachment_url: postForm.attachment_url || '',
        attachment_name: postForm.attachment_name || '',
        target_grade: postForm.target_grade || 'all'
      })
    });

    if (!res) {
      setPostError('فشل الاتصال بالخادم');
      setCreatingPost(false);
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPostError(data?.error || 'تعذر نشر المنشور');
      setCreatingPost(false);
      return;
    }

    const postsRes = await apiFetch('/api/teacher/posts');
    if (postsRes?.ok) {
      const postsData = await postsRes.json().catch(() => []);
      setPosts(Array.isArray(postsData) ? postsData : []);
    }
    resetPostForm();
    setPostSuccess('تم نشر المنشور بنجاح');
    window.setTimeout(() => setPostSuccess(''), 2200);
    setCreatingPost(false);
  };

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-[2.5rem] border border-white/15 bg-white shadow-xl soft-animated-border">
        <div className="relative h-52 md:h-72 bg-gradient-to-l from-primary via-secondary to-primary/80">
          {editData.cover_photo || teacher?.cover_photo ? (
            <img
              src={editData.cover_photo || teacher?.cover_photo}
              className="h-full w-full object-cover"
              style={{ objectPosition: `center ${editData.cover_position_y ?? teacher?.cover_position_y ?? 50}%` }}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center opacity-20 text-white">
              <BookOpen size={120} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/10 to-transparent" />
        </div>

        <div className="relative px-6 pb-8 md:px-8 -mt-16 md:-mt-20">
          <div className="flex flex-col gap-5 md:flex-row md:items-end">
            <div className="h-32 w-32 md:h-40 md:w-40 rounded-[2rem] bg-white p-2 shadow-2xl">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[1.5rem] bg-slate-100 text-4xl font-black text-primary">
                {editData.avatar || teacher?.avatar ? (
                  <img
                    src={editData.avatar || teacher?.avatar}
                    className="h-full w-full object-cover"
                    style={{ objectPosition: `center ${editData.avatar_position_y ?? teacher?.avatar_position_y ?? 50}%` }}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  displayName?.[0]
                )}
              </div>
            </div>

            <div className="flex-1 p-4 text-center md:text-right">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/55 px-3 py-1 text-xs font-black text-white shadow-lg shadow-slate-950/10">
                {isStaff ? 'ملفي الشخصي' : 'عن المدرس'}
              </div>
              <h2 className="mt-3 text-3xl font-black text-slate-900">{displayName}</h2>
              <p className="mt-1 font-bold text-slate-500">{roleLabel}</p>
            </div>

            {isStaff ? (
              <div className="flex flex-wrap gap-2 md:pb-2">
                {isEditing ? (
                  <>
                    <button onClick={handleUpdate} disabled={updating} className="rounded-2xl bg-secondary px-7 py-3 font-black text-white shadow-lg shadow-secondary/20 disabled:opacity-60">{updating ? 'جارٍ الحفظ...' : 'حفظ الصور'}</button>
                    <button onClick={() => { setIsEditing(false); setUpdateError(''); }} className="rounded-2xl bg-slate-100 px-7 py-3 font-black text-slate-600">إلغاء</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setIsEditing(true)} className="rounded-2xl bg-primary px-7 py-3 font-black text-white shadow-lg shadow-primary/20">تعديل الصورة</button>
                    <button onClick={() => onNavigate?.('settings-profile')} className="rounded-2xl border border-slate-200 bg-white px-6 py-3 font-black text-slate-700">إعدادات البيانات</button>
                  </>
                )}
              </div>
            ) : null}
          </div>

          {isEditing ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5 rounded-[2.25rem] border border-slate-100 bg-slate-50 p-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <ImageUpload label="الصورة الشخصية" currentImage={editData.avatar} onUpload={(url) => setEditData((prev: any) => ({ ...prev, avatar: url }))} type="avatar" />
                  <PositionSlider label="موضع الصورة الشخصية" value={Number(editData.avatar_position_y ?? 50)} onChange={(value) => setEditData((prev: any) => ({ ...prev, avatar_position_y: value }))} />
                </div>
                <div className="space-y-4">
                  <ImageUpload label="صورة الغلاف" currentImage={editData.cover_photo} onUpload={(url) => setEditData((prev: any) => ({ ...prev, cover_photo: url }))} type="cover" />
                  <PositionSlider label="موضع صورة الغلاف" value={Number(editData.cover_position_y ?? 50)} onChange={(value) => setEditData((prev: any) => ({ ...prev, cover_position_y: value }))} />
                </div>
              </div>
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-5 text-right">
                <h4 className="text-lg font-black text-slate-900">تم فصل الصور عن البيانات</h4>
                <p className="mt-2 text-sm font-bold leading-7 text-slate-500">من هنا يتم تعديل الصورة الشخصية وصورة الغلاف فقط. أما الاسم والبريد والهاتف والنبذة فتم نقلها إلى صفحة الإعدادات حتى تكون منظمة ومخصصة لبيانات المدرس فقط.</p>
                <button type="button" onClick={() => onNavigate?.('settings-profile')} className="mt-4 rounded-2xl bg-slate-900 px-5 py-3 font-black text-white transition hover:bg-slate-800">فتح إعدادات البيانات</button>
              </div>
              {updateError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-700">{updateError}</div> : null}
            </motion.div>
          ) : null}

          {updateSuccess ? <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700">{updateSuccess}</div> : null}

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">البريد الإلكتروني</p>
              <p className="font-bold text-slate-700 break-words">{teacher?.email || user?.email || 'غير مسجل'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">رقم الهاتف</p>
              <p className="font-bold text-slate-700">{teacher?.phone || user?.phone || 'غير مسجل'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">نوع الحساب</p>
              <p className="font-bold text-slate-700">{roleLabel}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">تاريخ الانضمام</p>
              <p className="font-bold text-slate-700">{new Date(teacher?.created_at || user?.created_at || Date.now()).toLocaleDateString('ar-EG')}</p>
            </div>
          </div>
        </div>
      </div>

      <SurfaceCard className="p-6 md:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-black text-white">نبذة عن المدرس</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">عرض منظم للبيانات بدون خلط مع بيانات الطالب.</p>
          </div>
          {isStaff ? <button onClick={() => onNavigate?.('settings-profile')} className="rounded-2xl border border-white/10 bg-white/8 px-5 py-3 text-sm font-black text-white">تعديل البيانات من الإعدادات</button> : null}
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5 text-sm leading-8 text-slate-200">
          {teacher?.bio || 'يمكنك إضافة نبذة مختصرة عن المدرس من صفحة الإعدادات.'}
        </div>
      </SurfaceCard>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-2xl font-black">آخر المنشورات</h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-slate-100 px-4 py-1 text-sm font-bold text-slate-500">{posts.length} منشور</span>
            {isStaff ? <button type="button" onClick={() => document.getElementById('teacher-create-post')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-black text-white shadow-lg shadow-primary/20"><Plus size={16} /> إضافة منشور</button> : null}
          </div>
        </div>
        {isStaff ? (
          <SurfaceCard id="teacher-create-post" className="p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xl font-black text-white">إنشاء منشور جديد</h4>
                <p className="mt-1 text-sm font-bold text-slate-300">اكتب منشورًا جديدًا وسيظهر فورًا في الملف الشخصي للمدرس والطلاب.</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-black text-slate-200">النشر مفعل</span>
            </div>
            <textarea value={postForm.content} onChange={(e) => setPostForm((prev: any) => ({ ...prev, content: e.target.value }))} className="min-h-[140px] w-full rounded-[1.75rem] border border-white/10 bg-white/6 p-4 font-bold text-white outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20" placeholder="اكتب محتوى المنشور هنا..." />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-200">الصف المستهدف</label>
                <select value={postForm.target_grade} onChange={(e) => setPostForm((prev: any) => ({ ...prev, target_grade: e.target.value }))} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20">
                  <option value="all" className="bg-slate-900 text-white">كل الصفوف</option>
                  {gradeOptions.map((item) => <option key={item.value} value={item.value} className="bg-slate-900 text-white">{item.label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-200">مرفق إضافي</label>
                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-dashed border-white/10 bg-white/5 px-4 py-4 text-sm font-black text-slate-200 hover:bg-white/8">
                  <span>{uploadingAttachment ? 'جارٍ رفع الملف...' : postForm.attachment_name || 'اختر ملفًا لرفعه'}</span>
                  <input type="file" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleAttachmentUpload(file); e.currentTarget.value = ''; }} />
                  <span className="rounded-xl bg-white/10 px-3 py-2 text-xs">رفع</span>
                </label>
              </div>
            </div>
            <ImageUpload label="صورة المنشور" currentImage={postForm.image_url} onUpload={(url) => setPostForm((prev: any) => ({ ...prev, image_url: url }))} type="cover" />
            {postError ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-200">{postError}</div> : null}
            {postSuccess ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-black text-emerald-200">{postSuccess}</div> : null}
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={handleCreatePost} disabled={creatingPost} className="inline-flex items-center gap-2 rounded-2xl bg-secondary px-6 py-3 font-black text-white shadow-lg shadow-secondary/20 disabled:opacity-60">
                <Plus size={16} /> {creatingPost ? 'جارٍ النشر...' : 'نشر المنشور'}
              </button>
              <button type="button" onClick={resetPostForm} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 font-black text-white">مسح الحقول</button>
            </div>
          </SurfaceCard>
        ) : null}
        {posts.length ? (
          <div className="grid grid-cols-1 gap-4">
            {posts.map((post) => (
              <SurfaceCard key={post.id} className="p-5 md:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-black text-white">{displayName}</h4>
                    <p className="text-xs font-bold text-slate-400">{post.created_at ? new Date(post.created_at).toLocaleString('ar-EG') : 'منشور جديد'}</p>
                  </div>
                  {post.target_grade && post.target_grade !== 'all' ? <span className="rounded-full border border-sky-300/15 bg-sky-400/10 px-3 py-1 text-[11px] font-black text-sky-100">{gradeOptions.find((item) => item.value === post.target_grade)?.label || post.target_grade}</span> : null}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-8 text-slate-200">{post.content}</p>
                {post.image_url ? <img src={post.image_url} alt="teacher post" className="max-h-[420px] w-full rounded-[1.5rem] object-cover" referrerPolicy="no-referrer" /> : null}
                {post.attachment_url ? <a href={post.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-sm font-black text-sky-100">فتح المرفق <Download size={16} /></a> : null}
              </SurfaceCard>
            ))}
          </div>
        ) : (
          <div className="rounded-[2rem] border border-dashed border-slate-200 bg-white px-6 py-14 text-center text-slate-400 font-bold">لا توجد منشورات للعرض حالياً.</div>
        )}
      </div>
    </div>
  );
};

const Account = ({ onNavigate }: { onNavigate?: (tab: string) => void }) => {
  const { apiFetch, user, updateUser } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [creatingPost, setCreatingPost] = useState(false);
  const [postForm, setPostForm] = useState<any>({ content: '', image_url: '', attachment_url: '', attachment_name: '', target_grade: 'all' });
  const [postError, setPostError] = useState('');
  const [postSuccess, setPostSuccess] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [editData, setEditData] = useState<any>({
    avatar: '',
    cover_photo: '',
    avatar_position_y: 50,
    cover_position_y: 50
  });

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/profile')
      .then(async (res) => {
        if (!res || !res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data) {
          setProfile(data);
          setEditData({
            avatar: data.avatar || '',
            cover_photo: data.cover_photo || '',
            avatar_position_y: Number(data.avatar_position_y ?? 50),
            cover_position_y: Number(data.cover_position_y ?? 50)
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  const handleUpdate = async () => {
    setUpdating(true);
    setUpdateError('');
    setUpdateSuccess('');

    const payload = {
      avatar: editData.avatar || profile?.avatar || '',
      cover_photo: editData.cover_photo || profile?.cover_photo || '',
      avatar_position_y: Number(editData.avatar_position_y ?? profile?.avatar_position_y ?? 50),
      cover_position_y: Number(editData.cover_position_y ?? profile?.cover_position_y ?? 50)
    };

    const res = await apiFetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res) {
      setUpdateError('فشل الاتصال بالخادم');
      setUpdating(false);
      return;
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setUpdateError(data?.error || 'تعذر حفظ الصور');
      setUpdating(false);
      return;
    }

    setProfile((prev: any) => ({ ...(prev || {}), ...payload }));
    updateUser(payload);
    setUpdateSuccess('تم تحديث الصورة وصورة الغلاف بنجاح');
    window.setTimeout(() => setUpdateSuccess(''), 2200);
    setIsEditing(false);
    setUpdating(false);
  };

  const studentName = profile?.name || user?.name || 'الطالب';

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-[2.5rem] border border-white/15 bg-white shadow-xl soft-animated-border">
        <div className="relative h-52 md:h-72 bg-gradient-to-l from-primary via-secondary to-primary/80">
          {editData.cover_photo || profile?.cover_photo ? (
            <img src={editData.cover_photo || profile?.cover_photo} className="h-full w-full object-cover" style={{ objectPosition: `center ${editData.cover_position_y ?? profile?.cover_position_y ?? 50}%` }} referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-full w-full items-center justify-center opacity-20 text-white"><BookOpen size={120} /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/10 to-transparent" />
        </div>

        <div className="relative px-6 pb-8 md:px-8 -mt-16 md:-mt-20">
          <div className="flex flex-col gap-5 md:flex-row md:items-end">
            <div className="h-32 w-32 md:h-40 md:w-40 rounded-[2rem] bg-white p-2 shadow-2xl">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[1.5rem] bg-slate-100 text-4xl font-black text-primary">
                {editData.avatar || profile?.avatar ? (
                  <img src={editData.avatar || profile?.avatar} className="h-full w-full object-cover" style={{ objectPosition: `center ${editData.avatar_position_y ?? profile?.avatar_position_y ?? 50}%` }} referrerPolicy="no-referrer" />
                ) : (
                  studentName?.[0]
                )}
              </div>
            </div>
            <div className="flex-1 p-4 text-center md:text-right">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/55 px-3 py-1 text-xs font-black text-white shadow-lg shadow-slate-950/10">حسابي</div>
              <h2 className="mt-3 text-3xl font-black text-slate-900">{studentName}</h2>
              <p className="mt-1 font-bold text-slate-500">{getGradeLabel(profile?.grade || user?.grade || '') || 'الطالب'}</p>
            </div>
            <div className="flex flex-wrap gap-2 md:pb-2">
              {isEditing ? (
                <>
                  <button onClick={handleUpdate} disabled={updating} className="rounded-2xl bg-secondary px-7 py-3 font-black text-white shadow-lg shadow-secondary/20 disabled:opacity-60">{updating ? 'جارٍ الحفظ...' : 'حفظ الصور'}</button>
                  <button onClick={() => { setIsEditing(false); setUpdateError(''); }} className="rounded-2xl bg-slate-100 px-7 py-3 font-black text-slate-600">إلغاء</button>
                </>
              ) : (
                <>
                  <button onClick={() => setIsEditing(true)} className="rounded-2xl bg-primary px-7 py-3 font-black text-white shadow-lg shadow-primary/20">تعديل الصورة</button>
                  <button onClick={() => onNavigate?.('settings-profile')} className="rounded-2xl border border-slate-200 bg-white px-6 py-3 font-black text-slate-700">إعدادات البيانات</button>
                </>
              )}
            </div>
          </div>

          {isEditing ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5 rounded-[2.25rem] border border-slate-100 bg-slate-50 p-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <ImageUpload label="الصورة الشخصية" currentImage={editData.avatar} onUpload={(url) => setEditData((prev: any) => ({ ...prev, avatar: url }))} type="avatar" />
                  <PositionSlider label="موضع الصورة الشخصية" value={Number(editData.avatar_position_y ?? 50)} onChange={(value) => setEditData((prev: any) => ({ ...prev, avatar_position_y: value }))} />
                </div>
                <div className="space-y-4">
                  <ImageUpload label="صورة الغلاف" currentImage={editData.cover_photo} onUpload={(url) => setEditData((prev: any) => ({ ...prev, cover_photo: url }))} type="cover" />
                  <PositionSlider label="موضع صورة الغلاف" value={Number(editData.cover_position_y ?? 50)} onChange={(value) => setEditData((prev: any) => ({ ...prev, cover_position_y: value }))} />
                </div>
              </div>
              <div className="rounded-[1.5rem] border border-slate-200 bg-white p-5 text-right">
                <h4 className="text-lg font-black text-slate-900">الملف الشخصي للصور فقط</h4>
                <p className="mt-2 text-sm font-bold leading-7 text-slate-500">تم نقل تعديل الاسم والبيانات الأساسية إلى الإعدادات حتى تبقى هذه الصفحة مخصصة لتعديل الصورة الشخصية وصورة الغلاف فقط.</p>
                <button type="button" onClick={() => onNavigate?.('settings-profile')} className="mt-4 rounded-2xl bg-slate-900 px-5 py-3 font-black text-white transition hover:bg-slate-800">فتح إعدادات البيانات</button>
              </div>
              {updateError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-700">{updateError}</div> : null}
            </motion.div>
          ) : null}

          {updateSuccess ? <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700">{updateSuccess}</div> : null}

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">البريد الإلكتروني</p>
              <p className="font-bold text-slate-700 break-words">{profile?.email || user?.email || 'غير مسجل'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">رقم الهاتف</p>
              <p className="font-bold text-slate-700">{profile?.phone || user?.phone || 'غير مسجل'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">رقم ولي الأمر</p>
              <p className="font-bold text-slate-700">{profile?.parent_phone || user?.parent_phone || 'غير مسجل'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
              <p className="mb-1 text-sm font-bold text-slate-400">تاريخ الانضمام</p>
              <p className="font-bold text-slate-700">{new Date(profile?.created_at || user?.created_at || Date.now()).toLocaleDateString('ar-EG')}</p>
            </div>
          </div>
        </div>
      </div>

      <SurfaceCard className="p-6 md:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-black text-white">ملاحظات الحساب</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">البيانات الأساسية أصبحت من صفحة الإعدادات لتكون أوضح وأسهل.</p>
          </div>
          <button onClick={() => onNavigate?.('settings-profile')} className="rounded-2xl border border-white/10 bg-white/8 px-5 py-3 text-sm font-black text-white">تعديل البيانات من الإعدادات</button>
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5 text-sm leading-8 text-slate-200">
          {profile?.bio || 'يمكنك كتابة نبذة مختصرة عنك من صفحة الإعدادات.'}
        </div>
      </SurfaceCard>
    </div>
  );
};

const ManageComments = ({ searchQuery = '' }: any) => {
  const [comments, setComments] = useState<any[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [highlightedCommentId, setHighlightedCommentId] = useState<number | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<{[key: number]: string}>({});
  const [expandedReplyFor, setExpandedReplyFor] = useState<number | null>(null);
  const [rowLoading, setRowLoading] = useState<{[key: number]: boolean}>({});
  const { apiFetch } = useAuth();

  const fetchComments = async (grade = gradeFilter, source = sourceFilter) => {
    const params = new URLSearchParams();
    if (grade) params.set('grade', grade);
    if (source) params.set('source', source);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`/api/admin/comments${query}`);
    if (res) setComments(await res.json());
  };

  useEffect(() => { fetchComments('', ''); }, []);
  useEffect(() => { fetchComments(gradeFilter, sourceFilter); }, [gradeFilter, sourceFilter]);

  useEffect(() => {
    const handler = (event: any) => {
      const detail = event.detail || {};
      if (detail?.target_route !== 'manage-comments') return;
      if (detail?.target_id) {
        const nextId = Number(detail.target_id);
        setHighlightedCommentId(nextId);
        window.setTimeout(() => {
          const el = document.querySelector(`[data-comment-id="${nextId}"]`);
          if (el) (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 160);
      }
    };
    window.addEventListener('notificationNavigate', handler as EventListener);
    return () => window.removeEventListener('notificationNavigate', handler as EventListener);
  }, []);

  const handleDelete = async (id: number, source: string) => {
    const res = await apiFetch(`/api/comments/${id}?source=${source}`, { method: 'DELETE' });
    if (res && res.ok) fetchComments();
  };

  const handleLikeComment = async (comment: any) => {
    if (comment.source !== 'post') return;
    setRowLoading((prev) => ({ ...prev, [comment.id]: true }));
    const res = await apiFetch(`/api/comments/${comment.id}/like?source=post`, { method: 'POST' });
    if (res && res.ok) fetchComments();
    setRowLoading((prev) => ({ ...prev, [comment.id]: false }));
  };

  const handleReply = async (comment: any) => {
    const content = String(replyDrafts[comment.id] || '').trim();
    if (!content || !comment.post_id) return;
    setRowLoading((prev) => ({ ...prev, [comment.id]: true }));
    const res = await apiFetch(`/api/posts/${comment.post_id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, parent_comment_id: comment.parent_comment_id || comment.id })
    });
    if (res && res.ok) {
      setReplyDrafts((prev) => ({ ...prev, [comment.id]: '' }));
      setExpandedReplyFor(null);
      fetchComments();
    }
    setRowLoading((prev) => ({ ...prev, [comment.id]: false }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold">إدارة التعليقات</h2>
          <p className="text-slate-500 font-bold mt-2">تقدر تعرض كل التعليقات أو تصفيها حسب الصف وتحذف تعليق الدرس أو المنشور.</p>
        </div>
        <div className="flex flex-col md:flex-row gap-3">
          <div className="min-w-[220px]">
            <CustomDropdown value={gradeFilter} onChange={setGradeFilter} options={gradeOptions} placeholder="كل الصفوف" />
          </div>
          <div className="min-w-[220px]">
            <CustomDropdown value={sourceFilter} onChange={setSourceFilter} options={[{ value: '', label: 'كل التعليقات' }, { value: 'lesson', label: 'تعليقات الدروس' }, { value: 'post', label: 'تعليقات المنشورات' }]} placeholder="كل الأنواع" />
          </div>
        </div>
      </div>
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right min-w-[980px]">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="p-4 font-bold">الطالب</th>
                <th className="p-4 font-bold">النوع</th>
                <th className="p-4 font-bold">العنصر المرتبط</th>
                <th className="p-4 font-bold">الصف</th>
                <th className="p-4 font-bold">التعليق</th>
                <th className="p-4 font-bold">التفاعل</th>
                <th className="p-4 font-bold">التاريخ</th>
                <th className="p-4 font-bold">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {comments.filter((c:any) => { const q = String(searchQuery || '').trim().toLowerCase(); if (!q) return true; return [c.user_name, c.item_title, c.content, getGradeLabel(c.grade)].join(' ').toLowerCase().includes(q); }).map(c => (
                <React.Fragment key={`${c.source}-${c.id}`}>
                  <tr data-comment-id={c.id} className={`border-b border-slate-50 hover:bg-slate-50/50 transition-colors ${highlightedCommentId === Number(c.id) ? 'bg-sky-50' : ''}`}>
                    <td className="p-4 font-bold text-slate-700">
                      <div className="space-y-1">
                        <div>{c.user_name}</div>
                        {c.parent_comment_id ? <div className="text-[11px] text-violet-500 font-black">رد على تعليق</div> : null}
                      </div>
                    </td>
                    <td className="p-4"><span className={`px-3 py-1 rounded-full text-xs font-bold ${c.source === 'post' ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'}`}>{c.source === 'post' ? 'منشور' : 'درس'}</span></td>
                    <td className="p-4 text-primary font-bold max-w-[220px] truncate" title={c.item_title}>{c.item_title}</td>
                    <td className="p-4 text-slate-600 font-bold">{getGradeLabel(c.grade)}</td>
                    <td className="p-4 text-slate-600 max-w-xs" title={c.content}>
                      <div className="line-clamp-2">{c.content}</div>
                    </td>
                    <td className="p-4 text-xs font-black text-slate-500">
                      {c.source === 'post' ? `إعجاب ${c.likes_count || 0} • ردود ${c.replies_count || 0}` : '—'}
                    </td>
                    <td className="p-4 text-slate-400 text-xs">{new Date(c.created_at).toLocaleString('ar-EG')}</td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-2">
                        {c.source === 'post' && (
                          <>
                            <button onClick={() => handleLikeComment(c)} disabled={!!rowLoading[c.id]} className="inline-flex items-center gap-2 p-2 px-3 text-rose-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all font-black">
                              <Heart size={16} /> إعجاب
                            </button>
                            <button onClick={() => setExpandedReplyFor(expandedReplyFor === c.id ? null : c.id)} className="inline-flex items-center gap-2 p-2 px-3 text-violet-500 hover:text-violet-700 hover:bg-violet-50 rounded-xl transition-all font-black">
                              <MessageCircle size={16} /> رد
                            </button>
                          </>
                        )}
                        <button onClick={() => handleDelete(c.id, c.source)} className="inline-flex items-center gap-2 p-2 px-3 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all font-black">
                          <Trash2 size={16} /> حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                  {c.source === 'post' && expandedReplyFor === c.id && (
                    <tr className="bg-slate-50/60">
                      <td colSpan={8} className="p-4">
                        <div className="flex gap-2">
                          <input
                            value={replyDrafts[c.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleReply(c)}
                            placeholder={`اكتب ردًا على ${c.user_name}...`}
                            className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-2xl font-bold outline-none focus:ring-2 focus:ring-primary"
                          />
                          <button onClick={() => handleReply(c)} disabled={!!rowLoading[c.id] || !replyDrafts[c.id]?.trim()} className="px-5 py-3 rounded-2xl bg-primary text-white font-black disabled:opacity-50">إرسال الرد</button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {comments.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400 font-bold">لا توجد تعليقات حالياً</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const ManageUsers = ({ searchQuery = '' }: any) => {
  const [users, setUsers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [banDuration, setBanDuration] = useState('1');
  const [statusMsg, setStatusMsg] = useState('');
  const [showBanModal, setShowBanModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<any>({ isOpen: false, onConfirm: () => {}, title: '', message: '' });
  const [userResults, setUserResults] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [accessExpiry, setAccessExpiry] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [leaderboardHighlights, setLeaderboardHighlights] = useState<any[]>([]);
  const [reportFrequencyMap, setReportFrequencyMap] = useState<Record<number, string>>({});
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [parentReportPreview, setParentReportPreview] = useState<any>(null);
  const [parentReportLoadingId, setParentReportLoadingId] = useState<number | null>(null);
  const [editUserData, setEditUserData] = useState<any>({ name: '', first_name: '', second_name: '', third_name: '', email: '', phone: '', parent_phone: '', birth_date: '', governorate: 'alexandria', study_track: '', grade: '1st_prep', gender: 'male', password: '' });
  const { user, token, apiFetch } = useAuth();

  const fetchUsers = async () => {
    const res = await apiFetch('/api/admin/users');
    if (res) {
      const data = await res.json();
      setUsers(data);
      if (Array.isArray(data)) {
        setReportFrequencyMap(Object.fromEntries(data.map((item: any) => [item.id, item.parent_report_frequency || 'manual'])));
      }
    }
  };

  const fetchLeaderboardHighlights = async () => {
    const res = await apiFetch('/api/admin/leaderboard/highlights');
    if (res?.ok) {
      const data = await res.json();
      setLeaderboardHighlights(Array.isArray(data) ? data : []);
    }
  };

  const loadChatMessages = async (studentId: number) => {
    const res = await apiFetch(`/api/chat/messages?student_id=${studentId}`);
    if (res?.ok) {
      const data = await res.json();
      setChatMessages(Array.isArray(data) ? data : []);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchLeaderboardHighlights();
    apiFetch('/api/lessons').then(res => res?.json()).then(data => { if (Array.isArray(data)) setLessons(data); });
  }, []);

  const canViewParentReports = hasPermission(user, 'reports.view');

  const fetchParentReport = async (userId: number) => {
    setParentReportLoadingId(userId);
    const res = await apiFetch(`/api/admin/users/${userId}/parent-report`);
    setParentReportLoadingId(null);
    if (!res) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const fallbackMessage = res.status === 403
        ? 'ليس لديك صلاحية عرض تقارير ولي الأمر'
        : res.status === 404
          ? 'تعذر العثور على بيانات الطالب المطلوبة للتقرير'
          : 'تعذر تجهيز التقرير';
      alert(data?.error || fallbackMessage);
      return null;
    }
    return data;
  };

  const handlePreviewParentReport = async (student: any) => {
    setSelectedUser(student);
    const data = await fetchParentReport(student.id);
    if (!data) return;
    setParentReportPreview(data);
  };

  const handleSendParentReport = async (student: any) => {
    setSelectedUser(student);
    const data = await fetchParentReport(student.id);
    if (!data) return;
    setParentReportPreview(data);
    if (data.whatsapp_url) {
      window.open(data.whatsapp_url, '_blank');
    } else {
      alert(data.text || 'لا يوجد رقم ولي أمر مسجل');
    }
  };

  const handleFeatureTopper = async (student: any) => {
    const existingHighlight = leaderboardHighlights.find((item: any) => Number(item.user_id) === Number(student.id) && String(item.grade) === String(student.grade));
    const res = existingHighlight
      ? await apiFetch(`/api/admin/leaderboard/highlights/${existingHighlight.id}`, { method: 'DELETE' })
      : await apiFetch('/api/admin/leaderboard/highlights', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: student.id, grade: student.grade }) });
    if (res?.ok) {
      fetchLeaderboardHighlights();
      alert(existingHighlight ? 'تم حذف الطالب من الأوائل اليدوي' : 'تمت إضافة الطالب إلى قسم الأوائل اليدوي');
    }
  };

  const handleOpenChat = async (student: any) => {
    setSelectedUser(student);
    setShowChatModal(true);
    setChatMessage('');
    await loadChatMessages(student.id);
  };

  const handleSendChatMessage = async () => {
    if (!selectedUser?.id || !chatMessage.trim()) return;
    const res = await apiFetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: selectedUser.id, message: chatMessage.trim() })
    });
    if (res?.ok) {
      setChatMessage('');
      await loadChatMessages(selectedUser.id);
    }
  };

  const handleUpdateReportFrequency = async (userId: number, frequency: string) => {
    setReportFrequencyMap((prev) => ({ ...prev, [userId]: frequency }));
    const res = await apiFetch(`/api/admin/users/${userId}/report-settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frequency })
    });
    if (!res?.ok) {
      alert('تعذر تحديث إعداد التقرير');
      fetchUsers();
    }
  };

  const handleDelete = (id: number) => {
    setConfirmConfig({
      isOpen: true,
      title: 'حذف الطالب',
      message: 'هل أنت متأكد من حذف هذا الطالب؟ سيتم حذف جميع بياناته ونتائجه نهائياً.',
      onConfirm: async () => {
        const res = await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
        if (res && res.ok) {
          fetchUsers();
          alert('تم حذف الطالب بنجاح');
        } else {
          const errorMessage = res ? await res.text() : 'حدث خطأ أثناء الحذف';
          alert(errorMessage);
        }
      }
    });
  };

  const handleBan = async () => {
    const until = new Date();
    until.setDate(until.getDate() + parseInt(banDuration));
    
    const res = await apiFetch(`/api/admin/users/${selectedUser.id}/ban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ until: until.toISOString(), message: statusMsg })
    });
    if (res && res.ok) {
      setShowBanModal(false);
      fetchUsers();
    }
  };

  const handleUnban = async (id: number) => {
    const res = await apiFetch(`/api/admin/users/${id}/unban`, {
      method: 'POST'
    });
    if (res && res.ok) fetchUsers();
  };

  const handleSendMessage = async () => {
    const res = await apiFetch(`/api/admin/users/${selectedUser.id}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: statusMsg })
    });
    if (res && res.ok) {
      setShowMessageModal(false);
      fetchUsers();
    }
  };

  const handleGrantAccess = async () => {
    if (!selectedLessonId) return;
    const res = await apiFetch(`/api/admin/users/${selectedUser.id}/subscriptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson_id: selectedLessonId, expires_at: accessExpiry || null })
    });
    if (res && res.ok) {
      setShowAccessModal(false);
      setSelectedLessonId('');
      setAccessExpiry('');
      alert('تم منح الطالب الوصول وإرسال إشعار له');
      fetchUsers();
    }
  };

  const fetchUserResults = async (userId: number) => {
    const res = await apiFetch(`/api/admin/users/${userId}/results`);
    if (res) {
      setUserResults(await res.json());
      setShowResultsModal(true);
    }
  };

  const handleOpenEditUser = async (student: any) => {
    const res = await apiFetch(`/api/admin/users/${student.id}`);
    if (!res?.ok) return alert('تعذر تحميل بيانات الطالب');
    const data = await res.json();
    setSelectedUser(student);
    setEditUserData({
      name: data.name || '',
      first_name: data.first_name || '',
      second_name: data.second_name || '',
      third_name: data.third_name || '',
      email: data.email || '',
      phone: data.phone || '',
      parent_phone: data.parent_phone || '',
      birth_date: data.birth_date || '',
      governorate: data.governorate || 'alexandria',
      study_track: data.study_track || '',
      grade: data.grade || '1st_prep',
      gender: data.gender || 'male',
      password: ''
    });
    setShowEditUserModal(true);
  };

  const handleSaveUserEdit = async () => {
    if (!selectedUser?.id) return;
    const payload = {
      ...editUserData,
      name: [editUserData.first_name, editUserData.second_name, editUserData.third_name].map((item: string) => String(item || '').trim()).filter(Boolean).join(' ') || editUserData.name
    };
    const res = await apiFetch(`/api/admin/users/${selectedUser.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = res ? await res.json() : null;
    if (!res?.ok) return alert(data?.error || 'تعذر حفظ بيانات الطالب');
    setShowEditUserModal(false);
    fetchUsers();
  };

  const filteredUsers = users.filter(u => {
    const gradeMatch = !gradeFilter || u.grade === gradeFilter;
    const isBanned = u.banned_until && new Date(u.banned_until) > new Date();
    const statusMatch = !statusFilter || 
      (statusFilter === 'active' && !isBanned) || 
      (statusFilter === 'banned' && isBanned);
    const q = String(searchQuery || '').trim().toLowerCase();
    const searchMatch = !q || [u.name, u.phone, u.email, u.parent_phone, u.birth_date, getGradeLabel(u.grade), getGovernorateLabel(u.governorate), getStudyTrackLabel(u.study_track)].join(' ').toLowerCase().includes(q);
    return gradeMatch && statusMatch && searchMatch;
  });

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold mb-2">قائمة الطلاب</h2>
        <p className="text-slate-500 mb-4">إدارة وعرض بيانات الطلاب المسجلين</p>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">إجمالي الطلاب:</span>
          <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">{filteredUsers.length}</span>
        </div>
      </div>
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
        <div className="flex items-center justify-start gap-6">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-slate-700 whitespace-nowrap">تصفية حسب الصف:</label>
            <CustomDropdown
              value={gradeFilter}
              onChange={(value) => setGradeFilter(value)}
              options={gradeOptions}
              placeholder="كل الصفوف"
              className="min-w-[200px]"
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-slate-700 whitespace-nowrap">تصفية حسب الحالة:</label>
            <CustomDropdown
              value={statusFilter}
              onChange={(value) => setStatusFilter(value)}
              options={[
                { value: '', label: 'كل الحالات' },
                { value: 'active', label: 'نشط' },
                { value: 'banned', label: 'محظور' }
              ]}
              placeholder="كل الحالات"
              className="min-w-[150px]"
            />
          </div>
        </div>
      </div>
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-right min-w-[800px]">
          <thead className="bg-slate-100 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-semibold text-slate-700">الاسم</th>
              <th className="px-6 py-4 font-semibold text-slate-700">الهاتف</th>
              <th className="px-6 py-4 font-semibold text-slate-700">الصف</th>
              <th className="px-6 py-4 font-semibold text-slate-700">الحالة</th>
              <th className="px-6 py-4 font-semibold text-slate-700">تقارير ولي الأمر</th>
              <th className="px-6 py-4 font-semibold text-slate-700">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(u => {
              const isBanned = u.banned_until && new Date(u.banned_until) > new Date();
              return (
                <tr key={u.id} className="border-b border-slate-50">
                  <td className="p-4 font-bold"><div className="space-y-1"><div>{u.name}</div><div className="flex flex-wrap gap-2 text-[11px] font-black text-slate-500"><span className="rounded-full bg-slate-100 px-2 py-1">{getGovernorateLabel(u.governorate)}</span>{isSecondaryGradeValue(u.grade) ? <span className="rounded-full bg-sky-50 px-2 py-1 text-sky-700">{getStudyTrackLabel(u.study_track)}</span> : null}</div></div></td>
                  <td className="p-4">{u.phone}</td>
                  <td className="p-4">{getGradeLabel(u.grade)}</td>
                  <td className="p-4">
                    {isBanned ? (
                      <span className="bg-red-100 text-red-600 px-3 py-1 rounded-full text-xs font-bold">محظور</span>
                    ) : (
                      <span className="bg-green-100 text-green-600 px-3 py-1 rounded-full text-xs font-bold">نشط</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="min-w-[180px]">
                      <CustomDropdown
                        value={reportFrequencyMap[u.id] || 'manual'}
                        onChange={(value) => handleUpdateReportFrequency(u.id, value)}
                        options={[
                          { value: 'manual', label: 'يدوي' },
                          { value: 'weekly', label: 'أسبوعي' },
                          { value: 'monthly', label: 'شهري' }
                        ]}
                        placeholder="نمط التقرير"
                      />
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <button onClick={() => handleOpenEditUser(u)} className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-violet-600 hover:bg-violet-50 transition-all duration-200 shadow-sm" title="تعديل الطالب" aria-label="تعديل الطالب"><Edit2 size={18} /></button>
                      <button onClick={() => { setSelectedUser(u); setStatusMsg(''); setShowMessageModal(true); }} className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-indigo-600 hover:bg-indigo-50 transition-all duration-200 shadow-sm" title="إرسال رسالة للطالب" aria-label="إرسال رسالة للطالب"><Mail size={18} /></button>
                      {canViewParentReports ? <button onClick={() => handlePreviewParentReport(u)} className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-sky-600 hover:bg-sky-50 transition-all duration-200 shadow-sm" title="معاينة التقرير" aria-label="معاينة التقرير"><Eye size={18} /></button> : null}
                      {canViewParentReports ? <button onClick={() => handleSendParentReport(u)} disabled={parentReportLoadingId === u.id} className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-emerald-600 hover:bg-emerald-50 transition-all duration-200 shadow-sm disabled:opacity-60" title="إرسال تقرير واتساب" aria-label="إرسال تقرير واتساب"><Phone size={18} /></button> : null}
                      <button onClick={() => handleFeatureTopper(u)} className={`inline-flex items-center justify-center w-10 h-10 rounded-2xl border transition-all duration-200 shadow-sm ${leaderboardHighlights.some((item:any) => Number(item.user_id) === Number(u.id) && String(item.grade) === String(u.grade)) ? 'border-amber-300 bg-amber-50 text-amber-600' : 'border-slate-300 bg-slate-50 text-amber-500 hover:bg-amber-50'}`} title="إدارة الأوائل" aria-label="إدارة الأوائل"><Trophy size={18} /></button>
                      <button 
                        onClick={() => { setSelectedUser(u); fetchUserResults(u.id); }}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all duration-200 shadow-sm"
                        title="عرض النتائج"
                        aria-label="عرض النتائج"
                      >
                        <Trophy size={18} />
                      </button>
                      <button 
                        onClick={() => { window.history.pushState(null, '', '/messages'); window.dispatchEvent(new PopStateEvent('popstate')); window.dispatchEvent(new CustomEvent('openMessagesWithStudent', { detail: { studentId: u.id } })); }}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-sky-500 hover:bg-sky-50 hover:text-sky-700 transition-all duration-200 shadow-sm"
                        title="فتح الشات"
                        aria-label="فتح الشات"
                      >
                        <MessageSquare size={18} />
                      </button>
                      <button 
                        onClick={() => { setSelectedUser(u); setSelectedLessonId(''); setAccessExpiry(''); setShowAccessModal(true); }}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-200 shadow-sm"
                        title="منح وصول لدرس"
                        aria-label="منح وصول لدرس"
                      >
                        <Key size={18} />
                      </button>
                      {isBanned ? (
                        <button 
                          onClick={() => handleUnban(u.id)}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-200 shadow-sm"
                          title="إلغاء الحظر"
                          aria-label="إلغاء الحظر"
                        >
                          <CheckCircle size={18} />
                        </button>
                      ) : (
                        <button 
                          onClick={() => { setSelectedUser(u); setShowBanModal(true); }}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-orange-500 hover:bg-orange-50 hover:text-orange-700 transition-all duration-200 shadow-sm"
                          title="حظر مؤقت"
                          aria-label="حظر مؤقت"
                        >
                          <Slash size={18} />
                        </button>
                      )}
                      <button 
                        onClick={() => handleDelete(u.id)}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-2xl border border-slate-300 bg-slate-50 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-all duration-200 shadow-sm"
                        title="حذف نهائي"
                        aria-label="حذف نهائي"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showEditUserModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl p-6 space-y-5">
            <div className="flex items-center justify-between"><h3 className="text-2xl font-black">تعديل بيانات الطالب</h3><button onClick={() => setShowEditUserModal(false)}><X /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input value={editUserData.first_name} onChange={(e) => setEditUserData({ ...editUserData, first_name: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="الاسم الأول" />
              <input value={editUserData.second_name} onChange={(e) => setEditUserData({ ...editUserData, second_name: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="الاسم الثاني" />
              <input value={editUserData.third_name} onChange={(e) => setEditUserData({ ...editUserData, third_name: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="الاسم الثالث" />
              <input value={editUserData.email} onChange={(e) => setEditUserData({ ...editUserData, email: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="البريد الإلكتروني" />
              <input value={editUserData.phone} onChange={(e) => setEditUserData({ ...editUserData, phone: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="رقم الهاتف" />
              <input value={editUserData.parent_phone} onChange={(e) => setEditUserData({ ...editUserData, parent_phone: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" placeholder="رقم ولي الأمر" />
              <CustomDropdown value={editUserData.grade} onChange={(value) => setEditUserData({ ...editUserData, grade: value, study_track: isSecondaryGradeValue(value) ? editUserData.study_track : '' })} options={gradeOptions.filter((g:any) => g.value)} placeholder="الصف" />
              <CustomDropdown value={editUserData.governorate} onChange={(value) => setEditUserData({ ...editUserData, governorate: value })} options={egyptGovernorateOptions} placeholder="المحافظة" />
              <input type="date" value={editUserData.birth_date} onChange={(e) => setEditUserData({ ...editUserData, birth_date: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold" max={new Date().toISOString().split('T')[0]} />
              <CustomDropdown value={editUserData.gender} onChange={(value) => setEditUserData({ ...editUserData, gender: value })} options={[{ value: 'male', label: 'ذكر' }, { value: 'female', label: 'أنثى' }]} placeholder="النوع" />
              {isSecondaryGradeValue(editUserData.grade) ? <CustomDropdown value={editUserData.study_track} onChange={(value) => setEditUserData({ ...editUserData, study_track: value })} options={secondaryTrackOptions} placeholder="اختر الشعبة" /> : null}
              <input value={editUserData.password} onChange={(e) => setEditUserData({ ...editUserData, password: e.target.value })} className="p-4 rounded-2xl border border-slate-200 font-bold md:col-span-2" placeholder="كلمة مرور جديدة (اختياري)" />
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowEditUserModal(false)} className="px-5 py-3 rounded-2xl bg-slate-100 font-black">إلغاء</button>
              <button onClick={handleSaveUserEdit} className="px-5 py-3 rounded-2xl bg-primary text-white font-black">حفظ التعديلات</button>
            </div>
          </div>
        </div>
      )}

      {/* Ban Modal */}
      {showBanModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-white">
            <h3 className="text-2xl font-black mb-6">حظر الطالب: {selectedUser?.name}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-2">مدة الحظر (بالأيام)</label>
                <CustomDropdown
                  value={banDuration}
                  onChange={(value) => setBanDuration(value)}
                  options={[
                    { value: '1', label: 'يوم واحد' },
                    { value: '3', label: '3 أيام' },
                    { value: '7', label: 'أسبوع' },
                    { value: '30', label: 'شهر' },
                    { value: '365', label: 'سنة' }
                  ]}
                  placeholder="اختر المدة"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-2">رسالة للطالب (اختياري)</label>
                <textarea 
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold h-24"
                  placeholder="مثال: يرجى التواصل مع الدكتور إسماعيل..."
                  value={statusMsg}
                  onChange={(e) => setStatusMsg(e.target.value)}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={handleBan} className="flex-1 bg-red-500 text-white py-4 rounded-2xl font-black hover:bg-red-600 transition-all shadow-lg shadow-red-200">تأكيد الحظر</button>
                <button onClick={() => setShowBanModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black hover:bg-slate-200 transition-all">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Message Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-white">
            <h3 className="text-2xl font-black mb-6">تحديث حالة الطالب: {selectedUser?.name}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-2">الرسالة التي ستظهر للطالب</label>
                <textarea 
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold h-32"
                  placeholder="مثال: يرجى إرسال صورة الوصل..."
                  value={statusMsg}
                  onChange={(e) => setStatusMsg(e.target.value)}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={handleSendMessage} className="flex-1 bg-primary text-white py-4 rounded-2xl font-black hover:bg-blue-700 transition-all shadow-lg shadow-primary/20">حفظ الرسالة</button>
                <button onClick={() => setShowMessageModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black hover:bg-slate-200 transition-all">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Access Modal */}
      {showAccessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-white">
            <h3 className="text-2xl font-black mb-6">منح وصول مباشر: {selectedUser?.name}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-2">اختر الدرس</label>
                <CustomDropdown
                  value={selectedLessonId}
                  onChange={(value) => setSelectedLessonId(value)}
                  options={[
                    { value: '', label: 'اختر درساً...' },
                    ...lessons.filter((lesson: any) => !selectedUser?.grade || lesson.grade === selectedUser.grade).map((lesson: any) => ({
                      value: lesson.id.toString(),
                      label: lesson.title
                    }))
                  ]}
                  placeholder="اختر درساً..."
                />
              </div>
              <ModernDateField label="تاريخ انتهاء الوصول (اختياري)" value={accessExpiry ? getDateInputValue(accessExpiry) : ''} helper="سيُغلق الوصول نهاية هذا اليوم" onChange={(e: any) => setAccessExpiry(e.target.value ? `${e.target.value}T23:59` : '')} />
              <div className="flex gap-4 pt-4">
                <button onClick={handleGrantAccess} className="flex-1 bg-emerald-500 text-white py-4 rounded-2xl font-black hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-200">منح الوصول</button>
                <button onClick={() => setShowAccessModal(false)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black hover:bg-slate-200 transition-all">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results Modal */}
      {showResultsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] p-8 max-w-2xl w-full shadow-2xl border border-white max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-black">نتائج الطالب: {selectedUser?.name}</h3>
              <button onClick={() => setShowResultsModal(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2">
              <table className="w-full text-right">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="p-4 font-bold">الامتحان</th>
                    <th className="p-4 font-bold">الدرجة</th>
                    <th className="p-4 font-bold">الحالة</th>
                    <th className="p-4 font-bold">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {userResults.map(r => (
                    <React.Fragment key={r.id}>
                      <tr className="border-b border-slate-50">
                        <td className="p-4 font-bold">{r.exam_title}<div className="text-[11px] text-slate-400 mt-1">عدد المحاولات: {r.attempts?.length || 0}</div></td>
                        <td className="p-4 text-primary font-bold">{r.score} / {r.total_possible}</td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${r.status === 'pass' ? 'bg-green-100 text-green-600' : r.status === 'pending_review' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600'}`}>
                            {r.status === 'pass' ? 'ناجح' : r.status === 'pending_review' ? 'بانتظار المراجعة' : 'راسب'}
                          </span>
                        </td>
                        <td className="p-4 text-slate-400 text-xs">{new Date(r.completed_at).toLocaleDateString('ar-EG')}</td>
                      </tr>
                      {Array.isArray(r.attempts) && r.attempts.length ? (
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <td colSpan={4} className="p-4">
                            <div className="flex flex-wrap gap-3">
                              {r.attempts.map((attempt: any) => (
                                <div key={attempt.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 min-w-[220px]">
                                  <p className="text-sm font-black text-slate-800">محاولة {attempt.attempt_number}</p>
                                  <p className="text-xs text-slate-500 mt-1">{attempt.score} / {attempt.total_possible}</p>
                                  <p className="text-xs text-slate-500 mt-1">المدة: {attempt.duration_seconds ? Math.max(1, Math.round(Number(attempt.duration_seconds) / 60)) : 0} دقيقة</p>
                                  <p className="text-[11px] text-slate-400 mt-1">{new Date(attempt.completed_at).toLocaleString('ar-EG')}</p>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  ))}
                  {userResults.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-10 text-center text-slate-400 font-bold">لا توجد نتائج لهذا الطالب بعد</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal 
        isOpen={confirmConfig.isOpen}
        onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
      />
      <ParentReportPreviewModal report={parentReportPreview} studentName={selectedUser?.name} onClose={() => setParentReportPreview(null)} />
    </div>
  );
};


const ContactPage = () => {
  const { settings } = usePublicPlatformData();
  const toneMap: Record<string, string> = {
    contact_phone: 'from-blue-500 to-cyan-400',
    contact_whatsapp: 'from-emerald-500 to-teal-400',
    contact_facebook: 'from-sky-500 to-blue-500',
    contact_instagram: 'from-pink-500 to-rose-400',
    contact_youtube: 'from-rose-500 to-orange-400',
    contact_email: 'from-violet-500 to-indigo-400',
  };
  const cards = getPlatformLinks(settings).map((item) => ({
    title: item.label,
    value: item.value,
    href: item.href,
    icon: item.icon,
    tone: toneMap[item.key] || 'from-blue-500 to-cyan-400'
  }));

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow="تواصل معنا"
        title="كل وسائل التواصل في مكان واحد"
        description="الروابط هنا يتم التحكم بها من صفحة إعدادات الأدمن، لذلك يسهل تحديث الهاتف وواتساب وفيسبوك وإنستجرام ويوتيوب في أي وقت."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {cards.map((card) => (
          <a
            key={card.title}
            href={card.href}
            target="_blank"
            rel="noreferrer"
            className="rounded-[2rem] border border-white/10 bg-slate-950/55 backdrop-blur-2xl p-6 shadow-2xl shadow-slate-950/20 hover:-translate-y-1 transition-all soft-animated-border"
          >
            <div className={`w-14 h-14 rounded-[1.25rem] bg-gradient-to-l ${card.tone} text-white flex items-center justify-center shadow-lg mb-5`}>
              <card.icon size={24} />
            </div>
            <h3 className="text-xl font-black text-white mb-2">{card.title}</h3>
            <p className="text-slate-300 text-sm break-words leading-7">{card.value}</p>
          </a>
        ))}
      </div>
    </div>
  );
};


type PlatformSettingsFormState = typeof defaultPlatformSettings & Record<string, any>;

const settingsSectionsMeta = [
  { id: 'settings-security', title: 'أمان الحساب', description: 'تغيير كلمة المرور، تسجيل الخروج، وحذف الحساب في صفحة مستقلة.', icon: Key, accent: 'from-blue-500/30 via-cyan-400/20 to-transparent' },
  { id: 'settings-profile', title: 'البيانات الشخصية', description: 'تعديل بيانات الحساب من صفحة مستقلة بعيداً عن صفحة الصور والملف الشخصي.', icon: User, accent: 'from-violet-500/30 via-sky-400/20 to-transparent' },
  { id: 'settings-contact', title: 'روابط التواصل', description: 'إدارة واتساب والهاتف والسوشيال وروابط التواصل الظاهرة للطلاب.', icon: Phone, accent: 'from-emerald-500/25 via-cyan-400/15 to-transparent' },
  { id: 'settings-certificates', title: 'إعدادات الشهادات', description: 'قالب الشهادة وجوائز المراكز الأولى والنصوص الافتراضية.', icon: Trophy, accent: 'from-amber-500/25 via-orange-400/15 to-transparent' },
  { id: 'settings-terms', title: 'إعدادات الترم الحالي', description: 'تحديد هل المنصة تعرض الترم الأول فقط أو الثاني فقط أو الاثنين معًا.', icon: LayoutDashboard, accent: 'from-cyan-500/25 via-blue-500/15 to-transparent' },
  { id: 'landing-page-editor', title: 'تعديل هوية المنصة', description: 'واجهة موحدة لهوية المنصة، شاشة تسجيل الدخول، وأهم النصوص الأساسية بدون تكرار بين الأقسام.', icon: Globe, accent: 'from-sky-500/30 via-blue-500/20 to-transparent' },
  { id: 'manage-supervisors', title: 'إدارة المشرفين', description: 'إضافة وحذف المشرفين من داخل الإعدادات بدل ظهورهم في القائمة الجانبية.', icon: Users, accent: 'from-slate-500/25 via-slate-300/10 to-transparent' },
  { id: 'settings-student-reviews', title: 'آراء الطلاب', description: 'مراجعة الآراء القادمة من الواجهة واعتمادها أو رفضها أو تثبيتها أو حذفها.', icon: Star, accent: 'from-amber-500/25 via-yellow-400/15 to-transparent' },
  { id: 'settings-contact-messages', title: 'رسائل تواصل معنا', description: 'صفحة مستقلة تعرض كل الرسائل المرسلة من الصفحة الرئيسية مع التحكم في حالتها.', icon: MessageSquare, accent: 'from-amber-500/25 via-orange-400/15 to-transparent' },
] as const;

const SettingsCardButton = ({ title, description, icon: Icon, onClick, badge, accent }: { title: string; description: string; icon: any; onClick?: () => void; badge?: string; accent?: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 text-right transition-all duration-300 hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/[0.1]"
  >
    <div className={`absolute inset-0 opacity-80 bg-gradient-to-br ${accent || 'from-blue-500/20 via-cyan-400/10 to-transparent'}`} />
    <div className="relative flex items-start gap-4">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.4rem] border border-white/10 bg-slate-950/50 text-sky-200 shadow-[0_12px_24px_rgba(2,6,23,.18)]">
        <Icon size={24} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-black text-white">{title}</h3>
          {badge ? <span className="rounded-full border border-sky-300/20 bg-sky-400/10 px-2.5 py-1 text-[11px] font-black text-sky-100">{badge}</span> : null}
        </div>
        <p className="mt-2 text-sm leading-7 text-slate-300">{description}</p>
        <div className="mt-4 inline-flex items-center gap-2 text-sm font-black text-sky-200">
          فتح الصفحة
          <ChevronLeft size={16} className="transition-transform group-hover:-translate-x-1" />
        </div>
      </div>
    </div>
  </button>
);

const SettingsBackButton = ({ onClick }: { onClick?: () => void }) => (
  <button type="button" onClick={onClick} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-sm font-black text-white transition hover:bg-white/12">
    <ChevronRight size={18} />
    الرجوع للإعدادات
  </button>
);

const usePlatformSettingsForm = (enabled: boolean) => {
  const { apiFetch } = useAuth();
  const [platformForm, setPlatformForm] = useState<PlatformSettingsFormState>({ ...(defaultPlatformSettings as PlatformSettingsFormState), ...(readCachedPlatformSettings() || {}) });
  const [platformSaved, setPlatformSaved] = useState('');
  const [isLoading, setIsLoading] = useState(enabled);

  usePlatformTheme(platformForm);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setIsLoading(true);
    apiFetch('/api/platform-settings')
      .then(async (res) => {
        if (!res || !res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data) {
          const nextSettings = { ...(defaultPlatformSettings as PlatformSettingsFormState), ...data };
          setPlatformForm(nextSettings);
          cachePlatformSettings(nextSettings);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const savePlatformSettings = async (message = 'تم حفظ الإعدادات بنجاح') => {
    const res = await apiFetch('/api/platform-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(platformForm)
    });
    if (res?.ok) {
      cachePlatformSettings(platformForm);
      broadcastPlatformSettings(platformForm);
      setPlatformSaved(message);
      window.setTimeout(() => setPlatformSaved(''), 2200);
      return true;
    }
    return false;
  };

  return { platformForm, setPlatformForm, platformSaved, setPlatformSaved, savePlatformSettings, isLoading };
};

const SettingsPage = ({ onNavigate }: { onNavigate?: (tab: string) => void }) => {
  const { user } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'supervisor';

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader
        eyebrow={isStaff ? 'لوحة تحكم منظمة' : 'إدارة الحساب'}
        title={isStaff ? 'إعدادات المنصة' : 'إعدادات الحساب'}
        description={isStaff ? 'كل قسم أصبح في صفحة مستقلة حتى تفتح الجزء المطلوب فقط بدون زحمة أو تشتيت.' : 'افتح القسم المطلوب من الأزرار التالية لإدارة حسابك بشكل أسهل.'}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SettingsCardButton title="أمان الحساب" description="تغيير كلمة المرور، تسجيل الخروج، وحذف الحساب بعيداً عن باقي الإعدادات." icon={Key} onClick={() => onNavigate?.('settings-security')} accent="from-blue-500/25 via-cyan-400/15 to-transparent" />
        <SettingsCardButton title={isStaff ? 'بيانات المدرس' : 'البيانات الشخصية'} description={isStaff ? 'اسم المدرس، الهاتف، البريد، والنوع في صفحة مستقلة بعيداً عن صفحة الصورة.' : 'تعديل بيانات الطالب من الإعدادات، بينما تبقى صفحة الملف الشخصي مخصصة للصور فقط.'} icon={User} onClick={() => onNavigate?.('settings-profile')} accent="from-violet-500/25 via-sky-400/15 to-transparent" />
        {isStaff ? settingsSectionsMeta.filter((item) => !['settings-security', 'settings-profile'].includes(item.id)).map((item) => (
          <div key={item.id}>
            <SettingsCardButton title={item.title} description={item.description} icon={item.icon} onClick={() => onNavigate?.(item.id)} accent={item.accent} badge={item.id === 'landing-page-editor' ? 'جديد' : undefined} />
          </div>
        )) : null}
      </div>

      <SurfaceCard className="p-5 md:p-6 lg:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg md:text-xl font-black text-white">المظهر العام للمنصة</h3>
            <p className="mt-2 text-sm leading-7 text-slate-300">الوضع الليلي يحافظ على الهوية الحالية كما هي، بينما الوضع النهاري يقدّم نسخة فاتحة احترافية مع نفس اللغة البصرية ودعم العربية وRTL.</p>
          </div>
          <ThemeToggleButton className="self-start md:self-auto" />
        </div>
      </SurfaceCard>

      <SurfaceCard className="p-5 md:p-6 lg:p-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg md:text-xl font-black text-white">شكل أحدث على الموبايل والتابلت</h3>
            <p className="mt-2 text-sm leading-7 text-slate-300">تم تجهيز الإعدادات لتشتغل على صفحات مستقلة، وده بيسهّل الحركة من الموبايل بدون سكرول طويل أو أقسام متداخلة.</p>
          </div>
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-3 text-sm font-bold text-slate-200">اختر القسم المطلوب واشتغل عليه مباشرة</div>
        </div>
      </SurfaceCard>
    </div>
  );
};

const SettingsProfileDetailsPage = ({ onBack }: { onBack?: () => void }) => {
  const { user, apiFetch, updateUser } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'supervisor';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState<any>({
    name: '',
    first_name: '',
    second_name: '',
    third_name: '',
    email: '',
    phone: '',
    parent_phone: '',
    birth_date: '',
    governorate: 'alexandria',
    study_track: '',
    gender: 'male',
    bio: '',
    grade: ''
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch('/api/profile')
      .then(async (res) => {
        if (!res?.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!data || cancelled) return;
        setForm({
          name: data.name || '',
          first_name: data.first_name || '',
          second_name: data.second_name || '',
          third_name: data.third_name || '',
          email: data.email || '',
          phone: data.phone || '',
          parent_phone: data.parent_phone || '',
          birth_date: data.birth_date || '',
          governorate: data.governorate || 'alexandria',
          study_track: data.study_track || '',
          gender: data.gender || 'male',
          bio: data.bio || '',
          grade: data.grade || user?.grade || ''
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiFetch, user?.grade]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved('');

    const firstName = String(form.first_name || '').trim();
    const secondName = String(form.second_name || '').trim();
    const thirdName = String(form.third_name || '').trim();
    if (!firstName || !secondName || !thirdName) {
      setError('الاسم الثلاثي مطلوب');
      return;
    }

    if (!isStaff && !form.birth_date) {
      setError('يرجى اختيار تاريخ الميلاد');
      return;
    }

    if (!isStaff && isSecondaryGradeValue(form.grade || user?.grade) && !form.study_track) {
      setError('اختر الشعبة للمرحلة الثانوية');
      return;
    }

    setSaving(true);
    const payload: any = {
      name: [firstName, secondName, thirdName].join(' ').trim(),
      first_name: firstName,
      second_name: secondName,
      third_name: thirdName,
      email: String(form.email || '').trim(),
      phone: normalizeEgyptPhoneInput(form.phone),
      gender: form.gender || 'male',
      bio: String(form.bio || '').trim()
    };

    if (!isStaff) {
      payload.parent_phone = normalizeEgyptPhoneInput(form.parent_phone);
      payload.birth_date = form.birth_date;
      payload.governorate = form.governorate || 'alexandria';
      payload.study_track = isSecondaryGradeValue(form.grade || user?.grade) ? form.study_track : '';
    }

    const res = await apiFetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res) {
      setError('فشل الاتصال بالخادم');
      setSaving(false);
      return;
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.error || 'تعذر حفظ البيانات');
      setSaving(false);
      return;
    }

    updateUser(payload);
    setSaved(isStaff ? 'تم حفظ بيانات المدرس بنجاح' : 'تم حفظ بيانات الطالب بنجاح');
    window.setTimeout(() => setSaved(''), 2200);
    setSaving(false);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader
        eyebrow="قسم مستقل"
        title={isStaff ? 'بيانات المدرس' : 'البيانات الشخصية'}
        description={isStaff ? 'هنا يتم تعديل بيانات المدرس فقط، بينما صفحة الملف الشخصي أصبحت مخصصة لتعديل الصورة وصورة الغلاف.' : 'تم نقل بيانات الطالب إلى الإعدادات، وأصبحت صفحة حسابي مخصصة لتعديل الصور فقط.'}
        action={<SettingsBackButton onClick={onBack} />}
      />

      <SurfaceCard className="p-5 md:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">{isStaff ? 'تحديث بيانات المدرس' : 'تحديث بيانات الطالب'}</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">{isStaff ? 'لا توجد هنا بيانات طالب مثل رقم ولي الأمر أو تاريخ الميلاد.' : 'يمكنك تعديل البيانات الأساسية من صفحة واحدة ومنظمة.'}</p>
          </div>
          {saved ? <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs font-black text-emerald-200">{saved}</span> : null}
        </div>

        {loading ? (
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 px-5 py-8 text-center font-bold text-slate-300">جاري تحميل البيانات...</div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2"><label className="block text-sm font-black text-slate-200">الاسم الأول</label><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
              <div className="space-y-2"><label className="block text-sm font-black text-slate-200">الاسم الثاني</label><input value={form.second_name} onChange={(e) => setForm({ ...form, second_name: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
              <div className="space-y-2"><label className="block text-sm font-black text-slate-200">الاسم الثالث</label><input value={form.third_name} onChange={(e) => setForm({ ...form, third_name: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
              <div className="space-y-2 md:col-span-2"><label className="block text-sm font-black text-slate-200">البريد الإلكتروني</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" dir="ltr" /></div>
              <div className="space-y-2"><label className="block text-sm font-black text-slate-200">رقم الهاتف</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" maxLength={11} /></div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2"><label className="block text-sm font-black text-slate-200">النوع</label><CustomDropdown value={form.gender} onChange={(value) => setForm({ ...form, gender: value })} options={[{ value: 'male', label: 'ذكر' }, { value: 'female', label: 'أنثى' }]} placeholder="اختر النوع" /></div>
              {!isStaff ? <div className="space-y-2"><label className="block text-sm font-black text-slate-200">المحافظة</label><CustomDropdown value={form.governorate} onChange={(value) => setForm({ ...form, governorate: value })} options={egyptGovernorateOptions} placeholder="اختر المحافظة" /></div> : null}
              {!isStaff ? <div className="space-y-2"><label className="block text-sm font-black text-slate-200">رقم ولي الأمر</label><input value={form.parent_phone} onChange={(e) => setForm({ ...form, parent_phone: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" placeholder="01xxxxxxxxx" dir="ltr" inputMode="numeric" maxLength={11} /></div> : null}
              {!isStaff ? <div className="space-y-2"><label className="block text-sm font-black text-slate-200">تاريخ الميلاد</label><input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" max={new Date().toISOString().split('T')[0]} /></div> : null}
              {!isStaff && isSecondaryGradeValue(form.grade || user?.grade) ? <div className="space-y-2 md:col-span-2"><label className="block text-sm font-black text-slate-200">الشعبة</label><CustomDropdown value={form.study_track} onChange={(value) => setForm({ ...form, study_track: value })} options={secondaryTrackOptions} placeholder="اختر الشعبة" /></div> : null}
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-black text-slate-200">نبذة مختصرة</label>
              <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={5} className="fresh-input p-4 font-bold transition-all duration-300" placeholder={isStaff ? 'نبذة مختصرة عن المدرس...' : 'نبذة مختصرة عن الطالب...'} />
            </div>

            {error ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-100">{error}</div> : null}

            <div className="flex flex-wrap gap-3">
              <PrimaryButton type="submit" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ البيانات'}</PrimaryButton>
              <PrimaryButton type="button" variant="ghost" onClick={() => onBack?.()}>رجوع</PrimaryButton>
            </div>
          </form>
        )}
      </SurfaceCard>
    </div>
  );
};

const SettingsSecurityPage = ({ onBack }: { onBack?: () => void }) => {
  const { apiFetch, logout } = useAuth();
  const [confirmConfig, setConfirmConfig] = useState<any>({ isOpen: false, onConfirm: () => {}, title: '', message: '' });
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordError('جميع الحقول مطلوبة');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('كلمات المرور الجديدة غير متطابقة');
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل');
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await apiFetch('/api/profile/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oldPassword: passwordForm.oldPassword,
          newPassword: passwordForm.newPassword
        })
      });

      if (res && res.ok) {
        setPasswordSuccess('تم تغيير كلمة المرور بنجاح! ✅');
        setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
        setTimeout(() => {
          setShowPasswordModal(false);
          setPasswordSuccess('');
        }, 2000);
      } else {
        const data = await res?.json();
        setPasswordError(data?.error || 'فشل تغيير كلمة المرور');
      }
    } catch (err) {
      setPasswordError('حدث خطأ في الاتصال بالخادم');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleDeleteAccount = () => {
    setConfirmConfig({
      isOpen: true,
      title: 'حذف الحساب نهائياً',
      message: '⚠️ تحذير: هل أنت متأكد من حذف حسابك نهائياً؟ سيتم حذف جميع بياناتك ونتائجه ولا يمكن التراجع عن هذا الإجراء.',
      onConfirm: async () => {
        const res = await apiFetch('/api/profile', { method: 'DELETE' });
        if (res && res.ok) {
          alert('تم حذف الحساب بنجاح');
          logout();
        }
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="قسم مستقل" title="أمان الحساب" description="كل ما يخص كلمة المرور والجلسة الحالية وحذف الحساب في مكان واحد ومنظم." action={<SettingsBackButton onClick={onBack} />} />

      <SurfaceCard className="p-4 sm:p-6 md:p-8 space-y-5 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 md:p-6 bg-blue-500/10 rounded-3xl border border-blue-400/15">
          <div>
            <h3 className="text-sky-200 font-black text-lg mb-1">تغيير كلمة المرور</h3>
            <p className="text-slate-300 text-sm font-bold">حدّث كلمة المرور الخاصة بك لتعزيز أمان حسابك</p>
          </div>
          <button onClick={() => setShowPasswordModal(true)} className="bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white px-6 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-blue-500/20">
            تغيير الآن
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 md:p-6 bg-white/6 rounded-3xl border border-white/10">
          <div>
            <h3 className="text-white font-black text-lg mb-1">تسجيل الخروج</h3>
            <p className="text-slate-300 text-sm font-bold">سيتم إنهاء جلستك الحالية والخروج من الحساب</p>
          </div>
          <button onClick={() => { if (window.confirm('هل أنت متأكد من رغبتك في تسجيل الخروج؟')) logout(); }} className="bg-white/8 text-rose-200 border border-white/10 px-6 py-3 rounded-2xl font-bold hover:bg-white/12 transition-all flex items-center gap-2 shadow-sm">
            <LogOut size={20} />
            تسجيل الخروج
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 md:p-6 bg-rose-500/10 rounded-3xl border border-rose-400/15">
          <div>
            <h3 className="text-rose-200 font-black text-lg mb-1">حذف الحساب</h3>
            <p className="text-slate-300 text-sm font-bold">سيتم حذف كافة بياناتك ونتائجك بشكل نهائي</p>
          </div>
          <button onClick={handleDeleteAccount} className="bg-gradient-to-l from-rose-500 to-pink-500 text-white px-6 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-rose-500/20">
            حذف حسابي
          </button>
        </div>
      </SurfaceCard>

      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-slate-950/95 w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden border border-white/10">
            <div className="p-8 space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-blue-500/12 text-sky-200 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-400/15">
                  <Key size={32} />
                </div>
                <h3 className="text-xl font-black text-white">تغيير كلمة المرور</h3>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-200">كلمة المرور القديمة</label>
                  <input type="password" placeholder="أدخل كلمة المرور الحالية" className="w-full p-3 bg-white/8 border border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold text-white placeholder:text-slate-400" value={passwordForm.oldPassword} onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-200">كلمة المرور الجديدة</label>
                  <input type="password" placeholder="أدخل كلمة المرور الجديدة" className="w-full p-3 bg-white/8 border border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold text-white placeholder:text-slate-400" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-200">تأكيد كلمة المرور الجديدة</label>
                  <input type="password" placeholder="أعد إدخال كلمة المرور الجديدة" className="w-full p-3 bg-white/8 border border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold text-white placeholder:text-slate-400" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} required />
                </div>

                {passwordError ? <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-rose-500/12 text-rose-100 rounded-xl text-sm font-bold border border-rose-400/20 text-center">{passwordError}</motion.div> : null}
                {passwordSuccess ? <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-emerald-500/12 text-emerald-100 rounded-xl text-sm font-bold border border-emerald-400/20 text-center">{passwordSuccess}</motion.div> : null}

                <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={passwordLoading} className="flex-1 bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white py-3 rounded-xl font-bold transition-all disabled:opacity-50">{passwordLoading ? 'جاري التحديث...' : 'تحديث كلمة المرور'}</button>
                  <button type="button" onClick={() => { setShowPasswordModal(false); setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' }); setPasswordError(''); setPasswordSuccess(''); }} className="flex-1 bg-white/8 text-slate-200 py-3 rounded-xl font-bold hover:bg-white/12 transition-all border border-white/10">إلغاء</button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}

      <ConfirmModal isOpen={confirmConfig.isOpen} onClose={() => setConfirmConfig({ ...confirmConfig, isOpen: false })} onConfirm={confirmConfig.onConfirm} title={confirmConfig.title} message={confirmConfig.message} />
    </div>
  );
};

const SettingsContactLinksPage = ({ onBack }: { onBack?: () => void }) => {
  const { platformForm, setPlatformForm, platformSaved, savePlatformSettings, isLoading } = usePlatformSettingsForm(true);
  const [selectedContactKey, setSelectedContactKey] = useState('contact_whatsapp');
  const contactLinkOptions = PLATFORM_CONTACT_LINK_OPTIONS;
  const selectedContactOption = contactLinkOptions.find((item) => item.key === selectedContactKey) || contactLinkOptions[1];
  const SelectedContactIcon = selectedContactOption.icon;

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="قسم مستقل" title="روابط التواصل" description="اختر المنصة المطلوبة وعدّل بياناتها بدون أي تشتيت من الأقسام الأخرى." action={<SettingsBackButton onClick={onBack} />} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.08fr,0.92fr]">
        <SurfaceCard className="p-5 md:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-xl font-black text-white">إدارة الروابط</h3>
              <p className="mt-1 text-sm font-bold text-slate-300">قسم منفصل بالكامل لروابط التواصل التي تظهر داخل المنصة والصفحة الخارجية.</p>
            </div>
            {platformSaved ? <span className="text-xs font-black text-emerald-200 bg-emerald-500/10 border border-emerald-400/20 px-3 py-2 rounded-full">{platformSaved}</span> : null}
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {contactLinkOptions.map((item) => {
              const Icon = item.icon;
              const active = item.key === selectedContactKey;
              return (
                <button key={item.key} type="button" onClick={() => setSelectedContactKey(item.key)} className={`rounded-[1.5rem] border px-4 py-4 text-right transition-all ${active ? 'border-sky-400/30 bg-sky-500/10 text-white' : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center"><Icon size={18} /></div>
                    <div>
                      <div className="font-black">{item.label}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{platformForm[item.key] ? 'تمت إضافته' : 'أضفه الآن'}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[1.25rem] bg-gradient-to-l from-blue-500 to-cyan-400 text-white flex items-center justify-center"><SelectedContactIcon size={20} /></div>
              <div>
                <h4 className="font-black text-white">تعديل الرابط المحدد</h4>
                <p className="text-sm text-slate-300 font-bold mt-1">بدّل بين الأزرار ثم عدّل القيمة المطلوبة فقط.</p>
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-black text-slate-200">{selectedContactOption.label}</label>
              <input value={platformForm[selectedContactOption.key] || ''} onChange={(e) => setPlatformForm({ ...platformForm, [selectedContactOption.key]: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" placeholder={selectedContactOption.placeholder} />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <PrimaryButton onClick={() => savePlatformSettings('تم حفظ روابط التواصل بنجاح')}>حفظ روابط التواصل</PrimaryButton>
            <PrimaryButton variant="ghost" onClick={() => setPlatformForm({ ...platformForm, [selectedContactOption.key]: '' })}>مسح الحقل الحالي</PrimaryButton>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 md:p-7 space-y-4">
          <h3 className="text-xl font-black text-white">معاينة الروابط</h3>
          <p className="text-sm font-bold text-slate-300">المصدر الآن موحد من إعدادات المنصة نفسها، وسيظهر في واجهة الطالب وشاشة تسجيل الدخول بنفس البيانات.</p>
          {isLoading ? <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm font-bold text-slate-300">جاري تحميل البيانات...</div> : null}
          <div className="rounded-[1.5rem] border border-white/10 bg-white/6 p-4 md:p-5">
            <p className="mb-3 text-xs font-black uppercase tracking-[0.18em] text-slate-400">معاينة الأيقونات الاجتماعية</p>
            <PlatformSocialLinks settings={platformForm} showLabels className="gap-3" />
          </div>
          {contactLinkOptions.filter((item) => Boolean(platformForm[item.key])).map((item) => (
            <div key={item.key} className="rounded-[1.5rem] border border-white/10 bg-white/6 px-4 py-4 flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-l from-blue-500 to-cyan-400 text-white flex items-center justify-center"><item.icon size={18} /></div>
              <div className="min-w-0">
                <p className="text-sm font-black text-white">{item.label}</p>
                <p className="text-xs text-slate-300 break-words">{platformForm[item.key]}</p>
              </div>
            </div>
          ))}
        </SurfaceCard>
      </div>
    </div>
  );
};

const SettingsBrandingPage = ({ onBack }: { onBack?: () => void }) => {
  const { apiFetch } = useAuth();
  const { platformForm, setPlatformForm, platformSaved, savePlatformSettings } = usePlatformSettingsForm(true);
  const [courseOptions, setCourseOptions] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/courses')
      .then(async (res) => {
        if (!res?.ok) return [];
        return res.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setCourseOptions(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="قسم مستقل" title="هوية المنصة" description="الاسم، بيانات المدرس، الألوان، وصورة الخلفية في صفحة مستقلة وخفيفة." action={<SettingsBackButton onClick={onBack} />} />
      <SurfaceCard className="p-5 md:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-xl font-black text-white">الهوية البصرية</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">عدّل اسم المنصة والوصف والهوية اللونية من هنا فقط.</p>
          </div>
          {platformSaved ? <span className="text-xs font-black text-emerald-200 bg-emerald-500/10 border border-emerald-400/20 px-3 py-2 rounded-full">{platformSaved}</span> : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">اسم المنصة</label><input value={platformForm.platform_name || ''} onChange={(e) => setPlatformForm({ ...platformForm, platform_name: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">الوصف المتحرك</label><input value={platformForm.platform_tagline || ''} onChange={(e) => setPlatformForm({ ...platformForm, platform_tagline: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">اسم صاحب المنصة</label><input value={platformForm.platform_owner_name || ''} onChange={(e) => setPlatformForm({ ...platformForm, platform_owner_name: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">التخصص أو اللقب</label><input value={platformForm.platform_owner_title || ''} onChange={(e) => setPlatformForm({ ...platformForm, platform_owner_title: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
        </div>

        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-black text-slate-200">الكورس المميز في صفحة تسجيل الدخول</label>
              <select value={String(platformForm.featured_login_course_id || '')} onChange={(e) => setPlatformForm({ ...platformForm, featured_login_course_id: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:ring-2 focus:ring-sky-400/40">
                <option value="" className="bg-slate-900 text-white">تلقائي حسب أحدث الكورسات</option>
                {courseOptions.map((course) => <option key={course.id} value={course.id} className="bg-slate-900 text-white">{course.name}</option>)}
              </select>
              <p className="text-xs font-bold text-slate-400">لو اخترت كورسًا هنا سيظهر أولاً في قسم الكورسات المميزة بصفحة تسجيل الدخول.</p>
            </div>
          </div>
          <div>
            <h4 className="font-black text-white">ألوان المنصة والخلفية</h4>
            <p className="text-sm text-slate-300 font-bold mt-1">تحكم في الهوية البصرية من غير لمس ملفات الكود.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2"><label className="block text-sm font-black text-slate-200">اللون الأساسي</label><input type="color" value={sanitizeHexColor(platformForm.primary_color || '', defaultPlatformSettings.primary_color)} onChange={(e) => setPlatformForm({ ...platformForm, primary_color: e.target.value })} className="h-14 w-full rounded-2xl border border-white/10 bg-transparent p-2" /></div>
            <div className="space-y-2"><label className="block text-sm font-black text-slate-200">اللون الثانوي</label><input type="color" value={sanitizeHexColor(platformForm.secondary_color || '', defaultPlatformSettings.secondary_color)} onChange={(e) => setPlatformForm({ ...platformForm, secondary_color: e.target.value })} className="h-14 w-full rounded-2xl border border-white/10 bg-transparent p-2" /></div>
            <div className="space-y-2"><label className="block text-sm font-black text-slate-200">لون الإبراز</label><input type="color" value={sanitizeHexColor(platformForm.accent_color || '', defaultPlatformSettings.accent_color)} onChange={(e) => setPlatformForm({ ...platformForm, accent_color: e.target.value })} className="h-14 w-full rounded-2xl border border-white/10 bg-transparent p-2" /></div>
          </div>
          <ImageUpload label="خلفية المنصة" currentImage={normalizePlatformImageUrl(platformForm.background_image_url || '')} onUpload={(url) => setPlatformForm({ ...platformForm, background_image_url: url })} type="cover" />
          <div className="grid grid-cols-1 lg:grid-cols-[auto,1fr] gap-5 items-center">
            <ImageUpload label="شعار المنصة" currentImage={normalizePlatformImageUrl(platformForm.logo_image_url || '')} onUpload={(url) => setPlatformForm({ ...platformForm, logo_image_url: url })} type="avatar" />
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/40 p-4 md:p-5 space-y-3">
              <div>
                <h4 className="font-black text-white">معاينة استخدام الشعار داخل المنصة</h4>
                <p className="mt-1 text-sm font-bold text-slate-300">هذه الصورة تُستخدم تلقائيًا في الهيدر والـ sidebar وكل أماكن هوية المنصة المرتبطة بالإعدادات.</p>
              </div>
              <div className="rounded-[1.25rem] border border-white/10 bg-white/5 p-3 md:p-4">
                <PlatformIdentityMark settings={platformForm} size="md" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <PrimaryButton onClick={() => savePlatformSettings('تم حفظ هوية المنصة بنجاح')}>حفظ هوية المنصة</PrimaryButton>
          <PrimaryButton variant="ghost" onClick={() => setPlatformForm({ ...platformForm, primary_color: defaultPlatformSettings.primary_color, secondary_color: defaultPlatformSettings.secondary_color, accent_color: defaultPlatformSettings.accent_color })}>استعادة ألوان المنصة</PrimaryButton>
        </div>
      </SurfaceCard>
    </div>
  );
};



const SettingsCertificatesPage = ({ onBack }: { onBack?: () => void }) => {
  const { platformForm, setPlatformForm, platformSaved, savePlatformSettings } = usePlatformSettingsForm(true);

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="قسم مستقل" title="إعدادات الشهادات" description="قالب الشهادة والمكافآت والنصوص الخاصة بالمراكز الأولى في صفحة مستقلة." action={<SettingsBackButton onClick={onBack} />} />
      <SurfaceCard className="p-5 md:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-xl font-black text-white">الشهادة والمكافآت</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">خصص شكل الشهادة والنصوص المعروضة للطلاب الأوائل.</p>
          </div>
          {platformSaved ? <span className="text-xs font-black text-emerald-200 bg-emerald-500/10 border border-emerald-400/20 px-3 py-2 rounded-full">{platformSaved}</span> : null}
        </div>
        <ImageUpload label="قالب الشهادة" currentImage={normalizePlatformImageUrl(platformForm.certificate_template_url || '')} onUpload={(url) => setPlatformForm({ ...platformForm, certificate_template_url: url })} type="cover" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">المركز الأول</label><input value={platformForm.certificate_reward_first || ''} onChange={(e) => setPlatformForm({ ...platformForm, certificate_reward_first: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">المركز الثاني</label><input value={platformForm.certificate_reward_second || ''} onChange={(e) => setPlatformForm({ ...platformForm, certificate_reward_second: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">المركز الثالث</label><input value={platformForm.certificate_reward_third || ''} onChange={(e) => setPlatformForm({ ...platformForm, certificate_reward_third: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
          <div className="space-y-2"><label className="block text-sm font-black text-slate-200">النص الافتراضي</label><input value={platformForm.certificate_reward_default || ''} onChange={(e) => setPlatformForm({ ...platformForm, certificate_reward_default: e.target.value })} className="fresh-input p-4 font-bold transition-all duration-300" /></div>
        </div>
        <div className="flex flex-wrap gap-3">
          <PrimaryButton onClick={() => savePlatformSettings('تم حفظ إعدادات الشهادات بنجاح')}>حفظ إعدادات الشهادات</PrimaryButton>
          <PrimaryButton variant="ghost" onClick={() => setPlatformForm({ ...platformForm, certificate_reward_first: '', certificate_reward_second: '', certificate_reward_third: '', certificate_reward_default: '' })}>مسح النصوص</PrimaryButton>
        </div>
      </SurfaceCard>
    </div>
  );
};


const SettingsTermsPage = ({ onBack }: { onBack?: () => void }) => {
  const { platformForm, setPlatformForm, platformSaved, savePlatformSettings } = usePlatformSettingsForm(true);

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="قسم مستقل" title="إعدادات الترم الحالي" description="حدد أي ترم يظهر داخل المنصة للطلاب والإدارة من نفس شاشة الإعدادات." action={<SettingsBackButton onClick={onBack} />} />
      <SurfaceCard className="p-5 md:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-xl font-black text-white">عرض الترم داخل المنصة</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">عند اختيار ترم واحد سيتم إخفاء محتوى الترم الآخر من صفحات الدروس والامتحانات والأكواد والتقارير وكل الفلاتر المرتبطة بالترم بشكل فوري. </p>
          </div>
          {platformSaved ? <span className="text-xs font-black text-emerald-200 bg-emerald-500/10 border border-emerald-400/20 px-3 py-2 rounded-full">{platformSaved}</span> : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-black text-slate-200">الترم الظاهر الآن</label>
            <CustomDropdown
              value={platformForm.active_term_mode || 'all'}
              onChange={(value) => setPlatformForm({ ...platformForm, active_term_mode: value || 'all' })}
              options={TERM_VISIBILITY_OPTIONS}
              placeholder="اختر طريقة العرض"
            />
          </div>
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4 text-sm font-bold text-slate-200 leading-7">
            {platformForm.active_term_mode === 'term_1' ? 'سيظهر الترم الأول فقط داخل المنصة الآن.' : platformForm.active_term_mode === 'term_2' ? 'سيظهر الترم الثاني فقط داخل المنصة الآن.' : 'سيظهر الترم الأول والثاني معًا داخل المنصة.'}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <PrimaryButton onClick={() => savePlatformSettings('تم حفظ إعدادات الترم بنجاح')}>حفظ إعدادات الترم</PrimaryButton>
          <PrimaryButton variant="ghost" onClick={() => setPlatformForm({ ...platformForm, active_term_mode: 'all' })}>إظهار كل الترمين</PrimaryButton>
        </div>
      </SurfaceCard>
    </div>
  );
};

const SettingsStudentReviewsPage = ({ onBack }: { onBack?: () => void }) => {
  const { apiFetch } = useAuth();
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<number | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/student-reviews');
    if (res?.ok) {
      const data = await res.json();
      setReviews(Array.isArray(data) ? data : []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const updateStatus = async (id: number, status: 'approved' | 'rejected') => {
    setWorkingId(id);
    const res = await apiFetch(`/api/admin/student-reviews/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res?.ok) await fetchReviews();
    setWorkingId(null);
  };

  const togglePin = async (review: any) => {
    setWorkingId(review.id);
    const res = await apiFetch(`/api/admin/student-reviews/${review.id}/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_pinned: review.is_pinned ? 0 : 1 })
    });
    if (res?.ok) await fetchReviews();
    setWorkingId(null);
  };

  const deleteReview = async (id: number) => {
    setWorkingId(id);
    const res = await apiFetch(`/api/admin/student-reviews/${id}`, { method: 'DELETE' });
    if (res?.ok) await fetchReviews();
    setWorkingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-sm font-black text-amber-200">إدارة خفيفة ومباشرة</div>
          <h2 className="text-3xl font-black text-white mt-2">آراء الطلاب</h2>
          <p className="mt-2 text-sm leading-7 text-slate-300">الآراء الجديدة تدخل بحالة انتظار. المعتمد فقط يظهر في الواجهة، والمثبت يظهر أولاً ثم تعرض بقية الآراء بشكل عشوائي.</p>
        </div>
        <SettingsBackButton onClick={onBack} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SurfaceCard className="p-5"><div className="text-sm text-slate-300">قيد المراجعة</div><div className="mt-2 text-3xl font-black text-white">{reviews.filter((item) => item.status === 'pending').length}</div></SurfaceCard>
        <SurfaceCard className="p-5"><div className="text-sm text-slate-300">معتمد</div><div className="mt-2 text-3xl font-black text-white">{reviews.filter((item) => item.status === 'approved').length}</div></SurfaceCard>
        <SurfaceCard className="p-5"><div className="text-sm text-slate-300">مثبت</div><div className="mt-2 text-3xl font-black text-white">{reviews.filter((item) => Number(item.is_pinned) === 1).length}</div></SurfaceCard>
      </div>

      <div className="space-y-4">
        {loading ? <SurfaceCard className="p-6 text-center text-slate-300 font-black">جارٍ تحميل الآراء...</SurfaceCard> : null}
        {!loading && reviews.length === 0 ? <SurfaceCard className="p-6 text-center text-slate-300 font-black">لا توجد آراء طلاب حتى الآن</SurfaceCard> : null}
        {reviews.map((review) => {
          const busy = workingId === review.id;
          const statusTone = review.status === 'approved' ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/20' : review.status === 'rejected' ? 'bg-rose-500/15 text-rose-200 border-rose-400/20' : 'bg-amber-500/15 text-amber-100 border-amber-400/20';
          return (
            <SurfaceCard key={review.id} className="p-5 md:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-black text-white">{review.student_name}</h3>
                    <span className={`rounded-full border px-3 py-1 text-xs font-black ${statusTone}`}>{review.status === 'approved' ? 'معتمد' : review.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</span>
                    {Number(review.is_pinned) === 1 ? <span className="rounded-full border border-sky-300/20 bg-sky-400/10 px-3 py-1 text-xs font-black text-sky-100">مثبت</span> : null}
                  </div>
                  <div className="flex gap-1 text-amber-300">{Array.from({ length: Math.min(5, Math.max(1, Number(review.rating || 5))) }).map((_, i) => <Star key={i} size={17} fill="currentColor" />)}</div>
                  <p className="text-sm leading-8 text-slate-200">{review.content}</p>
                  <div className="text-xs font-bold text-slate-400">{new Date(review.created_at).toLocaleString('ar-EG')}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy || review.status === 'approved'} onClick={() => updateStatus(review.id, 'approved')} className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-black text-emerald-100 disabled:opacity-50"><Check size={16} /> اعتماد</button>
                  <button disabled={busy || review.status === 'rejected'} onClick={() => updateStatus(review.id, 'rejected')} className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm font-black text-amber-100 disabled:opacity-50"><X size={16} /> رفض</button>
                  <button disabled={busy || review.status !== 'approved'} onClick={() => togglePin(review)} className="inline-flex items-center gap-2 rounded-2xl border border-sky-300/20 bg-sky-400/10 px-4 py-3 text-sm font-black text-sky-100 disabled:opacity-50"><Sparkles size={16} /> {Number(review.is_pinned) === 1 ? 'إلغاء التثبيت' : 'تثبيت'}</button>
                  <button disabled={busy} onClick={() => deleteReview(review.id)} className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-100 disabled:opacity-50"><Trash2 size={16} /> حذف</button>
                </div>
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
};

const SettingsContactMessagesPage = ({ onBack }: { onBack?: () => void }) => {
  const { apiFetch } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/contact-messages');
    const data = res?.ok ? await res.json() : [];
    if (Array.isArray(data)) {
      setItems(data);
      if (data.length && !data.some((item: any) => item.id === activeId)) setActiveId(data[0].id);
      if (!data.length) setActiveId(null);
    }
    setLoading(false);
  }, [apiFetch]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  const activeMessage = items.find((item) => item.id === activeId) || items[0] || null;

  const markAsRead = async (id: number) => {
    await apiFetch(`/api/admin/contact-messages/${id}/read`, { method: 'POST' });
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, is_read: 1, status: item.status === 'new' ? 'read' : item.status } : item));
  };

  const updateStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/admin/contact-messages/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res?.ok) setItems((prev) => prev.map((item) => item.id === id ? { ...item, status, is_read: status === 'new' ? item.is_read : 1 } : item));
  };

  const deleteMessage = async (id: number) => {
    const res = await apiFetch(`/api/admin/contact-messages/${id}`, { method: 'DELETE' });
    if (res?.ok) {
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      setActiveId(next[0]?.id || null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
      <SectionHeader eyebrow="مركز الرسائل" title="رسائل تواصل معنا" description="كل الرسائل المرسلة من الصفحة الرئيسية تظهر هنا بشكل منظم مع إمكانية القراءة والأرشفة والحذف." action={<SettingsBackButton onClick={onBack} />} />
      <div className="grid grid-cols-1 xl:grid-cols-[390px,1fr] gap-5">
        <SurfaceCard className="p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-black text-white">كل الرسائل</h3>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-black text-slate-200">{items.length} رسالة</span>
          </div>
          <div className="space-y-3 max-h-[70vh] overflow-auto pr-1">
            {loading ? <div className="text-sm font-black text-slate-300">جارٍ تحميل الرسائل...</div> : null}
            {!loading && !items.length ? <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 text-sm font-black text-slate-300">لا توجد رسائل حالياً.</div> : null}
            {items.map((item) => (
              <button key={item.id} type="button" onClick={() => { setActiveId(item.id); if (!item.is_read) markAsRead(item.id); }} className={`w-full rounded-[1.5rem] border p-4 text-right transition-all ${activeId === item.id ? 'border-sky-300/30 bg-sky-400/10' : 'border-white/10 bg-white/5 hover:bg-white/8'}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-black text-white truncate">{item.name}</div>
                    <div className="mt-1 text-xs font-bold text-slate-400 truncate">{item.email}</div>
                  </div>
                  {!item.is_read ? <span className="h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(74,222,128,.8)]" /> : null}
                </div>
                <div className="mt-3 text-xs font-bold leading-6 text-slate-300 line-clamp-2">{item.message}</div>
                <div className="mt-3 flex items-center justify-between gap-3 text-[11px] font-black text-slate-400">
                  <span>{new Date(item.created_at).toLocaleString('ar-EG')}</span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-slate-200">{item.status === 'new' ? 'جديدة' : item.status === 'read' ? 'مقروءة' : item.status === 'replied' ? 'تم الرد' : 'مؤرشفة'}</span>
                </div>
              </button>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 md:p-7">
          {activeMessage ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-2xl font-black text-white">{activeMessage.name}</h3>
                  <p className="mt-2 text-sm font-bold text-slate-300">{activeMessage.email}</p>
                  {activeMessage.phone ? <p className="mt-1 text-sm font-bold text-slate-400">{activeMessage.phone}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton variant="ghost" onClick={() => updateStatus(activeMessage.id, 'read')}>تعيين كمقروءة</PrimaryButton>
                  <PrimaryButton variant="ghost" onClick={() => updateStatus(activeMessage.id, 'replied')}>تم الرد</PrimaryButton>
                  <PrimaryButton variant="ghost" onClick={() => updateStatus(activeMessage.id, 'archived')}>أرشفة</PrimaryButton>
                  <PrimaryButton variant="danger" onClick={() => deleteMessage(activeMessage.id)}>حذف</PrimaryButton>
                </div>
              </div>
              <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                <div className="mb-3 text-xs font-black text-sky-200">تاريخ الإرسال: {new Date(activeMessage.created_at).toLocaleString('ar-EG')}</div>
                <p className="text-base leading-8 text-slate-100 whitespace-pre-wrap">{activeMessage.message}</p>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[320px] items-center justify-center rounded-[1.75rem] border border-white/10 bg-white/5 text-sm font-black text-slate-300">اختر رسالة من القائمة لعرض تفاصيلها</div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
};

const Dashboard = ({ onWatch, onNavigate, onTakeExam }: any) => {
  const { settings } = usePublicPlatformData();
  const [lessons, setLessons] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const { user, apiFetch } = useAuth();
  const [isRequesting, setIsRequesting] = useState(false);
  const welcomeTitle = String(settings?.student_welcome_title || 'مرحباً بك، {name}').replace('{name}', user?.name || '');
  const welcomeMessage = settings?.student_welcome_message || 'رحلتك أصبحت أوضح: ابدأ من آخر درس وصلت له، تابع الكورسات النشطة، ثم انتقل مباشرة إلى الاختبارات والنتائج.';

  useEffect(() => {
    const fetchDashboardData = async () => {
      const [lessonsRes, coursesRes, examsRes] = await Promise.all([
        apiFetch(`/api/lessons?grade=${user?.grade || ''}`),
        apiFetch(`/api/courses?grade=${user?.grade || ''}`),
        apiFetch(`/api/exams?grade=${user?.grade || ''}`)
      ]);

      if (lessonsRes) {
        const data = await lessonsRes.json();
        if (Array.isArray(data)) setLessons(data);
      }
      if (coursesRes) {
        const data = await coursesRes.json();
        if (Array.isArray(data)) setCourses(data);
      }
      if (examsRes) {
        const data = await examsRes.json();
        if (Array.isArray(data)) setExams(data);
      }
    };

    fetchDashboardData();
  }, [apiFetch, user?.grade]);

  const accessibleLessons = lessons.filter((lesson: any) => lesson.can_access !== false);
  const activeCourses = courses.filter((course: any) => lessons.some((lesson: any) => lesson.course_id === course.id && lesson.can_access !== false));
  const completedLessons = accessibleLessons.filter((lesson: any) => lesson.is_completed).length;
  const startedLessons = accessibleLessons.filter((lesson: any) => (lesson.progress_percent || 0) > 0);
  const progressAverage = accessibleLessons.length > 0 ? Math.round(accessibleLessons.reduce((sum: number, lesson: any) => sum + (lesson.progress_percent || 0), 0) / accessibleLessons.length) : 0;
  const lastLesson = [...accessibleLessons].sort((a: any, b: any) => (b.progress_percent || 0) - (a.progress_percent || 0))[0] || accessibleLessons[0] || null;
  const availableExams = exams.filter((exam: any) => exam.can_take);
  const latestLessons = accessibleLessons.slice(0, 3);

  const handleRequestSubscription = async () => {
    setIsRequesting(true);
    const res = await apiFetch('/api/requests/subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (res && res.ok) {
      alert('تم إرسال طلب الاشتراك بنجاح');
    }
    setIsRequesting(false);
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <SurfaceCard className="p-6 md:p-8 overflow-hidden bg-gradient-to-l from-slate-950 via-slate-900 to-primary text-white border-0 shadow-xl">
        <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
          <div>
            <p className="text-white/70 font-black mb-2">لوحة الطالب</p>
            <h2 className="text-2xl md:text-4xl font-black leading-tight">{welcomeTitle}</h2>
            <p className="text-white/80 leading-7 mt-3 max-w-2xl">{welcomeMessage}</p>
            <div className="mt-5">
              <p className="mb-3 text-xs font-black uppercase tracking-[0.18em] text-white/55">روابط المنصة</p>
              <PlatformSocialLinks settings={settings} />
            </div>
          </div>
          {user?.role === 'student' ? (
            <PrimaryButton disabled={isRequesting} onClick={handleRequestSubscription} variant="ghost" className="bg-white text-slate-900 hover:bg-slate-100">
              <span className="inline-flex items-center gap-2"><Key size={18} /> طلب اشتراك في المنصة</span>
            </PrimaryButton>
          ) : null}
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4 mt-6">
          <StatCard label="التقدم العام" value={`${progressAverage}%`} hint="متوسط إنجازك الحالي" tone="primary" />
          <StatCard label="الدروس المكتملة" value={completedLessons} hint={`من أصل ${accessibleLessons.length} درس متاح`} tone="secondary" />
          <StatCard label="الكورسات النشطة" value={activeCourses.length} hint="كورسات فيها محتوى متاح لك" tone="violet" />
          <StatCard label="الاختبارات المتاحة" value={availableExams.length} hint="جاهزة للدخول الآن" tone="slate" />
        </div>
      </SurfaceCard>


      <div className="grid grid-cols-1 xl:grid-cols-[1.1fr,0.9fr] gap-4 md:gap-6">
        <SurfaceCard className="p-6 md:p-7">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <div className="text-sm text-primary font-black mb-1">الخطوة التالية</div>
              <h3 className="text-2xl font-black text-slate-900">آخر درس وصلت له</h3>
            </div>
            <InfoBadge tone="success" icon={Play}>{lastLesson ? 'جاهز للاستكمال' : 'ابدأ رحلتك'}</InfoBadge>
          </div>

          {lastLesson ? (
            <div className="space-y-5">
              <div>
                <h4 className="text-xl font-black text-slate-900 leading-relaxed">{lastLesson.title}</h4>
                <p className="text-slate-500 text-sm mt-2 leading-7">{lastLesson.description || 'ابدأ الآن من هذا الدرس وسيتم تحديث تقدمك تلقائياً داخل المنصة.'}</p>
              </div>
              <LessonStatusBadges lesson={lastLesson} />
              <ProgressBar value={lastLesson.progress_percent || 0} label="نسبة إنجازك" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm font-bold text-slate-500">
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">الكورس: {lastLesson.course_name || 'بدون كورس'}</div>
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">المرفقات: {Array.isArray(lastLesson.attachments) ? lastLesson.attachments.length : 0}</div>
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">الاختبار: {lastLesson.exam_id ? 'متاح' : 'غير متاح'}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PrimaryButton onClick={() => onWatch(lastLesson)}>{(lastLesson.progress_percent || 0) > 0 ? 'استكمال التعلم' : 'ابدأ التعلم'}</PrimaryButton>
                <PrimaryButton onClick={() => onNavigate('lessons')} variant="ghost">استعرض كل المسار</PrimaryButton>
              </div>
            </div>
          ) : (
            <EmptyState icon={Video} title="لا يوجد درس بدأته بعد" description="بمجرد فتح أول درس سيظهر هنا آخر محتوى وصلت له مع نسبة التقدم." action={<PrimaryButton onClick={() => onNavigate('lessons')}>اذهب إلى الدروس</PrimaryButton>} />
          )}
        </SurfaceCard>

        <div className="grid grid-cols-1 gap-4 md:gap-6">
          <SurfaceCard className="p-6 md:p-7">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-sm text-primary font-black mb-1">ملخص سريع</div>
                <h3 className="text-xl font-black text-slate-900">رحلتك داخل المنصة</h3>
              </div>
              <InfoBadge tone="primary" icon={BookOpen}>{user?.grade ? getGradeLabel(user.grade) : 'صفك الدراسي'}</InfoBadge>
            </div>
            <div className="space-y-3 text-sm font-bold text-slate-600">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 flex items-center justify-between"><span>آخر نشاط</span><span className="text-slate-900">{lastLesson?.title || 'لم يبدأ بعد'}</span></div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 flex items-center justify-between"><span>الدروس التي بدأت</span><span className="text-slate-900">{startedLessons.length}</span></div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 flex items-center justify-between"><span>الدروس المكتملة</span><span className="text-slate-900">{completedLessons}</span></div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 flex items-center justify-between"><span>الاختبارات المتاحة</span><span className="text-slate-900">{availableExams.length}</span></div>
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button type="button" onClick={() => onNavigate('lessons')} className="text-right bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm hover:-translate-y-1 transition-all">
              <Video size={28} className="text-primary mb-4" />
              <h3 className="text-lg font-black text-slate-900 mb-1">الكورسات والدروس</h3>
              <p className="text-slate-500 text-sm leading-7">انتقل من الكورس إلى الدرس ثم إلى تفاصيله واختباره.</p>
            </button>
            <button type="button" onClick={() => onNavigate('exams')} className="text-right bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm hover:-translate-y-1 transition-all">
              <FileText size={28} className="text-secondary mb-4" />
              <h3 className="text-lg font-black text-slate-900 mb-1">الاختبارات</h3>
              <p className="text-slate-500 text-sm leading-7">ادخل مباشرة للاختبارات المتاحة واستكمل تقييمك.</p>
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl md:text-2xl font-black text-slate-900">نشاطك الحالي</h3>
            <p className="text-slate-500 font-bold text-sm mt-1">محتوى جاهز للمتابعة حسب تقدمك الحالي.</p>
          </div>
        </div>
        {latestLessons.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-3.5">
            {latestLessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                onWatch={onWatch}
                onTakeExam={onTakeExam}
                onViewDetails={(lessonId: number) => {
                  window.dispatchEvent(new CustomEvent('openLessonDetails', { detail: { lessonId } }));
                  onNavigate('lessons');
                }}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={BookOpen} title="لا توجد دروس متاحة حالياً" description="عند إضافة دروس جديدة أو تفعيل وصولك ستظهر هنا تلقائياً." />
        )}
      </div>
    </div>
  );
};



const BroadcastCenter = () => {
  const { apiFetch, user } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [grade, setGrade] = useState('');
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setLastResult(null);
    const res = await apiFetch('/api/admin/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, message, grade })
    });
    const data = res ? await res.json() : null;
    if (res?.ok) {
      setLastResult({ success: true, recipients: data.recipients });
      setTitle('');
      setMessage('');
      setGrade('');
    } else {
      setLastResult({ success: false, error: data?.error || 'فشل إرسال الإشعار' });
    }
    setSending(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold">مركز الإشعارات</h2>
        <p className="text-slate-500 font-bold mt-2">أرسل تنبيهًا مباشرًا للطلاب عند رفع المحتوى أو للمراجعات المهمة.</p>
      </div>
      <form onSubmit={handleSend} className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 space-y-5">
        <div>
          <label className="block text-sm font-bold text-slate-500 mb-2">العنوان</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="مثال: تم رفع مراجعة الليلة" />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-500 mb-2">الصف المستهدف</label>
          <CustomDropdown
            value={grade}
            onChange={setGrade}
            options={gradeOptions}
            placeholder="اختر الصف المستهدف"
          />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-500 mb-2">الرسالة</label>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} className="w-full min-h-[140px] bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="اكتب الرسالة التي ستصل للطلاب هنا..." />
        </div>
        {lastResult && (
          <div className={`p-4 rounded-2xl text-sm font-bold ${lastResult.success ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-500 border border-red-100'}`}>
            {lastResult.success ? `تم إرسال الإشعار بنجاح إلى ${lastResult.recipients} طالب${grade ? ' في الصف المحدد' : ''}.` : lastResult.error}
          </div>
        )}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <p className="text-xs text-slate-400 font-bold">المرسل الحالي: {user?.name}</p>
          <button disabled={sending} className="bg-primary text-white px-8 py-3 rounded-2xl font-black shadow-lg shadow-primary/20 hover:bg-blue-700 transition-all disabled:opacity-50">
            {sending ? 'جارٍ الإرسال...' : 'إرسال الإشعار'}
          </button>
        </div>
      </form>
    </div>
  );
};

const EssayReviews = () => {
  const { apiFetch } = useAuth();
  const [pending, setPending] = useState<any[]>([]);
  const [scores, setScores] = useState<Record<string, Record<string, number>>>({});
  const [loading, setLoading] = useState(true);
  const [savingResultId, setSavingResultId] = useState<number | null>(null);
  const [gradeFilter, setGradeFilter] = useState('');

  const fetchPending = async () => {
    setLoading(true);
    const res = await apiFetch('/api/admin/reviews/pending');
    if (res) {
      const data = await res.json();
      if (Array.isArray(data)) {
        setPending(data);
        const initialScores: Record<string, Record<string, number>> = {};
        data.forEach((result: any) => {
          initialScores[result.result_id] = {};
          (result.essays || []).forEach((essay: any) => {
            initialScores[result.result_id][essay.id] = Number(essay.reviewed_score || 0);
          });
        });
        setScores(initialScores);
      }
    }
    setLoading(false);
  };

  useEffect(() => { fetchPending(); }, []);

  const handleScoreChange = (resultId: number, essayId: number, rawValue: string, maxPoints: number) => {
    const parsed = Number(rawValue);
    const safeValue = Number.isFinite(parsed) ? Math.min(maxPoints, Math.max(0, parsed)) : 0;
    setScores(prev => ({
      ...prev,
      [resultId]: {
        ...(prev[resultId] || {}),
        [essayId]: safeValue
      }
    }));
  };

  const finalizeReview = async (resultId: number) => {
    setSavingResultId(resultId);
    const res = await apiFetch(`/api/admin/reviews/${resultId}/finalize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewScores: scores[resultId] || {} })
    });
    const data = res ? await res.json() : null;
    if (res?.ok) {
      alert('تم اعتماد التصحيح النهائي وإخطار الطالب.');
      await fetchPending();
    } else {
      alert(data?.error || 'تعذر حفظ المراجعة');
    }
    setSavingResultId(null);
  };

  if (loading) {
    return (
      <div className="rounded-[2rem] border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Clock size={24} />
        </div>
        <h3 className="text-xl font-black text-slate-900">جاري تحميل الأعمال المقالية</h3>
        <p className="mt-2 font-bold text-slate-500">نجهز لك الإجابات والدرجات الحالية لبدء المراجعة بسرعة.</p>
      </div>
    );
  }

  const filteredPending = pending.filter((item:any) => !gradeFilter || String(item.student_grade || '') === gradeFilter);
  const totalEssays = filteredPending.reduce((sum: number, item: any) => sum + (item.essays?.length || 0), 0);
  const uniqueGrades = new Set(filteredPending.map((item: any) => String(item.student_grade || '')).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-gradient-to-l from-slate-900 via-slate-800 to-primary p-6 md:p-8 text-white shadow-xl shadow-slate-300/30">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-black text-sky-100 backdrop-blur-sm">
              <CheckCircle size={14} />
              لوحة مراجعة منظمة وسريعة
            </div>
            <h2 className="text-3xl md:text-4xl font-black leading-tight">مراجعة الأسئلة المقالية</h2>
            <p className="mt-3 max-w-2xl text-sm md:text-base font-bold leading-8 text-slate-200">
              راجع إجابات الطلاب يدويًا داخل بطاقات واضحة، عدّل الدرجة بسهولة، ثم اعتمد النتيجة النهائية من نفس الشاشة بدون زحمة أو ألوان مشتتة.
            </p>
          </div>

          <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[1.5rem] border border-slate-700 bg-slate-950/90 p-4 backdrop-blur-sm shadow-sm shadow-slate-950/20">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-800 text-sky-100">
                <Clock size={18} />
              </div>
              <div className="text-2xl font-black text-white">{filteredPending.length}</div>
              <div className="text-xs font-bold text-slate-400 mt-1">طلبات بانتظار الاعتماد</div>
            </div>
            <div className="rounded-[1.5rem] border border-slate-700 bg-slate-950/90 p-4 backdrop-blur-sm shadow-sm shadow-slate-950/20">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-800 text-sky-100">
                <FileText size={18} />
              </div>
              <div className="text-2xl font-black text-white">{totalEssays}</div>
              <div className="text-xs font-bold text-slate-400 mt-1">إجابات مقالية ظاهرة</div>
            </div>
            <div className="rounded-[1.5rem] border border-slate-700 bg-slate-950/90 p-4 backdrop-blur-sm shadow-sm shadow-slate-950/20">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-800 text-sky-100">
                <Users size={18} />
              </div>
              <div className="text-2xl font-black text-white">{uniqueGrades || 0}</div>
              <div className="text-xs font-bold text-slate-400 mt-1">صفوف ضمن النتائج</div>
            </div>
          </div>
        </div>
      </div>

      <div className="sticky top-4 z-10 rounded-[1.75rem] border border-primary/15 bg-slate-950/85 p-4 shadow-[0_30px_80px_rgba(37,99,235,0.14)] backdrop-blur-2xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-black text-white">تصفية وجدولة المراجعة</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">اختر الصف لإظهار الحالات المطلوبة فقط، ثم ابدأ بالمراجعة من الأعلى للأسفل.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-[220px] w-full max-w-[280px]">
              <CustomDropdown value={gradeFilter} onChange={setGradeFilter} options={gradeOptions} placeholder="فلترة حسب الصف" />
            </div>
            <div className="inline-flex items-center justify-center gap-2 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-black text-sky-100 shadow-sm shadow-primary/10">
              <Sparkles size={16} />
              {filteredPending.length} {filteredPending.length === 1 ? 'نتيجة' : 'نتائج'} جاهزة للمراجعة
            </div>
          </div>
        </div>
      </div>

      {filteredPending.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-slate-700 bg-slate-950/95 px-6 py-16 text-center shadow-sm shadow-slate-950/20">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-emerald-500/10 text-emerald-300">
            <CheckCircle size={28} />
          </div>
          <h3 className="text-2xl font-black text-white">لا توجد أعمال مقالية معلقة الآن</h3>
          <p className="mt-3 text-sm md:text-base font-bold leading-8 text-slate-400">ممتاز، كل الإجابات المقالية تمت مراجعتها بالفعل أو لا توجد حالات مطابقة للفلتر الحالي.</p>
        </div>
      ) : filteredPending.map((item) => {
        const essays = item.essays || [];
        const scoredPoints = essays.reduce((sum: number, essay: any) => sum + Number(scores[item.result_id]?.[essay.id] ?? 0), 0);
        const maxPoints = essays.reduce((sum: number, essay: any) => sum + Number(essay.points || 0), 0);
        const reviewProgress = maxPoints ? Math.round((scoredPoints / maxPoints) * 100) : 0;
        const isSaving = savingResultId === Number(item.result_id);

        return (
          <div key={item.result_id} className="overflow-hidden rounded-[2rem] border border-slate-700 bg-slate-950 shadow-lg shadow-slate-950/20">
            <div className="border-b border-slate-800 bg-slate-900/95 px-6 py-5 md:px-8">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-sky-100">
                      <FileText size={14} />
                      {item.exam_title}
                    </span>
                    {item.student_grade ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-slate-800/80 px-3 py-1 text-xs font-black text-slate-100">
                        <Users size={14} />
                        {getGradeLabel(item.student_grade)}
                      </span>
                    ) : null}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-white">{item.student_name}</h3>
                    <p className="mt-1 text-sm font-bold text-slate-300">مراجعة يدوية لأسئلة مقالية داخل نتيجة واحدة مع حفظ مباشر للدرجات.</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[420px]">
                  <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                    <div className="text-xs font-black text-slate-400">تاريخ التسليم</div>
                    <div className="mt-2 text-sm font-black text-slate-100 leading-7">{new Date(item.completed_at).toLocaleString('ar-EG')}</div>
                  </div>
                  <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                    <div className="text-xs font-black text-slate-400">الأسئلة المقالية</div>
                    <div className="mt-2 text-2xl font-black text-white">{essays.length}</div>
                  </div>
                  <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                    <div className="text-xs font-black text-slate-400">التقدم الحالي</div>
                    <div className="mt-2 text-2xl font-black text-sky-300">{reviewProgress}%</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-5 md:px-8">
              <div className="mb-5 grid gap-3 md:grid-cols-3">
                <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                  <div className="text-xs font-black text-slate-400">إجمالي الدرجات المرصودة</div>
                  <div className="mt-2 text-2xl font-black text-white">{scoredPoints} / {maxPoints}</div>
                </div>
                <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                  <div className="text-xs font-black text-slate-400">حالة البطاقة</div>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-sky-100 ring-1 ring-primary/20">
                    <Clock size={14} />
                    بانتظار الاعتماد النهائي
                  </div>
                </div>
                <div className="rounded-[1.25rem] border border-slate-700 bg-slate-950/90 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-black text-slate-400">
                    <span>نسبة استكمال التصحيح</span>
                    <span>{reviewProgress}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-sky-400 transition-all" style={{ width: `${reviewProgress}%` }} />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {essays.map((essay: any, index: number) => {
                  const currentScore = Number(scores[item.result_id]?.[essay.id] ?? 0);
                  const essayProgress = essay.points ? Math.min(100, Math.round((currentScore / essay.points) * 100)) : 0;

                  return (
                    <div key={essay.id} className="rounded-[1.75rem] border border-slate-700 bg-slate-950/90 p-5 md:p-6 shadow-sm shadow-slate-950/20">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div className="min-w-0 flex-1 space-y-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs font-black text-white">
                              سؤال مقالي {index + 1}
                            </span>
                            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-sky-100">
                              الدرجة العظمى {essay.points}
                            </span>
                          </div>

                          <div className="rounded-[1.25rem] border border-slate-700 bg-slate-900/95 p-4">
                            <div className="mb-2 text-xs font-black text-slate-400">نص السؤال</div>
                            <p className="text-sm md:text-base font-black leading-8 text-slate-100">{essay.question_content}</p>
                          </div>

                          <div className="rounded-[1.25rem] border border-slate-700 bg-slate-900 p-4 text-white">
                            <div className="mb-2 text-xs font-black text-slate-300">إجابة الطالب</div>
                            <p className="text-sm md:text-base font-bold leading-8 text-slate-100 whitespace-pre-wrap break-words">{essay.essay_answer || 'لم يكتب الطالب إجابة.'}</p>
                          </div>
                        </div>

                        <div className="w-full xl:w-[320px] rounded-[1.5rem] border border-slate-700 bg-slate-950/95 p-4 md:p-5 space-y-4">
                          <div>
                            <label className="mb-2 block text-sm font-black text-slate-300">الدرجة المستحقة</label>
                            <div className="flex items-center gap-3">
                              <input
                                type="number"
                                min={0}
                                max={essay.points}
                                value={currentScore}
                                onChange={(e) => handleScoreChange(Number(item.result_id), Number(essay.id), e.target.value, Number(essay.points || 0))}
                                className="w-28 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-center font-black text-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                              />
                              <span className="text-sm font-bold text-slate-400">من {essay.points}</span>
                            </div>
                          </div>

                          <div>
                            <div className="mb-2 flex items-center justify-between text-xs font-black text-slate-400">
                              <span>نسبة الدرجة</span>
                              <span>{essayProgress}%</span>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                              <div className="h-full rounded-full bg-gradient-to-r from-primary to-sky-400 transition-all" style={{ width: `${essayProgress}%` }} />
                            </div>
                          </div>

                          <div className="rounded-[1.25rem] border border-primary/20 bg-primary/10 p-4 text-sm font-bold leading-7 text-sky-100">
                            أدخل الدرجة المناسبة لهذا السؤال فقط، وسيتم جمعها تلقائيًا مع بقية الأسئلة عند اعتماد النتيجة النهائية.
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-bold text-slate-300">بعد الاعتماد سيتم تحديث النتيجة النهائية وإخطار الطالب مباشرة.</p>
                <button
                  onClick={() => finalizeReview(item.result_id)}
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-secondary px-8 py-3 font-black text-white shadow-lg shadow-emerald-500/20 transition-all hover:-translate-y-0.5 hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <CheckCircle size={18} />
                  {isSaving ? 'جارٍ اعتماد النتيجة...' : 'اعتماد النتيجة النهائية'}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const ManageSupervisors = () => {
  const { apiFetch, user } = useAuth();
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role_ids: [] as number[] });
  const [roleForm, setRoleForm] = useState({ name: '', code: '', description: '', permissions: [] as string[] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [roleError, setRoleError] = useState('');

  const fetchData = useCallback(async () => {
    const [supervisorsRes, rolesRes, catalogRes] = await Promise.all([
      apiFetch('/api/admin/supervisors'),
      apiFetch('/api/admin/roles'),
      apiFetch('/api/admin/permissions/catalog')
    ]);
    const [supervisorsData, rolesData, catalogData] = await Promise.all([
      supervisorsRes?.json(),
      rolesRes?.json(),
      catalogRes?.json(),
    ]);
    if (Array.isArray(supervisorsData)) setSupervisors(supervisorsData);
    if (Array.isArray(rolesData)) setRoles(rolesData);
    if (Array.isArray(catalogData)) setCatalog(catalogData);
  }, [apiFetch]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const groupedCatalog = useMemo(() => catalog.reduce((acc: any, item: any) => {
    const category = item.category || 'general';
    acc[category] = acc[category] || [];
    acc[category].push(item);
    return acc;
  }, {}), [catalog]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await apiFetch('/api/admin/supervisors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
    const data = res ? await res.json() : null;
    if (res?.ok) {
      setForm({ name: '', email: '', phone: '', password: '', role_ids: [] });
      fetchData();
    } else {
      setError(data?.error || 'تعذر إضافة المشرف');
    }
    setLoading(false);
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleError('');
    const res = await apiFetch('/api/admin/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(roleForm)
    });
    const data = res ? await res.json() : null;
    if (res?.ok) {
      setRoleForm({ name: '', code: '', description: '', permissions: [] });
      fetchData();
    } else {
      setRoleError(data?.error || 'تعذر إنشاء الدور');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المشرف؟')) return;
    const res = await apiFetch(`/api/admin/supervisors/${id}`, { method: 'DELETE' });
    if (res?.ok) fetchData();
  };

  const handleAssignRoles = async (supervisorId: number, roleIds: number[]) => {
    const res = await apiFetch(`/api/admin/supervisors/${supervisorId}/roles`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role_ids: roleIds })
    });
    if (res?.ok) fetchData();
  };

  if (user?.role !== 'admin') return <UnauthorizedPanel title="إدارة المشرفين متاحة للأدمن فقط" />;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-black text-white">إدارة المشرفين والصلاحيات</h2>
        <p className="mt-2 text-slate-300 font-bold">إنشاء Roles قابلة للتوسع، وربط كل مشرف بأكثر من Role مع تفعيل حماية حقيقية من الواجهة والـ backend.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="xl:col-span-1 rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl space-y-4">
          <h3 className="text-xl font-black text-white">إضافة مشرف جديد</h3>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="اسم المشرف" />
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="البريد الإلكتروني" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="رقم الهاتف" />
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="كلمة المرور" />
          <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
            <p className="mb-3 text-sm font-black text-slate-200">اختر Roles للمشرف</p>
            <div className="space-y-2 max-h-56 overflow-y-auto modern-scrollbar">
              {roles.map((role) => {
                const checked = form.role_ids.includes(role.id);
                return (
                  <label key={role.id} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm font-bold text-slate-200">
                    <input type="checkbox" checked={checked} onChange={() => setForm((prev) => ({ ...prev, role_ids: checked ? prev.role_ids.filter((id) => id !== role.id) : [...prev.role_ids, role.id] }))} className="mt-1 accent-[var(--color-primary)]" />
                    <span>
                      <span className="block text-white">{role.name}</span>
                      <span className="text-xs text-slate-400">{role.description || role.code}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
          {error && <div className="rounded-2xl border border-red-400/20 bg-red-500/10 p-3 text-sm font-bold text-red-100">{error}</div>}
          <button disabled={loading} className="w-full rounded-2xl bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 py-3 font-black text-white shadow-lg shadow-blue-500/20 disabled:opacity-50">
            {loading ? 'جارٍ الإضافة...' : 'إضافة المشرف'}
          </button>
        </form>

        <div className="xl:col-span-2 space-y-6">
          <form onSubmit={handleCreateRole} className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="text-xl font-black text-white">إنشاء Role جديد</h3>
                <p className="text-sm font-bold text-slate-300">يمكنك إنشاء أكثر من نوع مشرف بصلاحيات دقيقة جدًا.</p>
              </div>
              <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-black text-sky-100">{roles.length} Role</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="اسم الدور" />
              <input value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="code مثل content_manager" />
              <textarea value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} className="md:col-span-2 min-h-[110px] rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="وصف الدور" />
            </div>
            <div className="mt-5 space-y-4">
              {Object.entries(groupedCatalog).map(([category, items]: any) => (
                <div key={category} className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-4">
                  <h4 className="mb-3 text-sm font-black text-sky-100">{category}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((item: any) => {
                      const checked = roleForm.permissions.includes(item.key);
                      return (
                        <label key={item.key} className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm font-bold text-slate-200">
                          <input type="checkbox" checked={checked} onChange={() => setRoleForm((prev) => ({ ...prev, permissions: checked ? prev.permissions.filter((key) => key !== item.key) : [...prev.permissions, item.key] }))} className="mt-1 accent-[var(--color-primary)]" />
                          <span>
                            <span className="block text-white">{item.label}</span>
                            <span className="text-xs text-slate-400">{item.description || item.key}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {roleError && <div className="mt-4 rounded-2xl border border-red-400/20 bg-red-500/10 p-3 text-sm font-bold text-red-100">{roleError}</div>}
            <button className="mt-5 rounded-2xl bg-white px-6 py-3 font-black text-slate-900">إنشاء Role</button>
          </form>

          <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-black text-white">فريق الإشراف الحالي</h3>
              <span className="rounded-full bg-primary/15 px-4 py-2 text-sm font-black text-sky-100">{supervisors.length} مشرف</span>
            </div>
            <div className="space-y-4">
              {supervisors.length === 0 ? (
                <div className="rounded-3xl border border-white/10 bg-slate-950/50 py-10 text-center text-slate-300 font-bold">لم يتم إضافة أي مشرفين بعد.</div>
              ) : supervisors.map((supervisor) => {
                const selectedRoleIds = Array.isArray(supervisor.roles) ? supervisor.roles.map((role: any) => Number(role.id)) : [];
                return (
                  <div key={supervisor.id} className="rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-black text-white">{supervisor.name}</p>
                        <p className="text-sm text-slate-300 font-bold">{supervisor.email || supervisor.phone}</p>
                        <p className="mt-1 text-xs text-slate-400 font-bold">آخر دخول: {supervisor.last_login ? new Date(supervisor.last_login).toLocaleString('ar-EG') : 'لم يسجل الدخول بعد'}</p>
                      </div>
                      <button onClick={() => handleDelete(supervisor.id)} className="rounded-2xl bg-red-500/10 px-4 py-2 font-black text-red-100 border border-red-400/20">حذف</button>
                    </div>
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                      {roles.map((role) => {
                        const checked = selectedRoleIds.includes(role.id);
                        return (
                          <label key={role.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm font-bold text-slate-200">
                            <input type="checkbox" checked={checked} onChange={() => {
                              const next = checked ? selectedRoleIds.filter((id: number) => id !== role.id) : [...selectedRoleIds, role.id];
                              handleAssignRoles(supervisor.id, next);
                            }} className="mt-1 accent-[var(--color-primary)]" />
                            <span>
                              <span className="block text-white">{role.name}</span>
                              <span className="text-xs text-slate-400">{role.description || role.code}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminSupervisorReports = () => {
  const { apiFetch, user } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [schedule, setSchedule] = useState<any>({ frequency: 'daily', delivery_channel: 'internal', hour_of_day: 9, day_of_week: 1, is_enabled: 1, include_inactive_only: 0 });
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [filters, setFilters] = useState({ actor_user_id: '', action: '', section: '', date_from: '', date_to: '' });

  const fetchReports = useCallback(async () => {
    const query = new URLSearchParams(
      Object.entries(filters)
        .filter(([, value]) => String(value || '').trim())
        .map(([key, value]) => [key, String(value).trim()])
    );
    const [logsRes, scheduleRes, supervisorsRes] = await Promise.all([
      apiFetch(`/api/admin/activity-logs${query.toString() ? `?${query.toString()}` : ''}`),
      apiFetch('/api/admin/activity-report-schedule'),
      apiFetch('/api/admin/supervisors')
    ]);
    const [logsData, scheduleData, supervisorsData] = await Promise.all([logsRes?.json(), scheduleRes?.json(), supervisorsRes?.json()]);
    if (logsData) {
      setLogs(Array.isArray(logsData.logs) ? logsData.logs : []);
      setSummary(logsData);
    }
    if (scheduleData) setSchedule(scheduleData);
    if (Array.isArray(supervisorsData)) setSupervisors(supervisorsData);
  }, [apiFetch, filters]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const saveSchedule = async () => {
    const res = await apiFetch('/api/admin/activity-report-schedule', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(schedule)
    });
    if (res?.ok) fetchReports();
  };

  const runNow = async () => {
    const res = await apiFetch('/api/admin/activity-reports/run-now', { method: 'POST' });
    if (res?.ok) fetchReports();
  };

  if (user?.role !== 'admin') return <UnauthorizedPanel title="تقارير المشرفين متاحة للأدمن فقط" />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-white">تقارير المشرفين</h2>
          <p className="mt-2 text-slate-300 font-bold">سجل تدقيق كامل لكل العمليات المهمة مع متابعة دورية تصل إلى الأدمن داخل النظام.</p>
        </div>
        <button onClick={runNow} className="rounded-2xl bg-white px-5 py-3 font-black text-slate-900 shadow-lg">تشغيل تقرير فوري</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5"><div className="text-sm font-bold text-slate-300">إجمالي العمليات</div><div className="mt-2 text-3xl font-black text-white">{summary?.totals?.total_logs || 0}</div></div>
        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5"><div className="text-sm font-bold text-slate-300">المشرفون النشطون</div><div className="mt-2 text-3xl font-black text-white">{summary?.totals?.active_staff || 0}</div></div>
        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5"><div className="text-sm font-bold text-slate-300">الأقل نشاطًا</div><div className="mt-2 text-sm font-black text-amber-100">{(summary?.inactive_supervisors || []).slice(0, 3).map((item: any) => item.name).join('، ') || 'لا يوجد'}</div></div>
        <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5"><div className="text-sm font-bold text-slate-300">أكثر عملية تكرارًا</div><div className="mt-2 text-sm font-black text-cyan-100">{summary?.by_action?.[0]?.action || 'لا يوجد'}</div></div>
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl">
        <h3 className="mb-4 text-xl font-black text-white">فلاتر التقرير</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <select value={filters.actor_user_id} onChange={(e) => setFilters({ ...filters, actor_user_id: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white">
            <option value="">كل المشرفين</option>
            {supervisors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <input value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="نوع العملية" />
          <input value={filters.section} onChange={(e) => setFilters({ ...filters, section: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="القسم / الصفحة" />
          <input type="datetime-local" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" />
          <input type="datetime-local" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl">
          <h3 className="mb-4 text-xl font-black text-white">سجل نشاط المشرفين</h3>
          <div className="space-y-3">
            {logs.length === 0 ? <div className="rounded-3xl border border-white/10 bg-slate-950/50 py-10 text-center text-slate-300 font-bold">لا توجد نتائج مطابقة.</div> : logs.map((log) => (
              <div key={log.id} className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-black text-white">{log.actor_name} <span className="text-sky-200">• {log.action}</span></div>
                    <div className="mt-1 text-sm font-bold text-slate-300">{log.entity_title || log.entity_type} — {log.section || 'عام'}</div>
                  </div>
                  <div className="text-xs font-black text-slate-400">{new Date(log.created_at).toLocaleString('ar-EG')}</div>
                </div>
                {log.metadata && <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-2xl bg-black/20 p-3 text-xs font-bold text-slate-300">{log.metadata}</pre>}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-2xl space-y-5">
          <div>
            <h3 className="text-xl font-black text-white">المتابعة الدورية</h3>
            <p className="mt-2 text-sm font-bold text-slate-300">سيصل التقرير داخل الإشعارات الداخلية للأدمن حسب الجدولة المحددة.</p>
          </div>
          <select value={schedule.frequency} onChange={(e) => setSchedule({ ...schedule, frequency: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white">
            <option value="hourly">كل ساعة</option>
            <option value="daily">يومي</option>
            <option value="weekly">أسبوعي</option>
          </select>
          <input type="number" min={0} max={23} value={schedule.hour_of_day} onChange={(e) => setSchedule({ ...schedule, hour_of_day: Number(e.target.value) })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white" placeholder="الساعة" />
          <select value={schedule.day_of_week} onChange={(e) => setSchedule({ ...schedule, day_of_week: Number(e.target.value) })} className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-bold text-white">
            <option value={1}>الاثنين</option><option value={2}>الثلاثاء</option><option value={3}>الأربعاء</option><option value={4}>الخميس</option><option value={5}>الجمعة</option><option value={6}>السبت</option><option value={7}>الأحد</option>
          </select>
          <label className="flex items-center gap-3 text-sm font-bold text-slate-200"><input type="checkbox" checked={!!schedule.is_enabled} onChange={(e) => setSchedule({ ...schedule, is_enabled: e.target.checked ? 1 : 0 })} className="accent-[var(--color-primary)]" />تفعيل الجدولة</label>
          <label className="flex items-center gap-3 text-sm font-bold text-slate-200"><input type="checkbox" checked={!!schedule.include_inactive_only} onChange={(e) => setSchedule({ ...schedule, include_inactive_only: e.target.checked ? 1 : 0 })} className="accent-[var(--color-primary)]" />التركيز على غير النشطين فقط</label>
          <button onClick={saveSchedule} className="w-full rounded-2xl bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 py-3 font-black text-white">حفظ الجدولة</button>
        </div>
      </div>
    </div>
  );
};

const AdminStats = ({ onNavigate }: any) => {
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string>('');
  const { token, apiFetch } = useAuth();

  useEffect(() => {
    apiFetch('/api/admin/stats')
      .then(async res => {
        if (!res) return;
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'فشل تحميل الإحصائيات');
        return data;
      })
      .then(data => {
        if (data) setStats(data);
      })
      .catch(err => setError(err.message));
  }, []);

  if (error) return <div className="p-8 bg-rose-500/12 text-rose-100 rounded-3xl font-bold text-center border border-rose-400/20">{error}</div>;
  if (!stats) return <div className="p-20 text-center font-bold text-slate-300">جاري التحميل...</div>;

  const cards = [
    { id: 'manage-users', label: 'إجمالي الطلاب', value: stats.studentCount, icon: User, color: 'bg-blue-500' },
    { id: 'manage-supervisors', label: 'المشرفون', value: stats.supervisorCount, icon: Users, color: 'bg-slate-700' },
    { id: 'manage-lessons', label: 'الدروس المرفوعة', value: stats.lessonCount, icon: Video, color: 'bg-green-500' },
    { id: 'manage-exams', label: 'الامتحانات المتاحة', value: stats.examCount, icon: FileText, color: 'bg-purple-500' },
    { id: 'manage-codes', label: 'الاشتراكات النشطة', value: stats.subscriptionCount, icon: Key, color: 'bg-amber-500' },
    { id: 'review-exams', label: 'معلّق للمراجعة', value: stats.pendingReviewCount, icon: CheckCircle, color: 'bg-rose-500' },
  ];

  return (
    <div className="space-y-8">
      <h2 className="text-3xl font-bold text-white">إحصائيات المنصة</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {cards.map((card) => (
          <button
            key={card.id}
            onClick={() => onNavigate(card.id)}
            className="bg-slate-950/55 backdrop-blur-2xl p-6 rounded-3xl shadow-2xl border border-white/10 flex items-center gap-6 hover:shadow-blue-500/10 hover:border-sky-300/20 transition-all cursor-pointer group soft-animated-border"
          >
            <div className={`${card.color} p-4 rounded-2xl text-white group-hover:scale-110 transition-transform`}>
              <card.icon size={32} />
            </div>
            <div className="text-right flex-1">
              <p className="text-slate-300 font-bold">{card.label}</p>
              <p className="text-3xl font-black text-white"><AnimatedCounter value={Number(card.value || 0)} /></p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

// Custom Dropdown Component
interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface CustomDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

const normalizeDropdownToken = (value: unknown) => String(value ?? '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLowerCase();

const dedupeCollectionByKey = <T,>(items: T[], getKey: (item: T) => string) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeDropdownToken(getKey(item));
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const buildUniqueDropdownOptions = (options: any[]): DropdownOption[] => {
  if (!Array.isArray(options)) return [];

  const mapped = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null) {
      return {
        value: String(opt.value ?? ''),
        label: String(opt.label ?? opt.value ?? ''),
        disabled: Boolean(opt.disabled)
      };
    }
    return { value: '', label: '', disabled: false };
  }).filter((opt) => opt.value !== undefined && opt.value !== null && opt.label !== undefined && opt.label !== null);

  return dedupeCollectionByKey(mapped, (opt) => {
    const valueKey = normalizeDropdownToken(opt.value);
    const labelKey = normalizeDropdownToken(opt.label);
    return valueKey || `label:${labelKey}`;
  });
};

// Normalize options - ensure consistent option structure and prevent duplicated rows from source arrays / merges.
const normalizeDropdownOptions = (options: any[]): DropdownOption[] => buildUniqueDropdownOptions(options);

const CustomDropdown = ({ value, onChange, options, placeholder = 'اختر...', disabled = false, className = '' }: CustomDropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<any>({ top: 0, left: 0, width: 0 });

  // Normalize options to ensure consistent structure
  const normalizedOptions = normalizeDropdownOptions(options);
  const selectedOption = normalizedOptions.find(option => option.value === String(value || ''));

  const updateMenuPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedHeight = Math.min(280, Math.max(140, normalizedOptions.length * 44));
    const openUpwards = rect.bottom + estimatedHeight > viewportHeight - 16 && rect.top > estimatedHeight;
    const left = Math.min(Math.max(16, rect.left), viewportWidth - rect.width - 16);
    setMenuStyle({
      top: openUpwards ? rect.top - 8 : rect.bottom + 8,
      left,
      width: rect.width,
      transform: openUpwards ? 'translateY(-100%)' : 'translateY(0)'
    });
  }, [normalizedOptions.length]);

  // FIX: Check both the button ref AND menu ref for outside click
  // This prevents the menu from closing before selection fires
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      
      // Check if click is inside button, menu container, or menu items
      const isClickInsideButton = buttonRef.current?.contains(target);
      const isClickInsideMenu = menuRef.current?.contains(target);
      
      // Only close if clicking outside both button and menu
      if (!isClickInsideButton && !isClickInsideMenu) {
        setIsOpen(false);
      }
    };

    // Use a slight delay to avoid race condition with option click
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleOutsideClick);
    }, 0);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
    const handler = () => updateMenuPosition();
    window.addEventListener('resize', handler);
    window.addEventListener('scroll', handler, true);
    return () => {
      window.removeEventListener('resize', handler);
      window.removeEventListener('scroll', handler, true);
    };
  }, [isOpen, updateMenuPosition]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) updateMenuPosition();
    setIsOpen(prev => !prev);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleToggle();
    }
    if (event.key === 'Escape') setIsOpen(false);
  };

  const handleSelect = (option: DropdownOption) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
  };

  const menu = isOpen ? createPortal(
    <motion.div
      ref={menuRef}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.16 }}
      className="fixed z-[9999] rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl shadow-slate-950/60 overflow-hidden"
      style={menuStyle}
      role="listbox"
      aria-label="خيارات القائمة"
    >
      <div className="max-h-64 overflow-y-auto modern-scrollbar">
        {normalizedOptions.map(option => (
          <button
            key={option.value}
            type="button"
            onClick={() => handleSelect(option)}
            disabled={option.disabled}
            className={`w-full text-right px-4 py-3 font-bold transition-all duration-150 ${option.disabled ? 'text-slate-500 cursor-not-allowed' : 'text-white hover:bg-blue-500 hover:text-white'} ${option.value === String(value || '') ? 'bg-blue-600 text-white' : ''} focus:bg-blue-500 focus:text-white focus:outline-none`}
            role="option"
            aria-selected={option.value === String(value || '')}
            tabIndex={0}
          >
            {option.label}
          </button>
        ))}
        {normalizedOptions.length === 0 && (
          <div className="text-center py-6 text-slate-400 text-sm font-bold">
            لا توجد خيارات متاحة
          </div>
        )}
      </div>
    </motion.div>,
    document.body
  ) : null;

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={`w-full p-4 bg-slate-800 border border-slate-600 rounded-2xl text-white font-bold text-right flex items-center justify-between gap-3 transition-all duration-200 ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-700'} ${isOpen ? 'ring-2 ring-primary/50 border-primary' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={selectedOption ? 'text-white' : 'text-slate-400'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={20} className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {menu}
    </div>
  );
};


const useStudentActivityTracker = ({ user, token, activeTab, watchingLesson, takingExamId }: any) => {
  useEffect(() => {
    if (!user || user.role !== 'student' || !token) return;
    if (typeof window === 'undefined') return;
    let lastTick = Date.now();
    const clientSessionId = `sess_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const buildPayload = (seconds: number) => ({
      client_session_id: clientSessionId,
      active_route: watchingLesson ? `lesson:${watchingLesson.id}` : takingExamId ? `exam:${takingExamId}` : activeTab,
      activity_type: watchingLesson ? 'lesson' : takingExamId ? 'exam' : activeTab === 'messages' ? 'messages' : activeTab === 'dashboard' ? 'dashboard' : 'general',
      lesson_id: watchingLesson?.id || null,
      exam_id: takingExamId || null,
      active_seconds: Math.max(0, Math.min(120, Math.round(seconds))),
      metadata: { tab: activeTab }
    });

    const send = (seconds: number, endSession = false) => {
      const payload = buildPayload(seconds);
      fetch(endSession ? '/api/activity/end' : '/api/activity/heartbeat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => undefined);
    };

    const flush = (endSession = false) => {
      const now = Date.now();
      const elapsed = Math.round((now - lastTick) / 1000);
      lastTick = now;
      if (elapsed > 0) send(elapsed, endSession);
      else if (endSession) send(0, true);
    };

    const interval = window.setInterval(() => flush(false), 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
      else lastTick = Date.now();
    };
    const handleBeforeUnload = () => flush(true);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flush(true);
    };
  }, [user?.id, user?.role, token, activeTab, watchingLesson?.id, takingExamId]);
};

const ParentReportPreviewModal = ({ report, studentName, onClose }: any) => {
  if (!report) return null;
  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-[2rem] border border-white/10 bg-slate-950/80 p-4 text-white shadow-2xl">
          <div>
            <div className="text-xs font-black text-sky-200/80">معاينة تقرير ولي الأمر</div>
            <h3 className="text-2xl font-black">{studentName || report?.student?.name}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => navigator.clipboard?.writeText(report.text || '')} className="rounded-2xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-black hover:bg-white/15">نسخ النص</button>
            {report?.whatsapp_url ? <a href={report.whatsapp_url} target="_blank" rel="noreferrer" className="rounded-2xl bg-emerald-500 px-4 py-2 text-sm font-black text-white hover:brightness-110">واتساب</a> : null}
            <button onClick={() => window.print()} className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-black text-white hover:brightness-110">طباعة / PDF</button>
            <button onClick={onClose} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-black text-white hover:bg-white/10">إغلاق</button>
          </div>
        </div>
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-2xl print:shadow-none" dir="rtl">
          <div className="mb-6 rounded-[2rem] bg-gradient-to-l from-slate-950 via-blue-900 to-sky-600 p-6 text-white">
            <div className="text-sm font-black text-sky-100/90">تقرير متابعة الطالب</div>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black">{report.summary?.student_name}</h2>
                <p className="mt-2 text-sm font-bold text-sky-100">{getGradeLabel(report.summary?.grade || '')}</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold backdrop-blur-sm">آخر نشاط: {report.summary?.last_activity_at ? new Date(report.summary.last_activity_at).toLocaleString('ar-EG') : 'لا يوجد'}</div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[
              ['الدروس التي شاهدها', report.summary?.lessons_watched],
              ['الامتحانات التي دخلها', report.summary?.exams_entered],
              ['متوسط الأداء', `${report.summary?.average_percentage ?? 0}%`],
              ['نسبة الإنجاز', `${report.summary?.completion_percentage ?? 0}%`],
              ['إجمالي وقت الاستخدام', report.summary?.total_activity_seconds ? `${Math.round(report.summary.total_activity_seconds / 60)} دقيقة` : '0 دقيقة'],
              ['مرات تسجيل الدخول', report.summary?.login_count ?? 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-black text-slate-500">{label}</div>
                <div className="mt-3 text-2xl font-black text-slate-900">{value}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_.9fr]">
            <div className="rounded-[1.75rem] border border-slate-200 p-5">
              <h4 className="text-lg font-black text-slate-900">ملخص الوقت والتفاعل</h4>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-xs font-black text-slate-500">اليومي</div><div className="mt-2 text-lg font-black text-slate-900">{Math.round((report.summary?.daily_activity_seconds || 0) / 60)} دقيقة</div></div>
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-xs font-black text-slate-500">الأسبوعي</div><div className="mt-2 text-lg font-black text-slate-900">{Math.round((report.summary?.weekly_activity_seconds || 0) / 60)} دقيقة</div></div>
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-xs font-black text-slate-500">الشهري</div><div className="mt-2 text-lg font-black text-slate-900">{Math.round((report.summary?.monthly_activity_seconds || 0) / 60)} دقيقة</div></div>
              </div>

              <div className="mt-5 rounded-[1.5rem] bg-sky-50 p-4">
                <div className="text-sm font-black text-sky-900">الملاحظات ونقاط القوة</div>
                <ul className="mt-3 space-y-2 text-sm font-bold text-slate-700">
                  {(report.strengths?.length ? report.strengths : ['لا توجد ملاحظات كافية بعد.']).map((item: string, index: number) => <li key={index}>• {item}</li>)}
                </ul>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-[1.75rem] border border-slate-200 p-5">
                <h4 className="text-lg font-black text-slate-900">آخر الدروس</h4>
                <div className="mt-3 space-y-3">
                  {(report.recent_lessons?.length ? report.recent_lessons : [{ title: 'لا توجد بيانات بعد', progress_percent: 0 }]).map((lesson: any, index: number) => (
                    <div key={`${lesson.title}-${index}`} className="rounded-2xl bg-slate-50 p-3">
                      <div className="font-black text-slate-900">{lesson.title}</div>
                      <div className="mt-1 text-xs font-bold text-slate-500">التقدم {lesson.progress_percent || 0}%</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-[1.75rem] border border-slate-200 p-5">
                <h4 className="text-lg font-black text-slate-900">آخر الامتحانات</h4>
                <div className="mt-3 space-y-3">
                  {(report.recent_exams?.length ? report.recent_exams : [{ exam_title: 'لا توجد بيانات بعد', attempt_number: '-', score: 0, total_possible: 0 }]).map((exam: any, index: number) => (
                    <div key={`${exam.exam_title}-${index}`} className="rounded-2xl bg-slate-50 p-3">
                      <div className="font-black text-slate-900">{exam.exam_title}</div>
                      <div className="mt-1 text-xs font-bold text-slate-500">محاولة {exam.attempt_number} · {exam.total_possible > 0 ? Math.round((Number(exam.score || 0) * 100) / Number(exam.total_possible || 1)) : 0}%</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-[1.75rem] border border-dashed border-slate-300 bg-slate-50 p-5">
            <div className="text-sm font-black text-slate-900">نص الرسالة الجاهز للإرسال</div>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-sm font-bold leading-7 text-slate-700">{report.text}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main App ---


export default function App() {
  const { user, login, loading, token, apiFetch } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => getTabFromPath(typeof window === 'undefined' ? '/' : window.location.pathname));
  const [authMode, setAuthMode] = useState<'none' | 'login' | 'register' | 'forgot-password'>(() => getAuthModeFromPath(typeof window === 'undefined' ? '/' : window.location.pathname));
  const [takingExamId, setTakingExamId] = useState<number | null>(null);
  const [watchingLesson, setWatchingLesson] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (user || typeof window === 'undefined') return;

    const targetPath = authMode === 'login'
      ? '/login'
      : authMode === 'register'
        ? '/register'
        : authMode === 'forgot-password'
          ? '/forgot-password'
          : '/';

    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  }, [authMode, user]);

  useStudentActivityTracker({ user, token, activeTab, watchingLesson, takingExamId });

  useEffect(() => {
    if (user && token) {
      apiFetch('/api/profile')
        .then(res => res?.json())
        .then(data => {
          if (!data || data.error) return;
          const permissionsChanged = JSON.stringify(data.permissions || []) !== JSON.stringify(user.permissions || []);
          const rolesChanged = JSON.stringify(data.roles || []) !== JSON.stringify(user.roles || []);
          if (data.role !== user.role || permissionsChanged || rolesChanged) {
            login(token, data);
          }
        });
    }
  }, [user, token]);

  const navigateTo = useCallback((tab: string) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = tab === 'dashboard' ? '/' : `/${tab}`;
      window.history.pushState(null, '', url);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      setActiveTab(getTabFromPath(path));
      if (!user) {
        setAuthMode(/^\/(login)$/.test(path) ? 'login' : /^\/(register)$/.test(path) ? 'register' : /^\/(forgot-password)$/.test(path) ? 'forgot-password' : 'none');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user]);

  useEffect(() => {
    if ((user?.role === 'admin' || user?.role === 'supervisor') && activeTab === 'dashboard') {
      navigateTo('admin-stats');
    }
  }, [user, activeTab, navigateTo]);

  const handleAuthSuccess = useCallback((newToken: string, newUser: any) => {
    login(newToken, newUser);
    setAuthMode('none');
    setTakingExamId(null);
    setWatchingLesson(null);
    navigateTo(newUser?.role === 'student' ? 'dashboard' : 'admin-stats');
  }, [login, navigateTo]);

  if (loading) return null;

  if (!user && authMode === 'none') {
    const path = typeof window === 'undefined' ? '/' : window.location.pathname;
    const publicMatch = path.match(PUBLIC_PREVIEW_PATH_PATTERN);
    if (publicMatch) {
      return <PublicContentPreviewPage type={publicMatch[1] as 'course' | 'lesson'} id={publicMatch[2]} onAuth={setAuthMode} onBack={() => { if (typeof window !== 'undefined') window.history.pushState(null, '', '/'); setActiveTab('dashboard'); }} />;
    }
    return <LandingPageContainer onAuth={setAuthMode} onOpenPublicPreview={(type, id) => { if (typeof window !== 'undefined') window.history.pushState(null, '', buildPublicPreviewPath(type, id)); setActiveTab('dashboard'); }} />;
  }

  if (!user && authMode === 'login') {
    return <LoginForm onLoginSuccess={handleAuthSuccess} onSwitchToRegister={() => setAuthMode('register')} onForgotPassword={() => setAuthMode('forgot-password')} onBack={() => setAuthMode('none')} />;
  }

  if (!user && authMode === 'register') {
    return <RegisterForm onRegisterSuccess={handleAuthSuccess} onSwitchToLogin={() => setAuthMode('login')} onBack={() => setAuthMode('none')} />;
  }

  if (!user && authMode === 'forgot-password') {
    return <ForgotPasswordForm onBackToLogin={() => setAuthMode('login')} onBack={() => setAuthMode('login')} />;
  }

  const startExam = (examId: number | null) => setTakingExamId(examId);
  const currentTabAllowed = canAccessTab(user, activeTab);

  return (
    <AppErrorBoundary>
      <div className="app-shell min-h-screen relative overflow-x-hidden text-slate-100">
      {/* Animated Background */}
      <div className="theme-app-background fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/18 blur-[120px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/15 blur-[120px] rounded-full animate-pulse delay-700"></div>
        <div className="absolute top-[30%] right-[10%] w-[20%] h-[20%] bg-cyan-400/10 blur-[80px] rounded-full animate-bounce duration-[10s]"></div>
      </div>

      <Navbar onMenuClick={() => setIsSidebarOpen(true)} onAuthClick={setAuthMode} onSearch={setSearchQuery} onNavigate={navigateTo} activeTab={activeTab} />
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        activeTab={activeTab} 
        navigateTo={navigateTo} 
      />

      <div className="md:hidden px-3 pt-24">
        <div className="max-w-7xl mx-auto">
          <div className="relative">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder={user?.grade ? `ابحث داخل دروس ${getGradeLabel(user.grade)}` : "ابحث عن درس..."}
              className="w-full bg-white/8 border border-white/10 rounded-2xl py-3 pr-10 pl-4 focus:outline-none focus:ring-2 focus:ring-sky-400/30 transition-all font-bold text-sm shadow-sm text-white placeholder:text-slate-300"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>
      
      <main className="pt-24 pb-10 px-3 sm:px-4 md:px-6 lg:mr-72">
        <div className="max-w-7xl mx-auto">
          {takingExamId ? (
            <ExamTaking examId={takingExamId} onFinish={() => { setTakingExamId(null); navigateTo('results'); }} />
          ) : watchingLesson ? (
            <VideoPlayer lesson={watchingLesson} onBack={() => setWatchingLesson(null)} />
          ) : (
            <div>
              {!currentTabAllowed ? <UnauthorizedPanel /> : <>
              {activeTab === 'dashboard' && <Dashboard onWatch={setWatchingLesson} onNavigate={navigateTo} onTakeExam={startExam} />}
              {activeTab === 'lessons' && <Lessons onWatch={setWatchingLesson} onTakeExam={setTakingExamId} searchQuery={searchQuery} />}
              {activeTab === 'exams' && <Exams onTakeExam={setTakingExamId} searchQuery={searchQuery} />}
              {activeTab === 'results' && <Results />}
              {activeTab === 'codes' && <Codes />}
              {activeTab === 'teacher-profile' && <TeacherProfile onNavigate={navigateTo} />}
              {activeTab === 'account' && <Account onNavigate={navigateTo} />}
              {activeTab === 'contact' && <ContactPage />}
              {activeTab === 'settings' && <SettingsPage onNavigate={navigateTo} />}
              {activeTab === 'settings-profile' && <SettingsProfileDetailsPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'settings-security' && <SettingsSecurityPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'settings-contact' && <SettingsContactLinksPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'settings-branding' && <LandingPageAdminEditor initialSection="identity" onBack={() => navigateTo('settings')} onNavigateSection={(section) => navigateTo(section === 'overview' ? 'landing-page-editor' : `landing-page-editor-${section}`)} />}
              {activeTab === 'settings-certificates' && <SettingsCertificatesPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'settings-terms' && <SettingsTermsPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'settings-student-reviews' && <SettingsStudentReviewsPage onBack={() => navigateTo('settings')} />}
              {['landing-page-editor','landing-page-editor-overview','landing-page-editor-identity','landing-page-editor-hero','landing-page-editor-features','landing-page-editor-courses','landing-page-editor-lessons','landing-page-editor-students','landing-page-editor-testimonials','landing-page-editor-preview','landing-page-editor-contact-footer'].includes(activeTab) && <LandingPageAdminEditor initialSection={activeTab === 'landing-page-editor' ? 'overview' : activeTab.replace('landing-page-editor-','')} onBack={() => navigateTo('settings')} onNavigateSection={(section) => navigateTo(section === 'overview' ? 'landing-page-editor' : `landing-page-editor-${section}`)} />}
              {activeTab === 'settings-contact-messages' && <SettingsContactMessagesPage onBack={() => navigateTo('settings')} />}
              {activeTab === 'top-students' && <TopStudentsPage />}
              {activeTab === 'messages' && <MessageCenter />}
              {activeTab === 'admin-stats' && <AdminStats onNavigate={navigateTo} />}
              {activeTab === 'manage-lessons' && <ManageLessons searchQuery={searchQuery} />}
              {activeTab === 'manage-exams' && <ManageExams searchQuery={searchQuery} />}
              {activeTab === 'exam-reports' && <ExamReports />}
              {activeTab === 'manage-codes' && <ManageCodes />}
              {activeTab === 'manage-comments' && <ManageComments searchQuery={searchQuery} />}
              {activeTab === 'manage-users' && <ManageUsers searchQuery={searchQuery} />}
              {activeTab === 'manage-supervisors' && <ManageSupervisors />}
              {activeTab === 'review-exams' && <EssayReviews />}
              {activeTab === 'broadcast-center' && <BroadcastCenter />}
              
              {!['dashboard', 'lessons', 'exams', 'results', 'codes', 'top-students', 'messages', 'account', 'contact', 'settings', 'settings-profile', 'teacher-profile', 'admin-stats', 'manage-lessons', 'manage-exams', 'exam-reports', 'manage-codes', 'manage-comments', 'manage-users', 'manage-supervisors', 'review-exams', 'broadcast-center', 'landing-page-editor', 'landing-page-editor-overview', 'landing-page-editor-identity', 'landing-page-editor-hero', 'landing-page-editor-features', 'landing-page-editor-courses', 'landing-page-editor-lessons', 'landing-page-editor-students', 'landing-page-editor-testimonials', 'landing-page-editor-preview', 'landing-page-editor-contact-footer', 'settings-security', 'settings-contact', 'settings-branding', 'settings-certificates', 'settings-terms', 'settings-student-reviews', 'settings-contact-messages'].includes(activeTab) && (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                  <Settings size={64} className="mb-4 opacity-20" />
                  <p className="text-xl font-bold">هذا القسم قيد التطوير حالياً</p>
                </div>
              )}
              </>}
            </div>
          )}
        </div>
      </main>
      </div>
    </AppErrorBoundary>
  );
}
