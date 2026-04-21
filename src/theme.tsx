import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

type ThemeContextValue = {
  theme: ThemeMode;
  resolvedTheme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
};

const THEME_STORAGE_KEY = 'alraed-platform-theme-override';
const PLATFORM_SETTINGS_CACHE_KEY = 'platform-settings-cache';
const PLATFORM_SETTINGS_UPDATED_EVENT = 'platform-settings-updated';
const ThemeContext = createContext<ThemeContextValue | null>(null);

const applyThemeToDocument = (theme: ThemeMode) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('theme-dark', theme === 'dark');
  root.classList.toggle('theme-light', theme === 'light');
  root.style.colorScheme = theme;
};

const getPlatformDefaultTheme = (): ThemeMode => {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem(PLATFORM_SETTINGS_CACHE_KEY);
    if (!raw) return 'dark';
    const parsed = JSON.parse(raw) as { theme_default_mode?: string };
    return parsed?.theme_default_mode === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

const getStoredOverrideTheme = (): ThemeMode | null => {
  if (typeof window === 'undefined') return null;
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : null;
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [platformTheme, setPlatformTheme] = useState<ThemeMode>(() => getPlatformDefaultTheme());
  const [overrideTheme, setOverrideTheme] = useState<ThemeMode | null>(() => getStoredOverrideTheme());

  const resolvedTheme = overrideTheme || platformTheme;

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncPlatformTheme = () => {
      setPlatformTheme(getPlatformDefaultTheme());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setOverrideTheme(getStoredOverrideTheme());
      }
      if (event.key === PLATFORM_SETTINGS_CACHE_KEY) {
        syncPlatformTheme();
      }
    };

    window.addEventListener(PLATFORM_SETTINGS_UPDATED_EVENT, syncPlatformTheme as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PLATFORM_SETTINGS_UPDATED_EVENT, syncPlatformTheme as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setTheme = useCallback((value: ThemeMode) => {
    setOverrideTheme(value);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, value);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setOverrideTheme(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  }, [resolvedTheme]);

  const value = useMemo<ThemeContextValue>(() => ({
    theme: resolvedTheme,
    resolvedTheme,
    setTheme,
    toggleTheme,
  }), [resolvedTheme, setTheme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

export { THEME_STORAGE_KEY };
