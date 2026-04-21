import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { BookOpen, Video, FileText, User, LogOut, LayoutDashboard, Settings, Key, Trophy, Menu, X, Bell, Play, Search, MessageSquare, CheckCircle, ShieldCheck, ChevronDown, Phone, SunMedium, MoonStar } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getGradeLabel } from '../../utils/grades';
import { useLiveUpdates } from '../../hooks/useLiveUpdates';
import { usePlatformBranding, canAccessTab, PLATFORM_CONTACT_LINK_OPTIONS } from '../../app-utils';
import { PlatformIdentityMark } from '../../app-utils';
import { useTheme } from '../../theme';

type AppShellProps = {
  activeTab: string;
  isSidebarOpen: boolean;
  onMenuClick: () => void;
  onCloseSidebar: () => void;
  onAuthClick: (mode: 'login' | 'register') => void;
  onSearch: (value: string) => void;
  onNavigate: (tab: string) => void;
  children: React.ReactNode;
  searchQuery: string;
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
  if (value.includes('broadcast')) return { icon: Bell, shell: 'from-fuchsia-500/20 via-violet-400/10 to-transparent', iconClass: 'text-fuchsia-200', badge: 'إعلان' };
  if (value.includes('ban') || value.includes('blocked')) return { icon: ShieldCheck, shell: 'from-rose-500/20 via-orange-400/10 to-transparent', iconClass: 'text-rose-200', badge: 'تنبيه' };
  if (value.includes('review') || value.includes('exam')) return { icon: Bell, shell: 'from-amber-500/20 via-yellow-400/10 to-transparent', iconClass: 'text-amber-100', badge: 'نتيجة' };
  if (value.includes('lesson') || value.includes('course') || value.includes('code')) return { icon: MessageSquare, shell: 'from-emerald-500/20 via-teal-400/10 to-transparent', iconClass: 'text-emerald-100', badge: 'تعليم' };
  if (value.includes('support') || value.includes('admin')) return { icon: ShieldCheck, shell: 'from-indigo-500/20 via-sky-400/10 to-transparent', iconClass: 'text-indigo-100', badge: 'إدارة' };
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

const UnauthorizedPanel = ({ title = 'غير مصرح' }: { title?: string }) => (
  <div className="rounded-[2rem] border border-amber-400/20 bg-amber-500/10 p-8 text-center shadow-xl backdrop-blur-xl">
    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-amber-200">
      <ShieldCheck size={28} />
    </div>
    <h3 className="text-2xl font-black text-white">{title}</h3>
    <p className="mt-3 text-sm font-bold leading-7 text-slate-200">ليس لديك صلاحية للوصول إلى هذا القسم. اطلب من الأدمن تعديل الدور أو الصلاحيات الخاصة بك.</p>
  </div>
);

export const AppShell = ({ activeTab, isSidebarOpen, onMenuClick, onCloseSidebar, onAuthClick, onSearch, onNavigate, children, searchQuery }: AppShellProps) => {
  const { user, token, apiFetch } = useAuth();
  const branding = usePlatformBranding(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [messageSummary, setMessageSummary] = useState({ unread_count: 0, unread_conversations: 0 });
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
    <div className="app-shell min-h-screen relative overflow-x-hidden text-slate-100">
      <div className="theme-app-background fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/18 blur-[120px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/15 blur-[120px] rounded-full animate-pulse delay-700"></div>
        <div className="absolute top-[30%] right-[10%] w-[20%] h-[20%] bg-cyan-400/10 blur-[80px] rounded-full animate-bounce duration-[10s]"></div>
      </div>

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
              onChange={(e) => { onSearch(e.target.value); }}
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

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={onCloseSidebar}
        activeTab={activeTab}
        navigateTo={onNavigate}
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
              onChange={(e) => onSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <main className="pt-24 pb-10 px-3 sm:px-4 md:px-6 lg:mr-72">
        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>

      {typeof document !== 'undefined' && toastItems.length > 0 ? createPortal(
        <div className="pointer-events-none fixed right-4 top-24 z-[120] flex w-[min(92vw,24rem)] flex-col gap-3">
          {toastItems.map((item) => (
            <NotificationToastCard key={item.id} item={item} onOpen={navigateNotification} onDismiss={dismissToast} />
          ))}
        </div>,
        document.body
      ) : null}
    </div>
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
              href={links.contact_phone ? `https://wa.me/${String(links.contact_phone).replace(/\D/g, '')}` : '#'} 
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
