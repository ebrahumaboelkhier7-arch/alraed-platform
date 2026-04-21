import React, { useState, useEffect } from 'react';
import { Phone, MessageCircle, Facebook, Instagram, Youtube, Mail } from 'lucide-react';
import { useTheme } from '../theme';
import { hasPermission, type StaffPermission } from '../permissions';
import { buildCustomThemeOverrides, findThemePreset, DEFAULT_THEME_PRESET_KEY } from '../theme-presets';
import { useAuth } from '../hooks/useAuth';

export const defaultPlatformSettings = {
  platform_name: 'الدكتور في اللغة العربية',
  platform_tagline: 'رحلة تعليمية حديثة بخلفيات متحركة وتجربة مريحة للعين',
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
  featured_login_course_id: '',
  home_page_content: '',
  theme_preset: DEFAULT_THEME_PRESET_KEY,
  theme_default_mode: 'dark'
};

const hexColorPattern = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const sanitizeHexColor = (value: string, fallback: string) => (hexColorPattern.test(String(value || '').trim()) ? String(value).trim() : fallback);

export const normalizeMediaUrl = (value?: string | null) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  if (raw.startsWith('/')) return raw;
  if (raw.startsWith('uploads/')) return `/${raw}`;
  return raw;
};

export const normalizePlatformImageUrl = (value?: string | null) => normalizeMediaUrl(value || '');

export const normalizeActiveTermMode = (value?: string | null): 'all' | 'term_1' | 'term_2' => (
  value === 'term_1' || value === 'term_2' ? value : 'all'
);

export const normalizeTermScope = (value?: string | null, fallback: 'term_1' | 'term_2' | 'none' = 'term_1', allowNone = false) => {
  if (value === 'term_1' || value === 'term_2') return value;
  if (allowNone && value === 'none') return 'none';
  return fallback;
};

export const getTermLabel = (value?: string | null, allowNone = false) => {
  const term = normalizeTermScope(value, allowNone ? 'none' : 'term_1', allowNone);
  if (term === 'none') return 'بدون ترم';
  return term === 'term_2' ? 'الترم الثاني' : 'الترم الأول';
};

export const isItemVisibleForActiveTerm = (itemTerm?: string | null, activeMode?: string | null, options?: { allowNone?: boolean }) => {
  const mode = normalizeActiveTermMode(activeMode);
  if (mode === 'all') return true;
  const normalizedTerm = normalizeTermScope(itemTerm, options?.allowNone ? 'none' : 'term_1', Boolean(options?.allowNone));
  if (options?.allowNone && normalizedTerm === 'none') return true;
  return normalizedTerm === mode;
};

export const getAvailableTermOptions = (activeMode?: string | null, options?: { includeAll?: boolean; allowNone?: boolean }) => {
  const mode = normalizeActiveTermMode(activeMode);
  const values: Array<{ value: string; label: string }> = [];
  if (options?.includeAll) {
    values.push({ value: '', label: mode === 'all' ? 'كل الترمين' : `الترم النشط: ${getTermLabel(mode)}` });
  }
  if (options?.allowNone) {
    values.push({ value: 'none', label: 'بدون ترم' });
  }
  if (mode === 'all') {
    values.push(...TERM_SCOPE_OPTIONS);
  } else {
    values.push({ value: mode, label: getTermLabel(mode) });
  }
  return values;
};

export const getPlatformIdentityLetters = (value?: string | null) => {
  const source = String(value || '').trim();
  if (!source) return 'من';
  const words = source.split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0]).join('');
  return (letters || Array.from(source).slice(0, 2).join('') || 'من').slice(0, 2);
};

const TERM_SCOPE_OPTIONS = [
  { value: 'term_1', label: 'الترم الأول' },
  { value: 'term_2', label: 'الترم الثاني' }
] as const;

export const getPlatformIdentityMeta = (settings: any) => {
  const platformName = String(settings?.platform_name || defaultPlatformSettings.platform_name || '').trim();
  const ownerName = String(settings?.platform_owner_name || defaultPlatformSettings.platform_owner_name || '').trim();
  const ownerTitle = String(settings?.platform_owner_title || defaultPlatformSettings.platform_owner_title || '').trim();
  const tagline = String(settings?.platform_tagline || defaultPlatformSettings.platform_tagline || '').trim();

  return {
    platformName: platformName || defaultPlatformSettings.platform_name,
    ownerName: ownerName || defaultPlatformSettings.platform_owner_name,
    ownerTitle: ownerTitle || defaultPlatformSettings.platform_owner_title,
    tagline: tagline || defaultPlatformSettings.platform_tagline,
    logoUrl: normalizePlatformImageUrl(settings?.logo_image_url || ''),
    letters: getPlatformIdentityLetters(platformName || ownerName || defaultPlatformSettings.platform_name)
  };
};

