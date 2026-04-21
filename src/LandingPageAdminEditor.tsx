import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle, ChevronLeft, Eye, EyeOff, GripVertical, LayoutDashboard, Mail, MessageCircle, Phone, Play, Plus, Settings, Sparkles, Trash2, Trophy, Facebook, Instagram, Youtube, Globe } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import AlraedLandingPage from './modules/homepage/AlraedLandingPage';
import { landingPageDefaults } from './modules/homepage/default-data';

const deepClone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const createId = (prefix = 'item') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const normalizeMediaUrl = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  if (raw.startsWith('/')) return raw;
  if (raw.startsWith('uploads/')) return `/${raw}`;
  return raw;
};

const defaultPlatformSettings = {
  platform_name: 'الدكتور في اللغة العربية',
  platform_tagline: 'رحلة تعليمية حديثة بخلفيات متحركة وتجربة مريحة للعين',
  platform_owner_name: 'الدكتور إسماعيل أحمد',
  platform_owner_title: 'الدكتور في اللغة العربية',
  background_image_url: '',
  logo_image_url: '',
  primary_color: '#2563eb',
  secondary_color: '#06b6d4',
  accent_color: '#60a5fa',
  featured_login_course_id: '',
  student_welcome_title: 'مرحباً بك، {name}',
  student_welcome_message: 'رحلتك أصبحت أوضح: ابدأ من آخر درس وصلت له، تابع الكورسات النشطة، ثم انتقل مباشرة إلى الاختبارات والنتائج.',
  home_page_content: ''
};

const sectionMeta: Record<string, { label: string; description: string }> = {
  hero: { label: 'الهيرو', description: 'العنوان الرئيسي والأزرار والإحصائيات أعلى الشاشة' },
  features: { label: 'المميزات', description: 'الكروت التي تشرح مزايا المنصة' },
  featuredCourses: { label: 'الكورسات المميزة', description: 'أقوى الكورسات الظاهرة في الصفحة' },
  featuredLessons: { label: 'الدروس', description: 'آخر أو أهم الدروس المعروضة' },
  topStudents: { label: 'المتفوقون', description: 'لوحة الشرف وأسماء الطلاب' },
  testimonials: { label: 'آراء الطلاب', description: 'التقييمات والشهادات المكتوبة' },
  preview: { label: 'المعاينة', description: 'صورة أو فيديو تعريفي للمنصة' },
  contact: { label: 'التواصل', description: 'بيانات وروابط التواصل' },
  footer: { label: 'الفوتر', description: 'عن المنصة وروابط آخر الصفحة' },
};

const iconSuggestions = ['Sparkles', 'FileText', 'Video', 'BarChart3', 'LayoutGrid', 'MessageCircleMore', 'Users', 'Award', 'Play', 'BookOpen'];
const heroActionOptions = ['register', 'login', 'courses', 'contact', 'custom'];
const buttonVariantOptions = ['primary', 'secondary', 'ghost'];

const editorSectionCards = [
  { id: 'overview', title: 'لوحة الأقسام', description: 'اختيار الجزء المطلوب وفتح صفحته المستقلة من مكان واحد منظم.', icon: LayoutDashboard },
  { id: 'identity', title: 'هوية المنصة والواجهة', description: 'اسم المنصة، بيانات المدرس، الألوان، وروابط تسجيل الدخول في صفحة موحدة.', icon: Settings },
  { id: 'hero', title: 'الهيرو', description: 'العنوان الرئيسي والشعار والأزرار والإحصائيات أعلى الصفحة.', icon: Sparkles },
  { id: 'features', title: 'المميزات', description: 'كل كروت المميزات وأيقوناتها وترتيبها.', icon: CheckCircle },
  { id: 'courses', title: 'الكورسات المميزة', description: 'الكورسات والصور والأزرار والإحصائيات.', icon: Globe },
  { id: 'lessons', title: 'الدروس المعروضة', description: 'بطاقات الدروس ونوع العرض شبكة أو سلايدر.', icon: Play },
  { id: 'students', title: 'المتفوقون', description: 'أسماء الطلاب وصورهم ودرجاتهم.', icon: Trophy },
  { id: 'testimonials', title: 'آراء الطلاب', description: 'التقييمات النصية وصور أصحابها.', icon: MessageCircle },
  { id: 'preview', title: 'المعاينة والفيديو', description: 'الصورة أو الفيديو التعريفي الظاهر في الصفحة.', icon: Eye },
  { id: 'contact-footer', title: 'التواصل والفوتر', description: 'بيانات التواصل وروابط آخر الصفحة.', icon: Phone },
] as const;

const Card = ({ children, className = '' }: any) => (
  <div className={`rounded-[2rem] border border-white/10 bg-slate-950/55 p-5 md:p-6 shadow-2xl shadow-slate-950/20 backdrop-blur-2xl ${className}`.trim()}>{children}</div>
);

const SectionHeading = ({ eyebrow, title, description, action }: any) => (
  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
    <div>
      {eyebrow ? <p className="mb-2 text-sm font-black text-sky-300">{eyebrow}</p> : null}
      <h2 className="text-2xl md:text-4xl font-black text-white">{title}</h2>
      {description ? <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300 md:text-base">{description}</p> : null}
    </div>
    {action ? <div>{action}</div> : null}
  </div>
);

const Button = ({ children, variant = 'primary', className = '', ...props }: any) => {
  const variants: Record<string, string> = {
    primary: 'bg-gradient-to-l from-blue-500 via-blue-600 to-cyan-400 text-white shadow-lg shadow-blue-500/20 hover:brightness-110',
    ghost: 'border border-white/10 bg-white/8 text-white hover:bg-white/12',
    danger: 'bg-gradient-to-l from-rose-500 to-pink-500 text-white hover:brightness-110',
    success: 'bg-gradient-to-l from-emerald-500 to-teal-400 text-white hover:brightness-110',
    neutral: 'border border-white/10 bg-slate-900/80 text-white hover:bg-slate-800'
  };
  return <button {...props} className={`rounded-2xl px-4 py-3 font-black transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant] || variants.primary} ${className}`.trim()}>{children}</button>;
};

const Field = ({ label, value, onChange, placeholder = '', type = 'text' }: any) => (
  <div className="space-y-2">
    <label className="block text-sm font-black text-slate-200">{label}</label>
    <input
      type={type}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none transition-all placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
    />
  </div>
);

const Textarea = ({ label, value, onChange, placeholder = '', rows = 4 }: any) => (
  <div className="space-y-2">
    <label className="block text-sm font-black text-slate-200">{label}</label>
    <textarea
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none transition-all placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
    />
  </div>
);

const Toggle = ({ label, checked, onChange, trueLabel = 'ظاهر', falseLabel = 'مخفي' }: any) => (
  <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/6 px-4 py-3">
    <div>
      <div className="font-black text-white">{label}</div>
      <div className="mt-1 text-xs font-bold text-slate-400">{checked ? trueLabel : falseLabel}</div>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`inline-flex min-w-[92px] items-center justify-center rounded-full px-4 py-2 text-xs font-black transition-all ${checked ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/20' : 'bg-rose-500/15 text-rose-200 border border-rose-400/20'}`}
    >
      {checked ? 'إظهار' : 'إخفاء'}
    </button>
  </div>
);

const MiniActionButton = ({ children, ...props }: any) => (
  <button {...props} type="button" className="rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-xs font-black text-white transition-all hover:bg-white/12 disabled:opacity-40">{children}</button>
);

