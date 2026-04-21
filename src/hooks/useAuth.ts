import { useState, useEffect, useCallback } from 'react';
import { emitLocalLiveUpdate } from './useLiveUpdates';
import type { StaffPermission, StaffRoleSummary } from '../permissions';

export interface User {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  parent_phone?: string;
  role: 'student' | 'admin' | 'supervisor';
  permissions?: StaffPermission[];
  roles?: StaffRoleSummary[];
  grade?: string;
  first_name?: string;
  second_name?: string;
  third_name?: string;
  birth_date?: string;
  governorate?: string;
  study_track?: string;
  avatar?: string | null;
  gender?: 'male' | 'female';
  created_at?: string;
}

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

function readStoredUser(): User | null {
  try {
    const savedUser = localStorage.getItem(USER_KEY);
    return savedUser ? JSON.parse(savedUser) as User : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = readStoredUser();
    if (savedUser && token) {
      setUser(savedUser);
    } else if (!token) {
      localStorage.removeItem(USER_KEY);
      setUser(null);
    }
    setLoading(false);
  }, [token]);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  const updateUser = (updatedData: Partial<User>) => {
    if (user) {
      const newUser = { ...user, ...updatedData };
      localStorage.setItem(USER_KEY, JSON.stringify(newUser));
      setUser(newUser);
    }
  };

  const apiFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const headers: Record<string, string> = {};
    new Headers(options.headers || {}).forEach((value, key) => {
      headers[key] = value;
    });
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, {
      ...options,
      headers,
    });
    if (res.ok && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(options.method || 'GET').toUpperCase())) {
      emitLocalLiveUpdate({ method: String(options.method || 'GET').toUpperCase(), path: url });
    }
    if (res.status === 401) {
      logout();
      window.location.href = '/';
      return null;
    }
    return res;
  }, [token]);

  const fileUpload = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: formData,
    });
    if (res.status === 401) {
      logout();
      window.location.href = '/';
      return null;
    }
    if (res.ok) {
      emitLocalLiveUpdate({ method: 'POST', path: '/api/upload' });
    }
    return res;
  }, [token]);

  const fileUploadAttachment = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload/file', {
      method: 'POST',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: formData,
    });
    if (res.status === 401) {
      logout();
      window.location.href = '/';
      return null;
    }
    if (res.ok) {
      emitLocalLiveUpdate({ method: 'POST', path: '/api/upload/file' });
    }
    return res;
  }, [token]);

  return { user, token, login, logout, updateUser, loading, apiFetch, fileUpload, fileUploadAttachment };
}