export const PlatformIdentityMark = ({ settings, size = 'md', showText = true, className = '' }: { settings: any; size?: 'sm' | 'md' | 'lg'; showText?: boolean; className?: string }) => {
  const identity = getPlatformIdentityMeta(settings);
  const sizeClasses = {
    sm: {
      wrapper: 'gap-2.5',
      badge: 'w-10 h-10 rounded-2xl text-sm',
      title: 'text-sm',
      subtitle: 'text-[11px]',
      meta: 'text-[10px]'
    },
    md: {
      wrapper: 'gap-3',
      badge: 'w-12 h-12 rounded-[1.25rem] text-base',
      title: 'text-lg md:text-xl',
      subtitle: 'text-[11px] md:text-xs',
      meta: 'text-[10px]'
    },
    lg: {
      wrapper: 'gap-4',
      badge: 'w-14 h-14 rounded-[1.5rem] text-lg',
      title: 'text-xl md:text-2xl',
      subtitle: 'text-xs md:text-sm',
      meta: 'text-[11px]'
    }
  } as const;
  const currentSize = sizeClasses[size] || sizeClasses.md;

  return (
    <div className={`flex items-center min-w-0 ${currentSize.wrapper} ${className}`.trim()}>
      <div className={`relative shrink-0 overflow-hidden border border-white/15 bg-white/10 shadow-lg shadow-slate-950/20 ${currentSize.badge}`}>
        {identity.logoUrl ? (
          <img src={identity.logoUrl} alt={identity.platformName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-white font-black"
            style={{ background: 'linear-gradient(135deg, var(--color-primary, #2563eb) 0%, var(--color-secondary, #06b6d4) 100%)' }}
          >
            <span className="relative z-10 tracking-tight">{identity.letters}</span>
            <span className="absolute inset-[3px] rounded-[inherit] border border-white/15" />
          </div>
        )}
        <span className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10 pointer-events-none" />
      </div>

      {showText ? (
        <div className="min-w-0 text-right">
          <h2 className={`font-black text-white leading-tight truncate ${currentSize.title}`}>{identity.platformName}</h2>
          <p className={`font-bold text-slate-200 truncate ${currentSize.subtitle}`}>{identity.ownerName}{identity.ownerTitle ? ` • ${identity.ownerTitle}` : ''}</p>
          <p className={`font-bold text-slate-400 truncate ${currentSize.meta}`}>{identity.tagline}</p>
        </div>
      ) : null}
    </div>
  );
};

const PLATFORM_SETTINGS_CACHE_KEY = 'alraed_platform_settings';
const PLATFORM_SETTINGS_UPDATED_EVENT = 'alraedPlatformSettingsUpdated';

export const cachePlatformSettings = (settings: any) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLATFORM_SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {}
};

export const readCachedPlatformSettings = () => {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(PLATFORM_SETTINGS_CACHE_KEY);
    if (!value) return null;
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export const broadcastPlatformSettings = (settings: any) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PLATFORM_SETTINGS_UPDATED_EVENT, { detail: settings }));
};

export const PLATFORM_SETTINGS_UPDATED_EVENT_NAME = PLATFORM_SETTINGS_UPDATED_EVENT;

export const PLATFORM_CONTACT_LINK_OPTIONS = [
  { key: 'contact_phone', label: 'الهاتف', icon: Phone, placeholder: '+201000000000', href: (value: string) => `tel:${value}` },
  { key: 'contact_whatsapp', label: 'واتساب', icon: MessageCircle, placeholder: 'https://wa.me/201000000000', href: (value: string) => value },
  { key: 'contact_facebook', label: 'فيسبوك', icon: Facebook, placeholder: 'https://facebook.com/', href: (value: string) => value },
  { key: 'contact_instagram', label: 'إنستجرام', icon: Instagram, placeholder: 'https://instagram.com/', href: (value: string) => value },
  { key: 'contact_youtube', label: 'يوتيوب', icon: Youtube, placeholder: 'https://youtube.com/', href: (value: string) => value },
  { key: 'contact_email', label: 'البريد الإلكتروني', icon: Mail, placeholder: 'support@alraed.com', href: (value: string) => `mailto:${value}` },
] as const;

export const PLATFORM_SOCIAL_LINK_OPTIONS = PLATFORM_CONTACT_LINK_OPTIONS.filter((item) => ['contact_whatsapp', 'contact_facebook', 'contact_instagram', 'contact_youtube'].includes(item.key));

