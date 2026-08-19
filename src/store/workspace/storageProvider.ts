// ============================================================================
// Workspace Storage Provider — Abstracted Persistence Layer
//
// Provides an abstract WorkspaceStorageProvider interface with two concrete
// implementations: IndexedDB (primary, for large payloads) and localStorage
// (fallback for private browsing / quota issues). A factory auto-selects
// the best available provider at runtime.
// ============================================================================

import type { WorkspaceState } from '../../types/workspace';
import { STORAGE_KEY } from '../../types/workspace';

// ---------------------------------------------------------------------------
// Abstract Interface
// ---------------------------------------------------------------------------

export interface WorkspaceStorageProvider {
  load(): Promise<WorkspaceState | null>;
  save(state: WorkspaceState): Promise<void>;
  clear(): Promise<void>;
  readonly backend: 'indexeddb' | 'localStorage';
}

// ---------------------------------------------------------------------------
// IndexedDB Provider (primary)
// ---------------------------------------------------------------------------

const IDB_DB_NAME = 'QuantTerminalWorkspace';
const IDB_STORE_NAME = 'workspace';
const IDB_KEY = 'primary';

class IndexedDBProvider implements WorkspaceStorageProvider {
  readonly backend = 'indexeddb' as const;

  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(IDB_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async load(): Promise<WorkspaceState | null> {
    try {
      const db = await this.openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.get(IDB_KEY);
        req.onsuccess = () => {
          db.close();
          const result = req.result;
          resolve(result && typeof result === 'object' && 'version' in result ? (result as WorkspaceState) : null);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return null;
    }
  }

  async save(state: WorkspaceState): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.put(state, IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve();
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  }

  async clear(): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.delete(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve();
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  }
}

// ---------------------------------------------------------------------------
// LocalStorage Provider (fallback)
// ---------------------------------------------------------------------------

class LocalStorageProvider implements WorkspaceStorageProvider {
  readonly backend = 'localStorage' as const;

  async load(): Promise<WorkspaceState | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'version' in parsed) {
        return parsed as WorkspaceState;
      }
      return null;
    } catch {
      return null;
    }
  }

  async save(state: WorkspaceState): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  async clear(): Promise<void> {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// ---------------------------------------------------------------------------
// Factory — auto-selects best provider
// ---------------------------------------------------------------------------

let cachedProvider: WorkspaceStorageProvider | null = null;

export async function createStorageProvider(): Promise<WorkspaceStorageProvider> {
  if (cachedProvider) return cachedProvider;

  // Probe IndexedDB availability
  if (typeof indexedDB !== 'undefined') {
    try {
      const probe = indexedDB.open('__workspace_probe__', 1);
      probe.onsuccess = () => {
        const db = probe.result;
        db.close();
        try { indexedDB.deleteDatabase('__workspace_probe__'); } catch { /* noop */ }
      };
      cachedProvider = new IndexedDBProvider();
      return cachedProvider;
    } catch {
      // IndexedDB unavailable — fall through
    }
  }

  cachedProvider = new LocalStorageProvider();
  return cachedProvider;
}

/** Synchronous getter for the cached provider (after first async init). */
export function getStorageProvider(): WorkspaceStorageProvider | null {
  return cachedProvider;
}

/** Reset cached provider (for testing). */
export function resetStorageProvider(): void {
  cachedProvider = null;
}
