import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { getTabFromPath, getAuthModeFromPath } from '../routes';
import { canAccessTab } from '../app-utils';

export type AuthMode = 'none' | 'login' | 'register' | 'forgot-password';

export const useStudentActivityTracker = ({ user, token, activeTab, watchingLesson, takingExamId }: any) => {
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

export const useAppState = () => {
  const { user, login, loading, token, apiFetch } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => getTabFromPath(typeof window === 'undefined' ? '/' : window.location.pathname));
  const [authMode, setAuthMode] = useState<AuthMode>(() => getAuthModeFromPath(typeof window === 'undefined' ? '/' : window.location.pathname));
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

  const startExam = useCallback((examId: number | null) => {
    setTakingExamId(examId);
  }, []);

  const handleAuthSuccess = useCallback((newToken: string, newUser: any) => {
    login(newToken, newUser);
    setAuthMode('none');
    setTakingExamId(null);
    setWatchingLesson(null);
    navigateTo(newUser?.role === 'student' ? 'dashboard' : 'admin-stats');
  }, [login, navigateTo]);

  const currentTabAllowed = canAccessTab(user, activeTab);

  return {
    user,
    login,
    loading,
    token,
    apiFetch,
    activeTab,
    authMode,
    isSidebarOpen,
    setIsSidebarOpen,
    takingExamId,
    setTakingExamId,
    watchingLesson,
    setWatchingLesson,
    searchQuery,
    setSearchQuery,
    setAuthMode,
    navigateTo,
    startExam,
    handleAuthSuccess,
    currentTabAllowed,
  };
};