const ArrayItemFrame = ({ title, subtitle, children, enabled, onToggle, onMoveUp, onMoveDown, onDelete, canMoveUp, canMoveDown, dragProps, isDragging }: any) => (
  <div className={`rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4 md:p-5 transition-all ${isDragging ? 'scale-[0.995] border-sky-300/30 bg-sky-400/10 shadow-[0_20px_60px_rgba(14,165,233,.12)]' : ''}`.trim()}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h4 className="font-black text-white">{title}</h4>
        {subtitle ? <p className="mt-1 text-xs font-bold text-slate-400">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="سحب العنصر" {...(dragProps || {})} className="cursor-grab rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-xs font-black text-white transition-all hover:bg-white/12 active:cursor-grabbing"><GripVertical size={14} /></button>
        {typeof enabled === 'boolean' ? <MiniActionButton onClick={onToggle}>{enabled ? 'ظاهر' : 'مخفي'}</MiniActionButton> : null}
        <MiniActionButton onClick={onMoveUp} disabled={!canMoveUp}>↑</MiniActionButton>
        <MiniActionButton onClick={onMoveDown} disabled={!canMoveDown}>↓</MiniActionButton>
        <MiniActionButton onClick={onDelete}>حذف</MiniActionButton>
      </div>
    </div>
    <div className="space-y-4">{children}</div>
  </div>
);

const MediaUpload = ({ onUpload, label, currentImage, type = 'cover' }: { onUpload: (url: string) => void; label: string; currentImage?: string; type?: 'avatar' | 'cover' }) => {
  const { fileUpload } = useAuth();
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('يرجى اختيار صورة فقط');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
    setUploading(true);
    try {
      const res = await fileUpload(file);
      if (!res) {
        setUploadError('فشل الاتصال بالخادم');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data?.url) onUpload(data.url);
        else setUploadError('لم يتم استلام رابط الصورة');
      } else {
        const data = await res.json().catch(() => ({}));
        setUploadError(data?.error || 'فشل رفع الصورة');
      }
    } catch {
      setUploadError('حدث خطأ أثناء رفع الصورة');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-black text-slate-200">{label}</label>
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className={`relative cursor-pointer overflow-hidden border-2 border-dashed ${isDragging ? 'border-sky-400 bg-sky-500/10' : 'border-white/10 bg-white/5 hover:border-sky-400/40'} flex items-center justify-center ${type === 'avatar' ? 'h-28 w-28 rounded-[1.5rem]' : 'h-40 w-full rounded-[1.75rem]'}`}
      >
        {preview || currentImage ? (
          <img src={preview || currentImage} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex flex-col items-center text-slate-400">
            <Camera size={24} />
            <span className="mt-1 text-[11px] font-bold">اضغط أو اسحب الصورة</span>
          </div>
        )}
        {uploading ? <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-white">جارٍ الرفع...</div> : null}
      </div>
      {uploadError ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-200">{uploadError}</div> : null}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) handleFile(file);
        event.target.value = '';
      }} />
    </div>
  );
};

const normalizeLandingPageContent = (input?: any) => {
  const source = input && typeof input === 'object' ? input : {};
  const base = deepClone(landingPageDefaults as any);
  const incomingSections = Array.isArray(source.sections) ? source.sections : [];
  const mapWithId = (items: any, fallback: any[], prefix: string) => Array.isArray(items)
    ? items.map((item: any, index: number) => ({ ...item, id: item?.id || createId(`${prefix}-${index + 1}`) }))
    : deepClone(fallback);

  return {
    ...base,
    ...source,
    sections: base.sections
      .map((section: any) => {
        const found = incomingSections.find((item: any) => item?.id === section.id) || {};
        return {
          ...section,
          ...found,
          enabled: found.enabled === undefined ? section.enabled : Boolean(found.enabled),
          order: Number(found.order) || section.order,
        };
      })
      .sort((a: any, b: any) => a.order - b.order)
      .map((section: any, index: number) => ({ ...section, order: index + 1 })),
    hero: {
      ...base.hero,
      ...(source.hero || {}),
      quickStats: mapWithId(source.hero?.quickStats, base.hero.quickStats, 'stat'),
      actions: mapWithId(source.hero?.actions, base.hero.actions, 'action'),
      trustIndicators: Array.isArray(source.hero?.trustIndicators) ? source.hero.trustIndicators : deepClone(base.hero.trustIndicators),
    },
    features: {
      ...base.features,
      ...(source.features || {}),
      items: mapWithId(source.features?.items, base.features.items, 'feature').map((item: any) => ({ ...item, enabled: item.enabled !== false }))
    },
    featuredCourses: {
      ...base.featuredCourses,
      ...(source.featuredCourses || {}),
      items: mapWithId(source.featuredCourses?.items, base.featuredCourses.items, 'course').map((item: any) => ({ ...item, enabled: item.enabled !== false, featured: item.featured !== false }))
    },
    featuredLessons: {
      ...base.featuredLessons,
      ...(source.featuredLessons || {}),
      layout: source.featuredLessons?.layout === 'slider' ? 'slider' : 'grid',
      items: mapWithId(source.featuredLessons?.items, base.featuredLessons.items, 'lesson').map((item: any) => ({ ...item, enabled: item.enabled !== false }))
    },
    topStudents: {
      ...base.topStudents,
      ...(source.topStudents || {}),
      items: mapWithId(source.topStudents?.items, base.topStudents.items, 'student').map((item: any) => ({ ...item, enabled: item.enabled !== false }))
    },
    testimonials: {
      ...base.testimonials,
      ...(source.testimonials || {}),
      items: mapWithId(source.testimonials?.items, base.testimonials.items, 'testimonial').map((item: any) => ({ ...item, enabled: item.enabled !== false, rating: Number(item.rating || 5) || 5 }))
    },
    preview: {
      ...base.preview,
      ...(source.preview || {}),
      enabled: source.preview?.enabled === undefined ? base.preview.enabled : Boolean(source.preview.enabled),
    },
    contact: {
      ...base.contact,
      ...(source.contact || {}),
      enabled: source.contact?.enabled === undefined ? base.contact.enabled : Boolean(source.contact.enabled),
    },
    footer: {
      ...base.footer,
      ...(source.footer || {}),
      enabled: source.footer?.enabled === undefined ? base.footer.enabled : Boolean(source.footer.enabled),
      quickLinks: mapWithId(source.footer?.quickLinks, base.footer.quickLinks, 'quick-link'),
      pageLinks: mapWithId(source.footer?.pageLinks, base.footer.pageLinks, 'page-link'),
    },
  };
};

const parseStoredHomePageContent = (raw: string) => {
  if (!raw) return normalizeLandingPageContent();
  try {
    return normalizeLandingPageContent(JSON.parse(raw));
  } catch {
    return normalizeLandingPageContent();
  }
};

