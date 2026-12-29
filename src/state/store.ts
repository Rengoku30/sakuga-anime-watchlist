import type { UserState } from '../types';

const STORAGE_KEY = 'sakuga_anime_v1';

const DEFAULT_STATE: UserState = {
  version: 1,
  theme: 'light',
  queue: [],
  skipped: [],
  ratings: {},
  watched: {},
};

type Listener = (state: UserState) => void;

class Store {
  private state: UserState;
  private listeners = new Set<Listener>();

  constructor() {
    this.state = this.load();
    this.applyTheme(this.state.theme);

    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) {
        this.state = this.load();
        this.applyTheme(this.state.theme);
        this.notify();
      }
    });
  }

  private load(): UserState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) {
        return {
          version: 1,
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          queue: Array.isArray(parsed.queue) ? parsed.queue : [],
          skipped: Array.isArray(parsed.skipped) ? parsed.skipped : [],
          ratings: parsed.ratings && typeof parsed.ratings === 'object' ? parsed.ratings : {},
          watched: parsed.watched && typeof parsed.watched === 'object' ? parsed.watched : {},
        };
      }
    } catch {
      // Ignore corrupt storage
    }
    return { ...DEFAULT_STATE };
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
  }

  private notify() {
    for (const fn of this.listeners) fn(this.state);
  }

  private applyTheme(theme: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
  }

  get(): UserState {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setTheme(theme: 'light' | 'dark') {
    this.state = { ...this.state, theme };
    this.applyTheme(theme);
    this.save();
    this.notify();
  }

  addToQueue(id: string, toTop = false) {
    const filtered = this.state.queue.filter((x) => x !== id);
    const nextQueue = toTop ? [id, ...filtered] : [...filtered, id];
    const nextSkipped = this.state.skipped.filter((x) => x !== id);
    this.state = { ...this.state, queue: nextQueue, skipped: nextSkipped };
    this.save();
    this.notify();
  }

  removeFromQueue(id: string) {
    this.state = {
      ...this.state,
      queue: this.state.queue.filter((x) => x !== id),
    };
    this.save();
    this.notify();
  }

  setQueueOrder(ids: string[]) {
    this.state = { ...this.state, queue: [...ids] };
    this.save();
    this.notify();
  }

  skipAnime(id: string) {
    if (this.state.skipped.includes(id)) return;
    this.state = {
      ...this.state,
      skipped: [...this.state.skipped, id],
    };
    this.save();
    this.notify();
  }

  unskipAnime(id: string) {
    this.state = {
      ...this.state,
      skipped: this.state.skipped.filter((x) => x !== id),
    };
    this.save();
    this.notify();
  }

  resetSkipped() {
    this.state = { ...this.state, skipped: [] };
    this.save();
    this.notify();
  }

  setRating(id: string, stars: number) {
    const next = { ...this.state.ratings };
    if (stars <= 0) delete next[id];
    else next[id] = Math.min(5, Math.max(1, Math.round(stars)));
    this.state = { ...this.state, ratings: next };
    this.save();
    this.notify();
  }

  toggleWatched(id: string) {
    const next = { ...this.state.watched };
    if (next[id]) delete next[id];
    else next[id] = true;
    this.state = { ...this.state, watched: next };
    this.save();
    this.notify();
  }

  exportBackup(): string {
    return JSON.stringify(this.state, null, 2);
  }

  importBackup(rawJson: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Invalid JSON format' };
      }
      const next: UserState = {
        version: 1,
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        queue: Array.isArray(parsed.queue) ? parsed.queue.filter((x: unknown) => typeof x === 'string') : [],
        skipped: Array.isArray(parsed.skipped) ? parsed.skipped.filter((x: unknown) => typeof x === 'string') : [],
        ratings: parsed.ratings && typeof parsed.ratings === 'object' ? parsed.ratings : {},
        watched: parsed.watched && typeof parsed.watched === 'object' ? parsed.watched : {},
      };
      this.state = next;
      this.applyTheme(next.theme);
      this.save();
      this.notify();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse backup file' };
    }
  }
}

export const store = new Store();
