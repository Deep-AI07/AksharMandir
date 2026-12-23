import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

export type AdminSyncTopic =
  | 'customers'
  | 'orders'
  | 'customOrders'
  | 'inquiries'
  | 'payments'
  | 'reviews'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'content'
  | 'settings'
  | 'dashboard';

type SyncListener = {
  id: number;
  topics: Set<AdminSyncTopic>;
  callback: () => void;
};

type SyncStatus = 'connected' | 'reconnecting';

class AdminSyncHub {
  private listeners = new Map<number, SyncListener>();
  private statusListeners = new Set<(status: SyncStatus, lastEventAt: number | null) => void>();
  private nextId = 1;
  private isRunning = false;
  private abortController: AbortController | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private currentVersion = 0;
  private topicVersions: Record<string, number> = {};
  private status: SyncStatus = 'connected';
  private lastEventAt: number | null = null;
  private visibilityAttached = false;

  public subscribe(topics: AdminSyncTopic[], callback: () => void): () => void {
    const id = this.nextId++;
    this.listeners.set(id, {
      id,
      topics: new Set(topics),
      callback,
    });
    this.ensureStarted();

    return () => {
      this.listeners.delete(id);
      if (this.listeners.size === 0) {
        this.stop();
      }
    };
  }

  public subscribeStatus(listener: (status: SyncStatus, lastEventAt: number | null) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status, this.lastEventAt);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(status: SyncStatus, eventTime?: number) {
    this.status = status;
    if (eventTime) this.lastEventAt = eventTime;
    for (const listener of this.statusListeners) {
      listener(this.status, this.lastEventAt);
    }
  }

  private notifyTopics(changedTopics: string[]) {
    if (changedTopics.length === 0) return;
    const changedSet = new Set(changedTopics);
    for (const listener of this.listeners.values()) {
      for (const topic of listener.topics) {
        if (changedSet.has(topic)) {
          try {
            listener.callback();
          } catch {
            // Ignore listener errors so hub stays healthy
          }
          break;
        }
      }
    }
  }

  private handleVisibilityOrFocus = () => {
    if (document.visibilityState === 'hidden' || this.listeners.size === 0) return;
    this.checkOnceNow();
  };

  private async checkOnceNow() {
    if (!localStorage.getItem('akshar_auth_token')) return;
    try {
      const res = await api.admin.sync(this.currentVersion, 0);
      if (res?.success && res.data) {
        const nextVersion = Number(res.data.version || 0);
        const topicsMap = res.data.topics || {};
        if (this.currentVersion > 0 && nextVersion > this.currentVersion) {
          const changed = Object.keys(topicsMap).filter(
            (k) => Number(topicsMap[k] || 0) > Number(this.topicVersions[k] || 0)
          );
          this.topicVersions = topicsMap;
          this.currentVersion = nextVersion;
          if (changed.length > 0) {
            this.setStatus('connected', Date.now());
            this.notifyTopics(changed);
          }
        } else {
          this.currentVersion = nextVersion;
          this.topicVersions = topicsMap;
          this.setStatus('connected');
        }
      }
    } catch {
      // Long-poll loop handles backoff
    }
  }

  private ensureStarted() {
    if (!this.visibilityAttached && typeof document !== 'undefined') {
      this.visibilityAttached = true;
      document.addEventListener('visibilitychange', this.handleVisibilityOrFocus);
      window.addEventListener('focus', this.handleVisibilityOrFocus);
    }
    if (this.isRunning) return;
    this.isRunning = true;
    this.loop();
  }

  private stop() {
    this.isRunning = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private async loop() {
    let backoffMs = 1000;

    while (this.isRunning && this.listeners.size > 0) {
      const token = localStorage.getItem('akshar_auth_token');
      if (!token) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }

      const ac = new AbortController();
      this.abortController = ac;

      try {
        const waitMs = this.currentVersion === 0 ? 0 : 15000;
        const res = await api.admin.sync(this.currentVersion, waitMs, ac.signal);

        if (!this.isRunning || this.listeners.size === 0) break;

        backoffMs = 1000;
        if (res?.success && res.data) {
          const nextVersion = Number(res.data.version || 0);
          const topicsMap = res.data.topics || {};
          const explicitChanged: string[] = Array.isArray(res.data.changedTopics) ? res.data.changedTopics : [];

          if (this.currentVersion > 0 && (nextVersion > this.currentVersion || explicitChanged.length > 0)) {
            const changed =
              explicitChanged.length > 0
                ? explicitChanged
                : Object.keys(topicsMap).filter(
                    (k) => Number(topicsMap[k] || 0) > Number(this.topicVersions[k] || 0)
                  );
            this.currentVersion = nextVersion;
            this.topicVersions = topicsMap;
            if (changed.length > 0) {
              this.setStatus('connected', Date.now());
              this.notifyTopics(changed);
            }
          } else {
            this.currentVersion = nextVersion;
            this.topicVersions = topicsMap;
            this.setStatus('connected');
          }
        }
      } catch (err: any) {
        if (ac.signal.aborted || !this.isRunning) break;
        this.setStatus('reconnecting');
        await new Promise((r) => {
          this.reconnectTimer = setTimeout(r, backoffMs);
        });
        backoffMs = Math.min(backoffMs * 2, 10000);
      }
    }
  }
}

const adminSyncHub = new AdminSyncHub();

/**
 * Subscribes an Admin view to real-time updates for specific topics.
 * Calls onRefresh() automatically whenever a matching mutation occurs anywhere in the app.
 */
export function useAdminAutoRefresh(topics: AdminSyncTopic[], onRefresh: () => void | Promise<void>) {
  const callbackRef = useRef(onRefresh);
  callbackRef.current = onRefresh;
  const topicsKey = topics.slice().sort().join(',');

  useEffect(() => {
    const parsedTopics = topicsKey ? (topicsKey.split(',') as AdminSyncTopic[]) : [];
    if (parsedTopics.length === 0) return;

    return adminSyncHub.subscribe(parsedTopics, () => {
      void callbackRef.current();
    });
  }, [topicsKey]);
}

export function useAdminSyncStatus() {
  const [state, setState] = useState<{ status: SyncStatus; lastEventAt: number | null }>({
    status: 'connected',
    lastEventAt: null,
  });

  useEffect(() => {
    return adminSyncHub.subscribeStatus((status, lastEventAt) => {
      setState({ status, lastEventAt });
    });
  }, []);

  return state;
}

/**
 * Lightweight storefront auto-sync: checks zero-DB version endpoint on focus/visibility
 * and periodically (25s) so customer tabs stay fresh without long-polling Render.
 */
export function useStorefrontAutoSync(
  initialVersionRef: React.MutableRefObject<number>,
  onUpdate: () => void | Promise<void>
) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    let active = true;

    const checkVersion = async () => {
      if (!active || document.visibilityState === 'hidden') return;
      try {
        const res = await api.content.sync(initialVersionRef.current, 0);
        if (!active || !res?.success || !res.data) return;
        const serverVersion = Number(res.data.version || 0);
        if (initialVersionRef.current > 0 && serverVersion > initialVersionRef.current) {
          initialVersionRef.current = serverVersion;
          await onUpdateRef.current();
        } else if (serverVersion > 0 && initialVersionRef.current === 0) {
          initialVersionRef.current = serverVersion;
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const interval = setInterval(checkVersion, 25000);
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        void checkVersion();
      }
    };

    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('focus', onFocusOrVisible);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('focus', onFocusOrVisible);
    };
  }, [initialVersionRef]);
}
