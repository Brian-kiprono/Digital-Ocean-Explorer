import type { ExplorerProgress, UserSettings } from '../../types/ocean';
import {
  createDefaultProgress,
  createDefaultSettings,
  ExportPayloadSchema,
  ExplorerProgressSchema,
  UserSettingsSchema,
} from '../validation/schemas';

const SETTINGS_STORAGE_KEY = 'doe_user_settings_v1';
const IDB_NAME = 'digital_ocean_explorer_v1';
const IDB_VERSION = 1;
const PROGRESS_STORE = 'explorer_progress';
const PROGRESS_KEY = 'local_guest_progress';

export interface StorageLoadResult<T> {
  data: T;
  recoveredFromCorruption: boolean;
  error?: string;
}

export interface IStorageProvider {
  readonly mode: 'local-indexeddb' | 'cloud-supabase';
  loadProgress(): Promise<StorageLoadResult<ExplorerProgress>>;
  saveProgress(progress: ExplorerProgress): Promise<void>;
  loadSettings(): UserSettings;
  saveSettings(settings: UserSettings): void;
  exportAllData(progress: ExplorerProgress, settings: UserSettings): string;
  parseImportedData(rawJson: string): { progress: ExplorerProgress; settings?: UserSettings };
  clearProgress(): Promise<void>;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROGRESS_STORE)) {
          db.createObjectStore(PROGRESS_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key: string): Promise<unknown> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROGRESS_STORE, 'readonly');
      const store = tx.objectStore(PROGRESS_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROGRESS_STORE, 'readwrite');
      const store = tx.objectStore(PROGRESS_STORE);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    } finally {
      db.close();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PROGRESS_STORE, 'readwrite');
      const store = tx.objectStore(PROGRESS_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

export class LocalIndexedDBStorageProvider implements IStorageProvider {
  readonly mode = 'local-indexeddb' as const;
  private memoryFallback: ExplorerProgress | null = null;

  async loadProgress(): Promise<StorageLoadResult<ExplorerProgress>> {
    try {
      const raw = await idbGet(PROGRESS_KEY);
      if (!raw) {
        if (this.memoryFallback) {
          return { data: this.memoryFallback, recoveredFromCorruption: false };
        }
        return { data: createDefaultProgress(), recoveredFromCorruption: false };
      }

      const parsed = ExplorerProgressSchema.safeParse(raw);
      if (!parsed.success) {
        const fresh = createDefaultProgress();
        await this.saveProgress(fresh);
        return {
          data: fresh,
          recoveredFromCorruption: true,
          error: 'Corrupted local expedition record was safely reset to defaults.',
        };
      }

      return { data: parsed.data, recoveredFromCorruption: false };
    } catch (err) {
      return {
        data: createDefaultProgress(),
        recoveredFromCorruption: true,
        error: err instanceof Error ? err.message : 'Unable to read IndexedDB storage.',
      };
    }
  }

  async saveProgress(progress: ExplorerProgress): Promise<void> {
    const validated = ExplorerProgressSchema.parse(progress);
    this.memoryFallback = validated;
    const saved = await idbSet(PROGRESS_KEY, validated);
    if (!saved && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('doe_progress_fallback_v1', JSON.stringify(validated));
      } catch {
        // Ignore quota errors in restricted environments; memoryFallback still holds data
      }
    }
  }

  loadSettings(): UserSettings {
    const defaults = createDefaultSettings();
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaults;
    }
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const json = JSON.parse(raw);
      const parsed = UserSettingsSchema.safeParse(json);
      if (!parsed.success) {
        window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
        return defaults;
      }
      return parsed.data;
    } catch {
      return defaults;
    }
  }

  saveSettings(settings: UserSettings): void {
    const validated = UserSettingsSchema.parse(settings);
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(validated));
    } catch {
      // Handle storage quota gracefully without crashing
    }
  }

  exportAllData(progress: ExplorerProgress, settings: UserSettings): string {
    const payload = {
      application: 'Digital Ocean Explorer' as const,
      exportedAt: new Date().toISOString(),
      schemaVersion: 1,
      progress,
      settings,
    };
    return JSON.stringify(payload, null, 2);
  }

  parseImportedData(rawJson: string): { progress: ExplorerProgress; settings?: UserSettings } {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawJson);
    } catch {
      throw new Error('The selected file does not contain valid JSON.');
    }

    const result = ExportPayloadSchema.safeParse(parsedJson);
    if (!result.success) {
      throw new Error('Import rejected: file format does not match Digital Ocean Explorer schema.');
    }
    return {
      progress: result.data.progress,
      settings: result.data.settings,
    };
  }

  async clearProgress(): Promise<void> {
    this.memoryFallback = null;
    await idbDelete(PROGRESS_KEY);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('doe_progress_fallback_v1');
      } catch {
        // ignore
      }
    }
  }
}

export const localStorageProvider = new LocalIndexedDBStorageProvider();
