import { useEffect, useRef } from 'react';

export type LiveUpdateMatcher = string | RegExp | ((detail: LiveUpdateDetail) => boolean);

export type LiveUpdateDetail = {
  method?: string;
  path?: string;
  timestamp?: number;
  source?: 'local' | 'server';
  user_id?: number | null;
  notification?: Record<string, any> | null;
  event_key?: string;
};

const LIVE_EVENT_NAME = 'platform-live-update';

type Subscriber = (detail: LiveUpdateDetail) => void;

let sharedEventSource: EventSource | null = null;
let sharedReconnectTimer: number | null = null;
const sharedSubscribers = new Set<Subscriber>();

function buildDetail(detail?: Partial<LiveUpdateDetail>): LiveUpdateDetail {
  return {
    method: detail?.method || 'EVENT',
    path: detail?.path || '',
    timestamp: detail?.timestamp || Date.now(),
    source: detail?.source || 'local',
  };
}

export function emitLocalLiveUpdate(detail?: Partial<LiveUpdateDetail>) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LIVE_EVENT_NAME, { detail: buildDetail({ ...detail, source: 'local' }) }));
}

function normalizePath(path?: string) {
  return String(path || '').split('?')[0].trim();
}

function matchesMatcher(detail: LiveUpdateDetail, matcher: LiveUpdateMatcher) {
  if (typeof matcher === 'function') return !!matcher(detail);
  const path = normalizePath(detail.path);
  if (matcher instanceof RegExp) return matcher.test(path);
  return path === matcher || path.startsWith(`${matcher}/`);
}

function broadcast(detail: LiveUpdateDetail) {
  sharedSubscribers.forEach((subscriber) => subscriber(detail));
}

function ensureSharedEventSource() {
  if (typeof window === 'undefined' || sharedEventSource) return;

  const connect = () => {
    sharedEventSource = new EventSource('/api/live');

    sharedEventSource.onmessage = (event) => {
      try {
        const parsed = event.data ? JSON.parse(event.data) : {};
        broadcast(buildDetail({ ...parsed, source: 'server' }));
      } catch {
        broadcast(buildDetail({ source: 'server' }));
      }
    };

    sharedEventSource.onerror = () => {
      if (sharedEventSource) {
        sharedEventSource.close();
        sharedEventSource = null;
      }
      if (sharedReconnectTimer == null && sharedSubscribers.size > 0) {
        sharedReconnectTimer = window.setTimeout(() => {
          sharedReconnectTimer = null;
          if (sharedSubscribers.size > 0) connect();
        }, 1500);
      }
    };
  };

  connect();
}

function releaseSharedEventSource() {
  if (typeof window === 'undefined' || sharedSubscribers.size > 0) return;
  if (sharedReconnectTimer != null) {
    window.clearTimeout(sharedReconnectTimer);
    sharedReconnectTimer = null;
  }
  if (sharedEventSource) {
    sharedEventSource.close();
    sharedEventSource = null;
  }
}

export function useLiveUpdates(onUpdate: (detail: LiveUpdateDetail) => void, enabled = true, matchers: LiveUpdateMatcher[] = []) {
  const callbackRef = useRef(onUpdate);
  const matchersRef = useRef(matchers);
  const lastDeliveredRef = useRef<{ key: string; timestamp: number } | null>(null);

  useEffect(() => {
    callbackRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    matchersRef.current = matchers;
  }, [matchers]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const shouldDeliver = (detail: LiveUpdateDetail) => {
      const currentMatchers = matchersRef.current || [];
      if (currentMatchers.length > 0 && !currentMatchers.some((matcher) => matchesMatcher(detail, matcher))) {
        return false;
      }

      const normalizedPath = normalizePath(detail.path);
      const eventKey = detail.event_key || detail.notification?.id || '';
      const key = `${String(detail.method || 'EVENT').toUpperCase()}|${normalizedPath}|${eventKey}`;
      const lastDelivered = lastDeliveredRef.current;
      if (lastDelivered && lastDelivered.key === key && Date.now() - lastDelivered.timestamp < 1200) {
        return false;
      }

      lastDeliveredRef.current = { key, timestamp: Date.now() };
      return true;
    };

    const handleWindowEvent = (event: Event) => {
      const customEvent = event as CustomEvent<LiveUpdateDetail>;
      const detail = buildDetail(customEvent.detail);
      if (!shouldDeliver(detail)) return;
      callbackRef.current(detail);
    };

    const handleSharedServerEvent: Subscriber = (detail) => {
      if (!shouldDeliver(detail)) return;
      callbackRef.current(detail);
    };

    window.addEventListener(LIVE_EVENT_NAME, handleWindowEvent as EventListener);
    sharedSubscribers.add(handleSharedServerEvent);
    ensureSharedEventSource();

    return () => {
      window.removeEventListener(LIVE_EVENT_NAME, handleWindowEvent as EventListener);
      sharedSubscribers.delete(handleSharedServerEvent);
      releaseSharedEventSource();
    };
  }, [enabled]);
}
