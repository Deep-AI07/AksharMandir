import { EventEmitter } from 'events';

export type RealtimeTopic =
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

export const ADMIN_TOPICS: RealtimeTopic[] = [
  'customers',
  'orders',
  'customOrders',
  'inquiries',
  'payments',
  'reviews',
  'products',
  'categories',
  'coupons',
  'content',
  'settings',
  'dashboard',
];

export const PUBLIC_TOPICS: RealtimeTopic[] = [
  'products',
  'categories',
  'content',
  'settings',
];

interface ChangePayload {
  version: number;
  topics: RealtimeTopic[];
}

class RealtimeService {
  private emitter = new EventEmitter();
  private globalVersion = 1;
  private topicVersions: Record<RealtimeTopic, number> = {
    customers: 1,
    orders: 1,
    customOrders: 1,
    inquiries: 1,
    payments: 1,
    reviews: 1,
    products: 1,
    categories: 1,
    coupons: 1,
    content: 1,
    settings: 1,
    dashboard: 1,
  };
  private cache = new Map<string, { data: any; expiresAt: number }>();

  constructor() {
    this.emitter.setMaxListeners(250);
  }

  public notifyChange(...topics: RealtimeTopic[]): void {
    const uniqueTopics = Array.from(new Set(topics));
    if (uniqueTopics.length === 0) return;

    this.globalVersion += 1;
    for (const topic of uniqueTopics) {
      this.topicVersions[topic] = this.globalVersion;
    }

    // Automatically invalidate affected storefront caches
    if (uniqueTopics.some((t) => t === 'content' || t === 'settings')) {
      this.invalidatePrefix('public:content');
      this.invalidatePrefix('public:bootstrap');
    }
    if (uniqueTopics.includes('categories')) {
      this.invalidatePrefix('public:categories');
      this.invalidatePrefix('public:products');
      this.invalidatePrefix('public:bootstrap');
    }
    if (uniqueTopics.includes('products') || uniqueTopics.includes('reviews')) {
      this.invalidatePrefix('public:products');
      this.invalidatePrefix('public:bootstrap');
    }

    this.emitter.emit('change', {
      version: this.globalVersion,
      topics: uniqueTopics,
    } satisfies ChangePayload);
  }

  public getSnapshot(filterTopics?: RealtimeTopic[]): {
    version: number;
    topics: Record<string, number>;
  } {
    if (!filterTopics || filterTopics.length === 0) {
      return {
        version: this.globalVersion,
        topics: { ...this.topicVersions },
      };
    }

    const filtered: Record<string, number> = {};
    let maxVersion = 1;
    for (const t of filterTopics) {
      const v = this.topicVersions[t] || 1;
      filtered[t] = v;
      if (v > maxVersion) maxVersion = v;
    }
    return {
      version: maxVersion,
      topics: filtered,
    };
  }

  public waitForChange(
    sinceVersion: number,
    filterTopics: RealtimeTopic[] = ADMIN_TOPICS,
    timeoutMs = 15000,
    signal?: AbortSignal
  ): Promise<{ version: number; topics: Record<string, number>; changedTopics: RealtimeTopic[] }> {
    const topicSet = new Set<RealtimeTopic>(filterTopics);
    const alreadyChanged = filterTopics.filter((t) => (this.topicVersions[t] || 1) > sinceVersion);

    if (alreadyChanged.length > 0) {
      const snap = this.getSnapshot(filterTopics);
      return Promise.resolve({
        ...snap,
        changedTopics: alreadyChanged,
      });
    }

    return new Promise((resolve) => {
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        this.emitter.off('change', onChange);
        if (signal) {
          signal.removeEventListener('abort', onAbort);
        }
      };

      const finish = (changedTopics: RealtimeTopic[]) => {
        if (settled) return;
        settled = true;
        cleanup();
        const snap = this.getSnapshot(filterTopics);
        resolve({
          ...snap,
          changedTopics,
        });
      };

      const onChange = (payload: ChangePayload) => {
        const matched = payload.topics.filter((t) => topicSet.has(t));
        if (matched.length > 0) {
          finish(matched);
        }
      };

      const onAbort = () => finish([]);

      const timer = setTimeout(() => finish([]), timeoutMs);
      this.emitter.on('change', onChange);
      if (signal) {
        if (signal.aborted) {
          finish([]);
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }

  public getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  public setCached<T>(key: string, data: T, ttlMs = 120_000): void {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }

  public invalidatePrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }
}

export const realtimeService = new RealtimeService();