export default function LandingPageAdminEditor({ onBack, initialSection = 'overview', onNavigateSection }: { onBack?: () => void; initialSection?: string; onNavigateSection?: (section: string) => void }) {
  const { apiFetch, user } = useAuth();
  const isStaff = user?.role === 'admin' || user?.role === 'supervisor';
  const [platformSettings, setPlatformSettings] = useState<any>({ ...defaultPlatformSettings });
  const [content, setContent] = useState<any>(normalizeLandingPageContent());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [activeEditorSection, setActiveEditorSection] = useState<string>(initialSection);
  const [courseOptions, setCourseOptions] = useState<any[]>([]);

  useEffect(() => {
    setActiveEditorSection(initialSection || 'overview');
  }, [initialSection]);
  const [newTrustIndicator, setNewTrustIndicator] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/platform-settings');
        const data = res && res.ok ? await res.json() : null;
        const merged = { ...defaultPlatformSettings, ...(data || {}) };
        setPlatformSettings(merged);
        setContent(parseStoredHomePageContent(merged.home_page_content || ''));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [apiFetch]);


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

  const orderedSections = useMemo(() => [...content.sections].sort((a: any, b: any) => a.order - b.order), [content.sections]);

  const setSection = (key: string, patch: any) => setContent((prev: any) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  const setArraySectionItem = (sectionKey: string, itemsKey: string, index: number, patch: any) => setContent((prev: any) => {
    const next = [...(prev[sectionKey]?.[itemsKey] || [])];
    next[index] = { ...next[index], ...patch };
    return { ...prev, [sectionKey]: { ...prev[sectionKey], [itemsKey]: next } };
  });
  const addArraySectionItem = (sectionKey: string, itemsKey: string, item: any) => setContent((prev: any) => ({
    ...prev,
    [sectionKey]: {
      ...prev[sectionKey],
      [itemsKey]: [...(prev[sectionKey]?.[itemsKey] || []), item]
    }
  }));
  const removeArraySectionItem = (sectionKey: string, itemsKey: string, index: number) => setContent((prev: any) => ({
    ...prev,
    [sectionKey]: {
      ...prev[sectionKey],
      [itemsKey]: (prev[sectionKey]?.[itemsKey] || []).filter((_: any, currentIndex: number) => currentIndex !== index)
    }
  }));
  const moveArraySectionItem = (sectionKey: string, itemsKey: string, index: number, direction: -1 | 1) => setContent((prev: any) => {
    const items = [...(prev[sectionKey]?.[itemsKey] || [])];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return prev;
    [items[index], items[targetIndex]] = [items[targetIndex], items[index]];
    return { ...prev, [sectionKey]: { ...prev[sectionKey], [itemsKey]: items } };
  });

  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(null);
  const [draggingArrayItem, setDraggingArrayItem] = useState<{ sectionKey: string; itemsKey: string; itemId: string } | null>(null);

  const reorderList = <T,>(list: T[], fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) return list;
    const next = [...list];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  };

  const reorderSections = (draggedId: string, targetId: string) => {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const sourceIndex = orderedSections.findIndex((section: any) => section.id === draggedId);
    const targetIndex = orderedSections.findIndex((section: any) => section.id === targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;
    const sections = reorderList(orderedSections, sourceIndex, targetIndex);
    setContent((prev: any) => ({
      ...prev,
      sections: sections.map((section: any, idx: number) => ({ ...section, order: idx + 1 })),
    }));
  };

  const reorderArrayItems = (sectionKey: string, itemsKey: string, draggedId: string, targetId: string) => {
    if (!draggedId || !targetId || draggedId === targetId) return;
    setContent((prev: any) => {
      const items = [...(prev[sectionKey]?.[itemsKey] || [])];
      const sourceIndex = items.findIndex((item: any) => item.id === draggedId);
      const targetIndex = items.findIndex((item: any) => item.id === targetId);
      if (sourceIndex === -1 || targetIndex === -1) return prev;
      return {
        ...prev,
        [sectionKey]: {
          ...prev[sectionKey],
          [itemsKey]: reorderList(items, sourceIndex, targetIndex),
        },
      };
    });
  };

  const sectionDragProps = (sectionId: string) => ({
    draggable: true,
    onDragStart: (event: any) => {
      setDraggingSectionId(sectionId);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', sectionId);
    },
    onDragEnd: () => setDraggingSectionId(null),
  });

  const sectionDropProps = (sectionId: string) => ({
    onDragOver: (event: any) => event.preventDefault(),
    onDrop: (event: any) => {
      event.preventDefault();
      const draggedId = event.dataTransfer.getData('text/plain') || draggingSectionId;
      reorderSections(draggedId, sectionId);
      setDraggingSectionId(null);
    },
  });

  const arrayItemDragProps = (sectionKey: string, itemsKey: string, itemId: string) => ({
    draggable: true,
    onDragStart: (event: any) => {
      setDraggingArrayItem({ sectionKey, itemsKey, itemId });
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', itemId);
    },
    onDragEnd: () => setDraggingArrayItem(null),
  });

  const arrayItemDropProps = (sectionKey: string, itemsKey: string, itemId: string) => ({
    onDragOver: (event: any) => event.preventDefault(),
    onDrop: (event: any) => {
      event.preventDefault();
      const draggedId = event.dataTransfer.getData('text/plain') || draggingArrayItem?.itemId;
      reorderArrayItems(sectionKey, itemsKey, draggedId, itemId);
      setDraggingArrayItem(null);
    },
  });

  const moveSection = (index: number, direction: -1 | 1) => {
    const sections = [...orderedSections];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sections.length) return;
    [sections[index], sections[targetIndex]] = [sections[targetIndex], sections[index]];
    setContent((prev: any) => ({
      ...prev,
      sections: sections.map((section: any, idx: number) => ({ ...section, order: idx + 1 }))
    }));
  };

  const setSectionVisibility = (id: string, enabled: boolean) => setContent((prev: any) => ({
    ...prev,
    sections: prev.sections.map((section: any) => section.id === id ? { ...section, enabled } : section)
  }));

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const payload = JSON.stringify(content);
      const res = await apiFetch('/api/platform-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...platformSettings, home_page_content: payload })
      });
      const data = res ? await res.json().catch(() => ({})) : null;
      if (res?.ok) {
        setPlatformSettings((prev: any) => ({ ...prev, home_page_content: payload }));
        setMessage('تم حفظ هوية المنصة وشاشة تسجيل الدخول بنجاح');
      } else {
        setMessage(data?.error || 'تعذر حفظ التعديلات');
      }
    } catch {
      setMessage('حدث خطأ أثناء الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const resetToDefaults = () => {
    setContent(normalizeLandingPageContent());
    setMessage('تم تحميل التصميم الافتراضي، اضغط حفظ لتطبيقه');
  };

  const previewContent = useMemo(() => normalizeLandingPageContent(content), [content]);

  if (!isStaff) {
    return (
      <Card>
        <div className="flex items-center gap-3 text-rose-200">
          <AlertCircle />
          <div>
            <div className="font-black text-white">هذه الصفحة متاحة لفريق الإدارة فقط</div>
            <div className="mt-1 text-sm text-slate-300">ارجع للإعدادات أو سجّل الدخول بحساب أدمن/مشرف.</div>
          </div>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="py-20 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-white/10 text-white">
          <Settings size={28} />
        </div>
        <h3 className="text-2xl font-black text-white">جاري تجهيز محرر شاشة تسجيل الدخول</h3>
        <p className="mt-2 text-sm font-bold text-slate-300">نقرأ الإعدادات الحالية ونجهزها للتعديل.</p>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <SectionHeading
        eyebrow="تحكم كامل في هوية المنصة"
        title="تعديل هوية المنصة"
        description="من هنا تقدر تعدل هوية المنصة، شاشة تسجيل الدخول، وأهم النصوص الأساسية داخل المنصة من مكان واحد."
        action={
          <div className="flex flex-wrap gap-3">
            <Button variant="ghost" onClick={onBack}><ChevronLeft size={16} className="inline-block ml-1" /> رجوع للإعدادات</Button>
            <Button variant="neutral" onClick={() => setShowPreview((value) => !value)}>{showPreview ? <EyeOff size={16} className="inline-block ml-1" /> : <Eye size={16} className="inline-block ml-1" />}{showPreview ? 'إخفاء المعاينة' : 'إظهار المعاينة'}</Button>
            <Button variant="ghost" onClick={resetToDefaults}>استعادة الافتراضي</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ الصفحة'}</Button>
          </div>
        }
      />

      {message ? (
        <div className={`rounded-[1.5rem] border px-4 py-3 text-sm font-black ${message.includes('بنجاح') || message.includes('تم ') ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200' : 'border-rose-400/20 bg-rose-500/10 text-rose-200'}`}>
          {message}
        </div>
      ) : null}

      {activeEditorSection === 'overview' ? <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">أقسام تعديل هوية المنصة</h3>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-300">بدل ما كل شيء يظهر تحت بعضه، كل جزء أصبح له زر مستقل. اختر القسم الذي تريد تعديله وسيفتح لك وحده.</p>
          </div>
          {activeEditorSection !== 'overview' ? <Button variant="ghost" onClick={() => onNavigateSection ? onNavigateSection('overview') : setActiveEditorSection('overview')}>الرجوع لكل الأقسام</Button> : null}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {editorSectionCards.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateSection ? onNavigateSection(item.id) : setActiveEditorSection(item.id)}
              className={`group relative overflow-hidden rounded-[1.9rem] border p-5 text-right transition-all duration-300 ${activeEditorSection === item.id ? 'border-sky-300/35 bg-sky-500/12 shadow-[0_20px_60px_rgba(14,165,233,.16)]' : 'border-white/10 bg-white/[0.04] hover:-translate-y-1 hover:border-sky-300/20 hover:bg-white/[0.07]'}`}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-sky-500/12 via-blue-500/6 to-transparent opacity-80" />
              <div className="relative flex h-full flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] border border-white/10 bg-slate-950/60 text-sky-200 shadow-[0_12px_30px_rgba(2,6,23,.22)]">
                    <item.icon size={22} />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/8 px-3 py-1 text-[11px] font-black text-slate-200">صفحة مستقلة #{String(index + 1).padStart(2, '0')}</span>
                </div>
                <div>
                  <div className="text-lg font-black text-white">{item.title}</div>
                  <div className="mt-2 text-sm leading-7 text-slate-300">{item.description}</div>
                </div>
                <div className="mt-auto inline-flex items-center gap-2 text-sm font-black text-sky-200">فتح الصفحة الآن <ChevronLeft size={16} className="transition-transform group-hover:-translate-x-1" /></div>
              </div>
            </button>
          ))}
        </div>
      </Card> : null}


      {(activeEditorSection === 'overview') && <Card>
        <div className="grid gap-4 lg:grid-cols-[1.1fr,0.9fr]">
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5">
            <h3 className="text-xl font-black text-white">كيف تستخدم الأقسام الآن؟</h3>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-300">كل زر بالأعلى يفتح صفحة مستقلة بداخلها الإعدادات الخاصة به فقط. بهذا الشكل لن تختلط هوية المنصة مع الهيرو أو الدروس أو الفوتر.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {['كل جزء في صفحة منفصلة', 'تجربة أوضح على الموبايل', 'تقليل اللخبطة أثناء التعديل', 'حفظ التعديلات من نفس المحرر'].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3">
                  <CheckCircle size={16} className="text-emerald-300" />
                  <span className="text-sm font-black text-slate-100">{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[1.75rem] border border-sky-400/10 bg-gradient-to-br from-sky-500/10 via-slate-950/70 to-blue-500/10 p-5">
            <h3 className="text-xl font-black text-white">أقسام رئيسية سريعة</h3>
            <div className="mt-4 space-y-3">
              {editorSectionCards.filter((item) => item.id !== 'overview').slice(0, 4).map((item) => (
                <button key={item.id} type="button" onClick={() => onNavigateSection ? onNavigateSection(item.id) : setActiveEditorSection(item.id)} className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-right transition hover:bg-white/[0.08]">
                  <span className="font-black text-white">{item.title}</span>
                  <ChevronLeft size={16} className="text-sky-200" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>}

      {activeEditorSection === 'overview' && <Card>
        <div className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
          <div>
            <h3 className="text-xl font-black text-white">ترتيب الأقسام وإظهارها</h3>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-300">لو عاوز تخفي جزء بالكامل أو تبدل مكانه في الصفحة، اعمل ده من هنا أولاً.</p>
            <div className="mt-5 space-y-3">
              {orderedSections.map((section: any, index: number) => (
                <div
                  key={section.id}
                  {...sectionDropProps(section.id)}
                  className={`flex flex-col gap-3 rounded-[1.5rem] border p-4 md:flex-row md:items-center md:justify-between ${draggingSectionId === section.id ? 'border-sky-300/35 bg-sky-400/10 shadow-[0_20px_60px_rgba(14,165,233,.12)]' : 'border-white/10 bg-white/[0.04]'}`.trim()}
                >
                  <div className="flex items-start gap-3">
                    <button type="button" aria-label="سحب القسم" {...sectionDragProps(section.id)} className="mt-0.5 cursor-grab rounded-xl border border-white/10 bg-white/6 p-2 text-white transition-all hover:bg-white/12 active:cursor-grabbing"><GripVertical size={16} /></button>
                    <div>
                      <div className="font-black text-white">{sectionMeta[section.id]?.label || section.id}</div>
                      <div className="mt-1 text-xs font-bold text-slate-400">{sectionMeta[section.id]?.description}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <MiniActionButton onClick={() => setSectionVisibility(section.id, !section.enabled)}>{section.enabled ? 'ظاهر' : 'مخفي'}</MiniActionButton>
                    <MiniActionButton onClick={() => moveSection(index, -1)} disabled={index === 0}>↑</MiniActionButton>
                    <MiniActionButton onClick={() => moveSection(index, 1)} disabled={index === orderedSections.length - 1}>↓</MiniActionButton>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[1.75rem] border border-sky-400/10 bg-gradient-to-br from-sky-500/10 via-slate-950/70 to-blue-500/10 p-5">
            <h3 className="text-xl font-black text-white">ماذا تقدر تعدل؟</h3>
            <div className="mt-4 grid gap-3">
              {['العناوين والوصف', 'الأزرار وروابطها', 'الصور والخلفيات', 'إخفاء وإظهار الأقسام', 'إضافة أو حذف العناصر', 'ترتيب الكروت والأقسام'].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3">
                  <CheckCircle size={16} className="text-emerald-300" />
                  <span className="text-sm font-black text-slate-100">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>}

      {activeEditorSection === 'identity' && <Card>
        <div className="space-y-5">
          <div>
            <h3 className="text-xl font-black text-white">هوية المنصة والواجهة</h3>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-300">تم دمج بيانات هوية المنصة داخل هذه الصفحة نفسها حتى لا تتكرر بين الإعدادات ومحرر الواجهة. الحفظ ما زال يتم بنفس منطق الإعدادات الحالي.</p>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.15fr,0.85fr]">
            <div className="space-y-4 rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5">
              <div>
                <h4 className="font-black text-white">البيانات الأساسية</h4>
                <p className="mt-1 text-sm font-bold text-slate-300">اسم المنصة وبيانات المدرس والوصف المختصر الظاهر في أجزاء الهوية المختلفة.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="اسم المنصة" value={platformSettings.platform_name || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, platform_name: e.target.value }))} />
                <Field label="الوصف المختصر" value={platformSettings.platform_tagline || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, platform_tagline: e.target.value }))} />
                <Field label="اسم صاحب المنصة" value={platformSettings.platform_owner_name || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, platform_owner_name: e.target.value }))} />
                <Field label="الصفة / التخصص" value={platformSettings.platform_owner_title || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, platform_owner_title: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-4 rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5">
              <div>
                <h4 className="font-black text-white">شاشة تسجيل الدخول والطالب</h4>
                <p className="mt-1 text-sm font-bold text-slate-300">رسائل الترحيب والكورس المميز المرتبط بواجهة الدخول.</p>
              </div>
              <Field label="عنوان الترحيب داخل المنصة" value={platformSettings.student_welcome_title || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, student_welcome_title: e.target.value }))} placeholder="مثال: مرحباً بك، {name}" />
              <Textarea label="رسالة الترحيب داخل المنصة" value={platformSettings.student_welcome_message || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, student_welcome_message: e.target.value }))} rows={5} />
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-200">الكورس المميز في صفحة تسجيل الدخول</label>
                <select value={String(platformSettings.featured_login_course_id || '')} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, featured_login_course_id: e.target.value }))} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20">
                  <option value="" className="bg-slate-900 text-white">تلقائي حسب أحدث الكورسات</option>
                  {courseOptions.map((course) => <option key={course.id} value={course.id} className="bg-slate-900 text-white">{course.name}</option>)}
                </select>
                <p className="text-xs font-bold text-slate-400">لو اخترت كورسًا هنا سيظهر أولاً في قسم الكورسات المميزة بصفحة تسجيل الدخول.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.1fr,0.9fr]">
            <div className="space-y-4 rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5">
              <div>
                <h4 className="font-black text-white">الألوان والصور</h4>
                <p className="mt-1 text-sm font-bold text-slate-300">ألوان الهوية والخلفية والشعار من نفس واجهة التعديل بدون الانتقال لصفحة أخرى.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="اللون الأساسي" type="color" value={platformSettings.primary_color || '#2563eb'} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, primary_color: e.target.value }))} />
                <Field label="اللون الثانوي" type="color" value={platformSettings.secondary_color || '#06b6d4'} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, secondary_color: e.target.value }))} />
                <Field label="لون الإبراز" type="color" value={platformSettings.accent_color || '#60a5fa'} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, accent_color: e.target.value }))} />
              </div>
              <Field label="رابط خلفية المنصة" value={platformSettings.background_image_url || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, background_image_url: e.target.value }))} placeholder="/uploads/... أو https://" />
              <MediaUpload label="رفع خلفية المنصة" currentImage={normalizeMediaUrl(platformSettings.background_image_url)} onUpload={(url) => setPlatformSettings((prev: any) => ({ ...prev, background_image_url: url }))} />
              <Field label="رابط شعار المنصة" value={platformSettings.logo_image_url || ''} onChange={(e: any) => setPlatformSettings((prev: any) => ({ ...prev, logo_image_url: e.target.value }))} placeholder="/uploads/... أو https://" />
              <MediaUpload label="رفع شعار المنصة" currentImage={normalizeMediaUrl(platformSettings.logo_image_url)} onUpload={(url) => setPlatformSettings((prev: any) => ({ ...prev, logo_image_url: url }))} type="avatar" />
            </div>

            <div className="space-y-4 rounded-[1.75rem] border border-sky-400/10 bg-gradient-to-br from-sky-500/10 via-slate-950/70 to-blue-500/10 p-5">
              <div>
                <h4 className="font-black text-white">ملخص التنظيم الجديد</h4>
                <p className="mt-1 text-sm font-bold leading-7 text-slate-300">بدلاً من وجود صفحة مستقلة أخرى لهوية المنصة، أصبحت كل عناصر الهوية الأساسية هنا: البيانات، الترحيب، الكورس المميز، الألوان، والخلفية والشعار.</p>
              </div>
              <div className="grid gap-3">
                {['دمج هوية المنصة داخل محرر الواجهة', 'إزالة التكرار بين الأقسام', 'الحفاظ على نفس منطق الحفظ', 'تنظيم أوضح على الموبايل وسطح المكتب'].map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3">
                    <CheckCircle size={16} className="text-emerald-300" />
                    <span className="text-sm font-black text-slate-100">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>}

      {activeEditorSection === 'hero' && <Card>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">قسم الهيرو</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">أعلى جزء يشوفه الطالب عند فتح شاشة تسجيل الدخول.</p>
          </div>
          <div className="w-full max-w-[220px]">
            <Toggle label="إظهار قسم الهيرو" checked={Boolean(orderedSections.find((item: any) => item.id === 'hero')?.enabled)} onChange={(value: boolean) => setSectionVisibility('hero', value)} />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="البادج أعلى العنوان" value={content.hero.badge} onChange={(e: any) => setSection('hero', { badge: e.target.value })} />
          <Field label="الحرف داخل الشعار" value={content.hero.logoLetter} onChange={(e: any) => setSection('hero', { logoLetter: e.target.value })} />
          <Field label="اسم المنصة في الهيدر" value={content.hero.platformName} onChange={(e: any) => setSection('hero', { platformName: e.target.value })} />
          <Field label="النص الإنجليزي أعلى الاسم" value={content.hero.navEnglishLabel} onChange={(e: any) => setSection('hero', { navEnglishLabel: e.target.value })} />
          <Field label="العنوان الرئيسي" value={content.hero.title} onChange={(e: any) => setSection('hero', { title: e.target.value })} />
          <Field label="العنوان الفرعي" value={content.hero.subtitle} onChange={(e: any) => setSection('hero', { subtitle: e.target.value })} />
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr,0.9fr]">
          <div className="xl:col-span-2 grid gap-4 md:grid-cols-2">
            <Toggle label="إظهار اسم وشعار الهيدر" checked={content.hero.navBrandVisible !== false} onChange={(value: boolean) => setSection('hero', { navBrandVisible: value })} />
            <Toggle label="إظهار الأيقونة أسفل النص" checked={content.hero.heroLogoVisible !== false} onChange={(value: boolean) => setSection('hero', { heroLogoVisible: value })} />
          </div>
          <Textarea label="وصف القسم" value={content.hero.description} onChange={(e: any) => setSection('hero', { description: e.target.value })} rows={5} />
          <div className="space-y-4">
            <Field label="رابط شعار المنصة في القائمة" value={content.hero.logoImageUrl} onChange={(e: any) => setSection('hero', { logoImageUrl: e.target.value })} placeholder="/uploads/... أو https://" />
            <MediaUpload label="رفع شعار المنصة" currentImage={normalizeMediaUrl(content.hero.logoImageUrl)} onUpload={(url) => setSection('hero', { logoImageUrl: url })} type="avatar" />
            <Field label="رابط صورة الخلفية" value={content.hero.backgroundImageUrl} onChange={(e: any) => setSection('hero', { backgroundImageUrl: e.target.value })} placeholder="/uploads/... أو https://" />
            <MediaUpload label="رفع صورة خلفية" currentImage={normalizeMediaUrl(content.hero.backgroundImageUrl)} onUpload={(url) => setSection('hero', { backgroundImageUrl: url })} />
            <Field label="رابط صورة إضافية داخل الهيرو" value={content.hero.promoImageUrl} onChange={(e: any) => setSection('hero', { promoImageUrl: e.target.value })} placeholder="/uploads/... أو https://" />
            <MediaUpload label="رفع صورة إضافية للواجهة الرئيسية" currentImage={normalizeMediaUrl(content.hero.promoImageUrl)} onUpload={(url) => setSection('hero', { promoImageUrl: url })} />
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-black text-white">الإحصائيات السريعة</h4>
            <Button variant="ghost" onClick={() => addArraySectionItem('hero', 'quickStats', { id: createId('stat'), label: 'عنصر جديد', value: '+0', hint: '', icon: 'Sparkles' })}><Plus size={16} className="inline-block ml-1" />إضافة إحصائية</Button>
          </div>
          <div className="space-y-4">
            {content.hero.quickStats.map((item: any, index: number) => (
              <div key={item.id} {...arrayItemDropProps('hero', 'quickStats', item.id)}>
              <ArrayItemFrame
                key={item.id}
                title={item.label || `إحصائية ${index + 1}`}
                subtitle={item.value || 'بدون قيمة'}
                onMoveUp={() => moveArraySectionItem('hero', 'quickStats', index, -1)}
                onMoveDown={() => moveArraySectionItem('hero', 'quickStats', index, 1)}
                canMoveUp={index > 0}
                canMoveDown={index < content.hero.quickStats.length - 1}
                onDelete={() => removeArraySectionItem('hero', 'quickStats', index)} dragProps={arrayItemDragProps('hero', 'quickStats', item.id)} isDragging={draggingArrayItem?.sectionKey === 'hero' && draggingArrayItem?.itemsKey === 'quickStats' && draggingArrayItem?.itemId === item.id}
              >
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label="العنوان" value={item.label} onChange={(e: any) => setArraySectionItem('hero', 'quickStats', index, { label: e.target.value })} />
                  <Field label="القيمة" value={item.value} onChange={(e: any) => setArraySectionItem('hero', 'quickStats', index, { value: e.target.value })} />
                  <Field label="الوصف الصغير" value={item.hint} onChange={(e: any) => setArraySectionItem('hero', 'quickStats', index, { hint: e.target.value })} />
                  <Field label="اسم الأيقونة" value={item.icon} onChange={(e: any) => setArraySectionItem('hero', 'quickStats', index, { icon: e.target.value })} placeholder="Sparkles" />
                </div>
              </ArrayItemFrame>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-black text-white">أزرار الهيرو</h4>
            <Button variant="ghost" onClick={() => addArraySectionItem('hero', 'actions', { id: createId('action'), label: 'زر جديد', action: 'custom', href: '', variant: 'primary', openInNewTab: false })}><Plus size={16} className="inline-block ml-1" />إضافة زر</Button>
          </div>
          <div className="space-y-4">
            {content.hero.actions.map((item: any, index: number) => (
              <div key={item.id} {...arrayItemDropProps('hero', 'actions', item.id)}>
              <ArrayItemFrame
                key={item.id}
                title={item.label || `زر ${index + 1}`}
                subtitle={item.action || 'custom'}
                onMoveUp={() => moveArraySectionItem('hero', 'actions', index, -1)}
                onMoveDown={() => moveArraySectionItem('hero', 'actions', index, 1)}
                canMoveUp={index > 0}
                canMoveDown={index < content.hero.actions.length - 1}
                onDelete={() => removeArraySectionItem('hero', 'actions', index)} dragProps={arrayItemDragProps('hero', 'actions', item.id)} isDragging={draggingArrayItem?.sectionKey === 'hero' && draggingArrayItem?.itemsKey === 'actions' && draggingArrayItem?.itemId === item.id}
              >
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <Field label="نص الزر" value={item.label} onChange={(e: any) => setArraySectionItem('hero', 'actions', index, { label: e.target.value })} />
                  <div className="space-y-2">
                    <label className="block text-sm font-black text-slate-200">نوع الإجراء</label>
                    <select value={item.action || 'custom'} onChange={(e) => setArraySectionItem('hero', 'actions', index, { action: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20">
                      {heroActionOptions.map((option) => <option key={option} value={option} className="bg-slate-900 text-white">{option}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-black text-slate-200">ستايل الزر</label>
                    <select value={item.variant || 'primary'} onChange={(e) => setArraySectionItem('hero', 'actions', index, { variant: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20">
                      {buttonVariantOptions.map((option) => <option key={option} value={option} className="bg-slate-900 text-white">{option}</option>)}
                    </select>
                  </div>
                  <Field label="الرابط المخصص" value={item.href} onChange={(e: any) => setArraySectionItem('hero', 'actions', index, { href: e.target.value })} placeholder="يستخدم مع custom أو لو عاوز رابط مباشر" />
                </div>
                <Toggle label="فتح في تبويب جديد" checked={Boolean(item.openInNewTab)} onChange={(value: boolean) => setArraySectionItem('hero', 'actions', index, { openInNewTab: value })} trueLabel="سيفتح في نافذة جديدة" falseLabel="يفتح داخل نفس الصفحة" />
              </ArrayItemFrame>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-black text-white">الوسوم السريعة أسفل الأزرار</h4>
              <p className="mt-1 text-xs font-bold text-slate-400">زي: دروس مبسطة - متابعة مستمرة - اختبارات تفاعلية</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {content.hero.trustIndicators.map((item: string, index: number) => (
              <div key={`${item}-${index}`} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/8 px-3 py-2 text-sm font-black text-white">
                <span>{item}</span>
                <button type="button" onClick={() => setSection('hero', { trustIndicators: content.hero.trustIndicators.filter((_: string, currentIndex: number) => currentIndex !== index) })} className="text-slate-400 hover:text-rose-300">×</button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <input value={newTrustIndicator} onChange={(e) => setNewTrustIndicator(e.target.value)} placeholder="أضف وسم جديد" className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20" />
            <Button variant="ghost" onClick={() => {
              const value = newTrustIndicator.trim();
              if (!value) return;
              setSection('hero', { trustIndicators: [...content.hero.trustIndicators, value] });
              setNewTrustIndicator('');
            }}><Plus size={16} className="inline-block ml-1" />إضافة</Button>
          </div>
        </div>
      </Card>}

      {activeEditorSection === 'features' && <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">قسم المميزات</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">كل كارت ميزة يمكن تعديله أو إخفاؤه أو تغيير ترتيبه.</p>
          </div>
          <Button variant="ghost" onClick={() => addArraySectionItem('features', 'items', { id: createId('feature'), title: 'ميزة جديدة', description: '', icon: 'Sparkles', enabled: true })}><Plus size={16} className="inline-block ml-1" />إضافة ميزة</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.features.title} onChange={(e: any) => setSection('features', { title: e.target.value })} />
          <Field label="وصف القسم" value={content.features.description} onChange={(e: any) => setSection('features', { description: e.target.value })} />
        </div>
        <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4">
          <div className="mb-3 text-xs font-black text-slate-400">أسماء أيقونات مقترحة</div>
          <div className="flex flex-wrap gap-2">
            {iconSuggestions.map((icon) => <span key={icon} className="rounded-full border border-white/10 bg-white/8 px-3 py-1 text-xs font-black text-slate-200">{icon}</span>)}
          </div>
        </div>
        <div className="mt-5 space-y-4">
          {content.features.items.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('features', 'items', item.id)}>
            <ArrayItemFrame key={item.id} title={item.title || `ميزة ${index + 1}`} enabled={item.enabled !== false} onToggle={() => setArraySectionItem('features', 'items', index, { enabled: !item.enabled })} onMoveUp={() => moveArraySectionItem('features', 'items', index, -1)} onMoveDown={() => moveArraySectionItem('features', 'items', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.features.items.length - 1} onDelete={() => removeArraySectionItem('features', 'items', index)} dragProps={arrayItemDragProps('features', 'items', item.id)} isDragging={draggingArrayItem?.sectionKey === 'features' && draggingArrayItem?.itemsKey === 'items' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-3">
                <Field label="العنوان" value={item.title} onChange={(e: any) => setArraySectionItem('features', 'items', index, { title: e.target.value })} />
                <Field label="اسم الأيقونة" value={item.icon} onChange={(e: any) => setArraySectionItem('features', 'items', index, { icon: e.target.value })} placeholder="Sparkles" />
                <Field label="الوصف" value={item.description} onChange={(e: any) => setArraySectionItem('features', 'items', index, { description: e.target.value })} />
              </div>
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'courses' && <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">الكورسات المميزة</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">تقدر تعرض أي كورسات وتتحكم في الصورة والزر والإحصائيات.</p>
          </div>
          <Button variant="ghost" onClick={() => addArraySectionItem('featuredCourses', 'items', { id: createId('course'), title: 'كورس جديد', description: '', imageUrl: '', lessonCount: 0, studentCount: 0, badge: '', ctaLabel: 'عرض التفاصيل', href: '', featured: true, enabled: true })}><Plus size={16} className="inline-block ml-1" />إضافة كورس</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.featuredCourses.title} onChange={(e: any) => setSection('featuredCourses', { title: e.target.value })} />
          <Field label="وصف القسم" value={content.featuredCourses.description} onChange={(e: any) => setSection('featuredCourses', { description: e.target.value })} />
        </div>
        <div className="mt-5 space-y-4">
          {content.featuredCourses.items.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('featuredCourses', 'items', item.id)}>
            <ArrayItemFrame key={item.id} title={item.title || `كورس ${index + 1}`} subtitle={`${item.lessonCount || 0} درس • ${item.studentCount || 0} طالب`} enabled={item.enabled !== false} onToggle={() => setArraySectionItem('featuredCourses', 'items', index, { enabled: !item.enabled })} onMoveUp={() => moveArraySectionItem('featuredCourses', 'items', index, -1)} onMoveDown={() => moveArraySectionItem('featuredCourses', 'items', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.featuredCourses.items.length - 1} onDelete={() => removeArraySectionItem('featuredCourses', 'items', index)} dragProps={arrayItemDragProps('featuredCourses', 'items', item.id)} isDragging={draggingArrayItem?.sectionKey === 'featuredCourses' && draggingArrayItem?.itemsKey === 'items' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Field label="اسم الكورس" value={item.title} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { title: e.target.value })} />
                <Field label="البادج" value={item.badge} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { badge: e.target.value })} />
                <Field label="عدد الدروس" type="number" value={item.lessonCount} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { lessonCount: Number(e.target.value || 0) })} />
                <Field label="عدد الطلاب" type="number" value={item.studentCount} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { studentCount: Number(e.target.value || 0) })} />
              </div>
              <Textarea label="وصف الكورس" value={item.description} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { description: e.target.value })} rows={3} />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field label="نص الزر" value={item.ctaLabel} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { ctaLabel: e.target.value })} />
                <Field label="رابط الزر" value={item.href} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { href: e.target.value })} placeholder="/courses أو https://" />
                <Field label="رابط الصورة" value={item.imageUrl} onChange={(e: any) => setArraySectionItem('featuredCourses', 'items', index, { imageUrl: e.target.value })} placeholder="/uploads/..." />
              </div>
              <div className="grid gap-4 xl:grid-cols-[1fr,260px]">
                <Toggle label="تمييز الكورس" checked={Boolean(item.featured)} onChange={(value: boolean) => setArraySectionItem('featuredCourses', 'items', index, { featured: value })} trueLabel="سيظهر بشكل مميز" falseLabel="شكل عادي" />
                <MediaUpload label="رفع صورة الكورس" currentImage={normalizeMediaUrl(item.imageUrl)} onUpload={(url) => setArraySectionItem('featuredCourses', 'items', index, { imageUrl: url })} />
              </div>
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'lessons' && <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">الدروس المعروضة</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">تقدر تختار شبكة أو سلايدر، مع إضافة صورة ورابط لكل درس.</p>
          </div>
          <Button variant="ghost" onClick={() => addArraySectionItem('featuredLessons', 'items', { id: createId('lesson'), title: 'درس جديد', duration: '10 دقائق', courseTitle: '', thumbnailUrl: '', href: '', enabled: true })}><Plus size={16} className="inline-block ml-1" />إضافة درس</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="عنوان القسم" value={content.featuredLessons.title} onChange={(e: any) => setSection('featuredLessons', { title: e.target.value })} />
          <Field label="وصف القسم" value={content.featuredLessons.description} onChange={(e: any) => setSection('featuredLessons', { description: e.target.value })} />
          <div className="space-y-2">
            <label className="block text-sm font-black text-slate-200">نوع العرض</label>
            <select value={content.featuredLessons.layout} onChange={(e) => setSection('featuredLessons', { layout: e.target.value })} className="w-full rounded-2xl border border-white/10 bg-white/8 p-4 font-bold text-white outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20">
              <option value="grid" className="bg-slate-900 text-white">grid</option>
              <option value="slider" className="bg-slate-900 text-white">slider</option>
            </select>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          {content.featuredLessons.items.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('featuredLessons', 'items', item.id)}>
            <ArrayItemFrame key={item.id} title={item.title || `درس ${index + 1}`} subtitle={item.courseTitle || 'بدون كورس'} enabled={item.enabled !== false} onToggle={() => setArraySectionItem('featuredLessons', 'items', index, { enabled: !item.enabled })} onMoveUp={() => moveArraySectionItem('featuredLessons', 'items', index, -1)} onMoveDown={() => moveArraySectionItem('featuredLessons', 'items', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.featuredLessons.items.length - 1} onDelete={() => removeArraySectionItem('featuredLessons', 'items', index)} dragProps={arrayItemDragProps('featuredLessons', 'items', item.id)} isDragging={draggingArrayItem?.sectionKey === 'featuredLessons' && draggingArrayItem?.itemsKey === 'items' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Field label="عنوان الدرس" value={item.title} onChange={(e: any) => setArraySectionItem('featuredLessons', 'items', index, { title: e.target.value })} />
                <Field label="مدة الدرس" value={item.duration} onChange={(e: any) => setArraySectionItem('featuredLessons', 'items', index, { duration: e.target.value })} />
                <Field label="اسم الكورس" value={item.courseTitle} onChange={(e: any) => setArraySectionItem('featuredLessons', 'items', index, { courseTitle: e.target.value })} />
                <Field label="رابط فتح الدرس" value={item.href} onChange={(e: any) => setArraySectionItem('featuredLessons', 'items', index, { href: e.target.value })} />
              </div>
              <Field label="رابط الصورة المصغرة" value={item.thumbnailUrl} onChange={(e: any) => setArraySectionItem('featuredLessons', 'items', index, { thumbnailUrl: e.target.value })} placeholder="/uploads/..." />
              <MediaUpload label="رفع صورة الدرس" currentImage={normalizeMediaUrl(item.thumbnailUrl)} onUpload={(url) => setArraySectionItem('featuredLessons', 'items', index, { thumbnailUrl: url })} />
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'students' && <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">لوحة المتفوقين</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">أسماء الطلاب ودرجاتهم والبادجات الظاهرة.</p>
          </div>
          <Button variant="ghost" onClick={() => addArraySectionItem('topStudents', 'items', { id: createId('student'), name: 'طالب جديد', imageUrl: '', score: '100%', subject: '', badge: '', enabled: true })}><Plus size={16} className="inline-block ml-1" />إضافة طالب</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.topStudents.title} onChange={(e: any) => setSection('topStudents', { title: e.target.value })} />
          <Field label="وصف القسم" value={content.topStudents.description} onChange={(e: any) => setSection('topStudents', { description: e.target.value })} />
        </div>
        <div className="mt-5 space-y-4">
          {content.topStudents.items.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('topStudents', 'items', item.id)}>
            <ArrayItemFrame key={item.id} title={item.name || `طالب ${index + 1}`} subtitle={item.score || 'بدون درجة'} enabled={item.enabled !== false} onToggle={() => setArraySectionItem('topStudents', 'items', index, { enabled: !item.enabled })} onMoveUp={() => moveArraySectionItem('topStudents', 'items', index, -1)} onMoveDown={() => moveArraySectionItem('topStudents', 'items', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.topStudents.items.length - 1} onDelete={() => removeArraySectionItem('topStudents', 'items', index)} dragProps={arrayItemDragProps('topStudents', 'items', item.id)} isDragging={draggingArrayItem?.sectionKey === 'topStudents' && draggingArrayItem?.itemsKey === 'items' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Field label="اسم الطالب" value={item.name} onChange={(e: any) => setArraySectionItem('topStudents', 'items', index, { name: e.target.value })} />
                <Field label="الدرجة" value={item.score} onChange={(e: any) => setArraySectionItem('topStudents', 'items', index, { score: e.target.value })} />
                <Field label="المادة" value={item.subject} onChange={(e: any) => setArraySectionItem('topStudents', 'items', index, { subject: e.target.value })} />
                <Field label="البادج" value={item.badge} onChange={(e: any) => setArraySectionItem('topStudents', 'items', index, { badge: e.target.value })} />
              </div>
              <Field label="رابط الصورة" value={item.imageUrl} onChange={(e: any) => setArraySectionItem('topStudents', 'items', index, { imageUrl: e.target.value })} placeholder="/uploads/..." />
              <MediaUpload label="رفع صورة الطالب" currentImage={normalizeMediaUrl(item.imageUrl)} onUpload={(url) => setArraySectionItem('topStudents', 'items', index, { imageUrl: url })} type="avatar" />
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'testimonials' && <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">آراء الطلاب</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">نصوص التقييمات واسم الطالب والنجوم.</p>
          </div>
          <Button variant="ghost" onClick={() => addArraySectionItem('testimonials', 'items', { id: createId('testimonial'), name: 'طالب جديد', role: 'طالب', imageUrl: '', quote: '', rating: 5, enabled: true })}><Plus size={16} className="inline-block ml-1" />إضافة رأي</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.testimonials.title} onChange={(e: any) => setSection('testimonials', { title: e.target.value })} />
          <Field label="وصف القسم" value={content.testimonials.description} onChange={(e: any) => setSection('testimonials', { description: e.target.value })} />
        </div>
        <div className="mt-5 space-y-4">
          {content.testimonials.items.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('testimonials', 'items', item.id)}>
            <ArrayItemFrame key={item.id} title={item.name || `رأي ${index + 1}`} subtitle={`${item.rating || 5} نجوم`} enabled={item.enabled !== false} onToggle={() => setArraySectionItem('testimonials', 'items', index, { enabled: !item.enabled })} onMoveUp={() => moveArraySectionItem('testimonials', 'items', index, -1)} onMoveDown={() => moveArraySectionItem('testimonials', 'items', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.testimonials.items.length - 1} onDelete={() => removeArraySectionItem('testimonials', 'items', index)} dragProps={arrayItemDragProps('testimonials', 'items', item.id)} isDragging={draggingArrayItem?.sectionKey === 'testimonials' && draggingArrayItem?.itemsKey === 'items' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Field label="الاسم" value={item.name} onChange={(e: any) => setArraySectionItem('testimonials', 'items', index, { name: e.target.value })} />
                <Field label="الصفة" value={item.role} onChange={(e: any) => setArraySectionItem('testimonials', 'items', index, { role: e.target.value })} />
                <Field label="عدد النجوم" type="number" value={item.rating} onChange={(e: any) => setArraySectionItem('testimonials', 'items', index, { rating: Math.min(5, Math.max(1, Number(e.target.value || 5))) })} />
                <Field label="رابط الصورة" value={item.imageUrl} onChange={(e: any) => setArraySectionItem('testimonials', 'items', index, { imageUrl: e.target.value })} />
              </div>
              <Textarea label="نص الرأي" value={item.quote} onChange={(e: any) => setArraySectionItem('testimonials', 'items', index, { quote: e.target.value })} rows={4} />
              <MediaUpload label="رفع صورة صاحب الرأي" currentImage={normalizeMediaUrl(item.imageUrl)} onUpload={(url) => setArraySectionItem('testimonials', 'items', index, { imageUrl: url })} type="avatar" />
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'preview' && <Card>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">قسم المعاينة / الفيديو</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">صورة أو فيديو تعريفي مع زر تشغيل.</p>
          </div>
          <div className="w-full max-w-[220px]">
            <Toggle label="إظهار القسم" checked={Boolean(content.preview.enabled)} onChange={(value: boolean) => setSection('preview', { enabled: value })} />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.preview.title} onChange={(e: any) => setSection('preview', { title: e.target.value })} />
          <Field label="نص الزر" value={content.preview.ctaLabel} onChange={(e: any) => setSection('preview', { ctaLabel: e.target.value })} />
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[1fr,300px]">
          <div className="space-y-4">
            <Textarea label="وصف القسم" value={content.preview.description} onChange={(e: any) => setSection('preview', { description: e.target.value })} rows={4} />
            <Field label="رابط الفيديو" value={content.preview.videoUrl} onChange={(e: any) => setSection('preview', { videoUrl: e.target.value })} placeholder="https://youtube..." />
            <Field label="رابط الصورة" value={content.preview.imageUrl} onChange={(e: any) => setSection('preview', { imageUrl: e.target.value })} placeholder="/uploads/..." />
          </div>
          <MediaUpload label="رفع صورة المعاينة" currentImage={normalizeMediaUrl(content.preview.imageUrl)} onUpload={(url) => setSection('preview', { imageUrl: url })} />
        </div>
      </Card>}

      {activeEditorSection === 'contact-footer' && <Card>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">بيانات التواصل</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">هذا القسم منفصل عن روابط الإعدادات العامة حتى تتحكم في الشكل الظاهر في شاشة الدخول.</p>
          </div>
          <div className="w-full max-w-[220px]">
            <Toggle label="إظهار قسم التواصل" checked={Boolean(content.contact.enabled)} onChange={(value: boolean) => setSection('contact', { enabled: value })} />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="عنوان القسم" value={content.contact.title} onChange={(e: any) => setSection('contact', { title: e.target.value })} />
          <Field label="الوصف" value={content.contact.description} onChange={(e: any) => setSection('contact', { description: e.target.value })} />
          <Field label="الهاتف" value={content.contact.phone} onChange={(e: any) => setSection('contact', { phone: e.target.value })} />
          <Field label="البريد الإلكتروني" value={content.contact.email} onChange={(e: any) => setSection('contact', { email: e.target.value })} />
          <Field label="العنوان" value={content.contact.address} onChange={(e: any) => setSection('contact', { address: e.target.value })} />
          <Field label="واتساب" value={content.contact.whatsapp} onChange={(e: any) => setSection('contact', { whatsapp: e.target.value })} />
          <Field label="فيسبوك" value={content.contact.facebook} onChange={(e: any) => setSection('contact', { facebook: e.target.value })} />
          <Field label="إنستجرام" value={content.contact.instagram} onChange={(e: any) => setSection('contact', { instagram: e.target.value })} />
          <Field label="يوتيوب" value={content.contact.youtube} onChange={(e: any) => setSection('contact', { youtube: e.target.value })} />
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'الهاتف', value: content.contact.phone, icon: Phone },
            { label: 'واتساب', value: content.contact.whatsapp, icon: MessageCircle },
            { label: 'فيسبوك', value: content.contact.facebook, icon: Facebook },
            { label: 'إنستجرام', value: content.contact.instagram, icon: Instagram },
            { label: 'يوتيوب', value: content.contact.youtube, icon: Youtube },
            { label: 'البريد', value: content.contact.email, icon: Mail },
            { label: 'العنوان', value: content.contact.address, icon: Globe },
          ].filter((item) => item.value).map((item) => (
            <div key={item.label} className="rounded-[1.25rem] border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-white"><item.icon size={18} /></div>
              <div className="font-black text-white">{item.label}</div>
              <div className="mt-2 break-words text-xs font-bold leading-6 text-slate-300">{item.value}</div>
            </div>
          ))}
        </div>
      </Card>}

      {activeEditorSection === 'contact-footer' && <Card>
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-white">الفوتر</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">آخر الصفحة: نبذة وروابط سريعة وروابط الصفحات.</p>
          </div>
          <div className="w-full max-w-[220px]">
            <Toggle label="إظهار الفوتر" checked={Boolean(content.footer.enabled)} onChange={(value: boolean) => setSection('footer', { enabled: value })} />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Textarea label="نبذة عن المنصة" value={content.footer.about} onChange={(e: any) => setSection('footer', { about: e.target.value })} rows={4} />
          <Textarea label="حقوق النشر" value={content.footer.copyright} onChange={(e: any) => setSection('footer', { copyright: e.target.value })} rows={4} />
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-black text-white">الروابط السريعة</h4>
            <Button variant="ghost" onClick={() => addArraySectionItem('footer', 'quickLinks', { id: createId('quick-link'), label: 'رابط جديد', href: '#' })}><Plus size={16} className="inline-block ml-1" />إضافة رابط</Button>
          </div>
          {content.footer.quickLinks.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('footer', 'quickLinks', item.id)}>
            <ArrayItemFrame key={item.id} title={item.label || `رابط ${index + 1}`} onMoveUp={() => moveArraySectionItem('footer', 'quickLinks', index, -1)} onMoveDown={() => moveArraySectionItem('footer', 'quickLinks', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.footer.quickLinks.length - 1} onDelete={() => removeArraySectionItem('footer', 'quickLinks', index)} dragProps={arrayItemDragProps('footer', 'quickLinks', item.id)} isDragging={draggingArrayItem?.sectionKey === 'footer' && draggingArrayItem?.itemsKey === 'quickLinks' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="النص" value={item.label} onChange={(e: any) => setArraySectionItem('footer', 'quickLinks', index, { label: e.target.value })} />
                <Field label="الرابط" value={item.href} onChange={(e: any) => setArraySectionItem('footer', 'quickLinks', index, { href: e.target.value })} placeholder="#hero أو /privacy" />
              </div>
            </ArrayItemFrame>
            </div>
          ))}
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-black text-white">روابط الصفحات</h4>
            <Button variant="ghost" onClick={() => addArraySectionItem('footer', 'pageLinks', { id: createId('page-link'), label: 'صفحة جديدة', href: '#' })}><Plus size={16} className="inline-block ml-1" />إضافة صفحة</Button>
          </div>
          {content.footer.pageLinks.map((item: any, index: number) => (
            <div key={item.id} {...arrayItemDropProps('footer', 'pageLinks', item.id)}>
            <ArrayItemFrame key={item.id} title={item.label || `صفحة ${index + 1}`} onMoveUp={() => moveArraySectionItem('footer', 'pageLinks', index, -1)} onMoveDown={() => moveArraySectionItem('footer', 'pageLinks', index, 1)} canMoveUp={index > 0} canMoveDown={index < content.footer.pageLinks.length - 1} onDelete={() => removeArraySectionItem('footer', 'pageLinks', index)} dragProps={arrayItemDragProps('footer', 'pageLinks', item.id)} isDragging={draggingArrayItem?.sectionKey === 'footer' && draggingArrayItem?.itemsKey === 'pageLinks' && draggingArrayItem?.itemId === item.id}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="النص" value={item.label} onChange={(e: any) => setArraySectionItem('footer', 'pageLinks', index, { label: e.target.value })} />
                <Field label="الرابط" value={item.href} onChange={(e: any) => setArraySectionItem('footer', 'pageLinks', index, { href: e.target.value })} />
              </div>
            </ArrayItemFrame>
            </div>
          ))}
        </div>
      </Card>}

      {showPreview ? (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-white/10 px-5 py-4">
            <h3 className="text-xl font-black text-white">معاينة مباشرة</h3>
            <p className="mt-1 text-sm font-bold text-slate-300">دي معاينة فورية قبل ما تحفظ. لو الشكل مناسب اضغط حفظ الصفحة.</p>
          </div>
          <div className="max-h-[85vh] overflow-auto">
            <AlraedLandingPage content={previewContent} onAction={() => undefined} />
          </div>
        </Card>
      ) : null}
    </div>
  );
}