export const getPlatformLinks = (settings: any, options: ReadonlyArray<typeof PLATFORM_CONTACT_LINK_OPTIONS[number]> = PLATFORM_CONTACT_LINK_OPTIONS) => options
  .map((item) => {
    const value = String(settings?.[item.key] || '').trim();
    if (!value) return null;
    return { ...item, value, href: item.href(value) };
  })
  .filter(Boolean) as Array<typeof PLATFORM_CONTACT_LINK_OPTIONS[number] & { value: string; href: string }>;

export const PlatformSocialLinks = ({ settings, className = '', iconSize = 18, showLabels = false, limit }: { settings: any; className?: string; iconSize?: number; showLabels?: boolean; limit?: number }) => {
  const links = getPlatformLinks(settings, PLATFORM_SOCIAL_LINK_OPTIONS);
  const visibleLinks = typeof limit === 'number' ? links.slice(0, limit) : links;
  if (visibleLinks.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`.trim()}>
      {visibleLinks.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            aria-label={item.label}
            title={item.label}
            className={`group inline-flex items-center gap-2 rounded-2xl border px-3.5 py-3 transition-all hover:-translate-y-0.5 ${showLabels ? 'min-w-[140px] justify-center sm:justify-start' : ''}`}
            style={{
              background: 'var(--surface-card, rgba(255,255,255,0.06))',
              color: 'var(--text-primary, #fff)',
              borderColor: 'var(--border-color, rgba(255,255,255,0.08))',
              boxShadow: '0 14px 30px var(--shadow-color, rgba(2, 6, 23, 0.18))'
            }}
          >
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-lg transition-transform group-hover:scale-105"
              style={{ background: 'linear-gradient(135deg, var(--color-primary, #2563eb) 0%, var(--color-secondary, #06b6d4) 100%)' }}
            >
              <Icon size={iconSize} />
            </span>
            {showLabels ? (
              <span className="min-w-0 text-right">
                <span className="block text-sm font-black">{item.label}</span>
                <span className="block max-w-[180px] truncate text-[11px] font-bold" style={{ color: 'var(--text-soft, #94a3b8)' }}>{item.value}</span>
              </span>
            ) : null}
          </a>
        );
      })}
    </div>
  );
};

export const usePlatformBranding = (enabled = true) => {
  const { user, apiFetch } = useAuth();
  const [branding, setBranding] = useState<any>(() => ({ ...defaultPlatformSettings, ...(readCachedPlatformSettings() || {}) }));

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const request = user?.role === 'admin' || user?.role === 'supervisor'
      ? apiFetch('/api/platform-settings').then(async (res) => (res && res.ok ? res.json() : null))
      : fetch('/api/public/platform').then((res) => (res.ok ? res.json() : null)).then((data) => data?.settings || null);

    request
      .then((data) => {
        if (!cancelled && data) {
          const nextBranding = { ...defaultPlatformSettings, ...data };
          setBranding(nextBranding);
          cachePlatformSettings(nextBranding);
        }
      })
      .catch(() => {});

    const handleSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail) {
        setBranding((current: any) => ({ ...current, ...detail }));
      }
    };

    window.addEventListener(PLATFORM_SETTINGS_UPDATED_EVENT, handleSettingsUpdated as EventListener);

    return () => {
      cancelled = true;
      window.removeEventListener(PLATFORM_SETTINGS_UPDATED_EVENT, handleSettingsUpdated as EventListener);
    };
  }, [enabled, apiFetch, user?.id, user?.role]);

  return branding;
};

export const useActiveTermMode = (enabled = true) => {
  const branding = usePlatformBranding(enabled);
  return normalizeActiveTermMode(branding?.active_term_mode);
};

export const usePlatformTheme = (settings: any) => {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const primary = sanitizeHexColor(settings?.primary_color || '', defaultPlatformSettings.primary_color);
    const secondary = sanitizeHexColor(settings?.secondary_color || '', defaultPlatformSettings.secondary_color);
    const accent = sanitizeHexColor(settings?.accent_color || '', defaultPlatformSettings.accent_color);
    const backgroundImageUrl = normalizePlatformImageUrl(settings?.background_image_url || '');
    const preset = findThemePreset(settings?.theme_preset || DEFAULT_THEME_PRESET_KEY);
    const appliedTokens = buildCustomThemeOverrides({
      presetKey: preset.key,
      mode: resolvedTheme,
      primary,
      secondary,
      accent,
    });

    root.style.setProperty('--color-primary', primary);
    root.style.setProperty('--color-secondary', secondary);
    root.style.setProperty('--color-accent', accent);

    Object.entries(appliedTokens).forEach(([key, value]) => root.style.setProperty(key, value));

    const layeredBackground = [
      `radial-gradient(circle at 12% 18%, ${primary}3d, transparent 24%)`,
      `radial-gradient(circle at 88% 10%, ${secondary}2e, transparent 24%)`,
      `radial-gradient(circle at 50% 100%, ${accent}26, transparent 30%)`,
      appliedTokens['--page-bg'] || ''
    ].filter(Boolean).join(', ');

    body.style.backgroundImage = backgroundImageUrl
      ? `linear-gradient(${resolvedTheme === 'dark' ? 'rgba(2, 6, 23, 0.72), rgba(2, 6, 23, 0.82)' : 'rgba(255,255,255,0.76), rgba(255,255,255,0.88)'}), url(${backgroundImageUrl}), ${layeredBackground}`
      : layeredBackground;
    body.style.backgroundAttachment = backgroundImageUrl ? 'fixed, fixed, fixed' : 'fixed';
    body.style.backgroundSize = backgroundImageUrl ? 'cover, auto, 140% 140%' : '140% 140%';
    body.style.backgroundPosition = 'center center';

    return () => {
      root.style.removeProperty('--color-primary');
      root.style.removeProperty('--color-secondary');
      root.style.removeProperty('--color-accent');
      Object.keys(appliedTokens).forEach((key) => root.style.removeProperty(key));
      body.style.removeProperty('background-image');
      body.style.removeProperty('background-attachment');
      body.style.removeProperty('background-size');
      body.style.removeProperty('background-position');
    };
  }, [settings, resolvedTheme]);
};

export const usePublicPlatformData = () => {
  const [platformData, setPlatformData] = useState<any>({ settings: defaultPlatformSettings, stats: { studentCount: 0, lessonCount: 0, examCount: 0, courseCount: 0 } });

  useEffect(() => {
    fetch('/api/public/platform')
      .then((res) => res.json())
      .then((data) => {
        if (data) {
          setPlatformData({
            settings: { ...defaultPlatformSettings, ...(data.settings || {}) },
            stats: { studentCount: 0, lessonCount: 0, examCount: 0, courseCount: 0, ...(data.stats || {}) }
          });
        }
      })
      .catch(() => {});
  }, []);

  usePlatformTheme(platformData.settings);

  return platformData;
};

export const usePublicHomepageFeed = () => {
  const [feed, setFeed] = useState<any>({ courses: [], lessons: [], testimonials: [] });

  useEffect(() => {
    fetch('/api/public/homepage-feed')
      .then((res) => res.json())
      .then((data) => {
        if (data) setFeed({
          courses: Array.isArray(data.courses) ? data.courses : [],
          lessons: Array.isArray(data.lessons) ? data.lessons : [],
          testimonials: Array.isArray(data.testimonials) ? data.testimonials : []
        });
      })
      .catch(() => {});
  }, []);

  return feed;
};

export const usePublicTopStudents = () => {
  const [groups, setGroups] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/public/top-students')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setGroups(data);
      })
      .catch(() => {});
  }, []);

  return groups;
};

const tabPermissions: Record<string, any> = {
  'admin-stats': 'reports.view',
  'manage-lessons': 'lessons.view',
  'manage-exams': 'exams.view',
  'exam-reports': 'reports.view',
  'manage-codes': 'codes.view',
  'manage-comments': 'comments.moderate',
  'manage-users': 'students.view',
  'manage-supervisors': 'supervisors.manage',
  'review-exams': 'reviews.manage',
  'broadcast-center': 'notifications.send',
  'settings': 'settings.manage',
  'settings-profile': 'settings.manage',
  'settings-security': 'settings.manage',
  'settings-contact': 'settings.manage',
  'settings-branding': 'settings.manage',
  'settings-certificates': 'settings.manage',
  'settings-terms': 'settings.manage',
  'settings-student-reviews': 'settings.manage',
  'settings-contact-messages': 'messages.view',
  'landing-page-editor': 'settings.manage',
  'landing-page-editor-overview': 'settings.manage',
  'landing-page-editor-identity': 'settings.manage',
  'landing-page-editor-hero': 'settings.manage',
  'landing-page-editor-features': 'settings.manage',
  'landing-page-editor-courses': 'settings.manage',
  'landing-page-editor-lessons': 'settings.manage',
  'landing-page-editor-students': 'settings.manage',
  'landing-page-editor-testimonials': 'settings.manage',
  'landing-page-editor-preview': 'settings.manage',
  'landing-page-editor-contact-footer': 'settings.manage'
};

export const canAccessTab = (user: any, tab: string) => {
  if (!user) return false;
  if (user.role === 'student') return true;
  const permission = tabPermissions[tab];
  if (!permission) return true;
  return hasPermission(user, permission);
};
