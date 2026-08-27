// ============================================================================
// Workspace Storage Provider — Abstracted Persistence Layer
//
// Provides an abstract WorkspaceStorageProvider interface with two concrete
// implementations: IndexedDB (primary, for large payloads) and localStorage
// (fallback for private browsing / quota issues). A factory auto-selects
// the best available provider at runtime.
// ============================================================================

import type { WorkspaceState } from '../../types/workspace';
import type { StoredDataset } from '../../types/datasets';
import { STORAGE_KEY } from '../../types/workspace';

// ---------------------------------------------------------------------------
// Workspace Abstract Interface
// ---------------------------------------------------------------------------

export interface WorkspaceStorageProvider {
  load(): Promise<WorkspaceState | null>;
  save(state: WorkspaceState): Promise<void>;
  clear(): Promise<void>;
  readonly backend: 'indexeddb' | 'localStorage';
}

// ---------------------------------------------------------------------------
// Dataset Abstract Interface
// ---------------------------------------------------------------------------

export interface DatasetStorageProvider {
  loadAll(): Promise<StoredDataset[]>;
  saveDataset(dataset: StoredDataset): Promise<void>;
  deleteDataset(id: string): Promise<void>;
  readonly backend: 'indexeddb' | 'localStorage';
}

// ---------------------------------------------------------------------------
// IndexedDB Provider (primary)
// ---------------------------------------------------------------------------

const IDB_DB_NAME = 'QuantTerminalWorkspace';
const IDB_STORE_NAME = 'workspace';
const IDB_DATASET_STORE = 'datasets';
const IDB_KEY = 'primary';

class IndexedDBProvider implements WorkspaceStorageProvider, DatasetStorageProvider {
  readonly backend = 'indexeddb' as const;

  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(IDB_DB_NAME, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
        if (!db.objectStoreNames.contains(IDB_DATASET_STORE)) {
          db.createObjectStore(IDB_DATASET_STORE);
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

  async loadAll(): Promise<StoredDataset[]> {
    try {
      const db = await this.openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_DATASET_STORE, 'readonly');
        const store = tx.objectStore(IDB_DATASET_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          db.close();
          resolve((req.result as StoredDataset[]) ?? []);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return [];
    }
  }

  async saveDataset(dataset: StoredDataset): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_DATASET_STORE, 'readwrite');
      const store = tx.objectStore(IDB_DATASET_STORE);
      const req = store.put(dataset, dataset.id);
      req.onsuccess = () => { db.close(); resolve(); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }

  async deleteDataset(id: string): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_DATASET_STORE, 'readwrite');
      const store = tx.objectStore(IDB_DATASET_STORE);
      const req = store.delete(id);
      req.onsuccess = () => { db.close(); resolve(); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }
}

// ---------------------------------------------------------------------------
// LocalStorage Provider (fallback)
// ---------------------------------------------------------------------------

class LocalStorageProvider implements WorkspaceStorageProvider, DatasetStorageProvider {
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

  async loadAll(): Promise<StoredDataset[]> {
    try {
      const raw = localStorage.getItem(IDB_DATASET_STORE);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async saveDataset(dataset: StoredDataset): Promise<void> {
    const all = await this.loadAll();
    const idx = all.findIndex(d => d.id === dataset.id);
    if (idx >= 0) all[idx] = dataset;
    else all.push(dataset);
    localStorage.setItem(IDB_DATASET_STORE, JSON.stringify(all));
  }

  async deleteDataset(id: string): Promise<void> {
    const all = await this.loadAll();
    localStorage.setItem(IDB_DATASET_STORE, JSON.stringify(all.filter(d => d.id !== id)));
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

// ---------------------------------------------------------------------------
// Dataset Storage Provider — shares same backend selection
// ---------------------------------------------------------------------------

let cachedDatasetProvider: DatasetStorageProvider | null = null;

export async function createDatasetStorageProvider(): Promise<DatasetStorageProvider> {
  if (cachedDatasetProvider) return cachedDatasetProvider;
  const workspace = await createStorageProvider();
  cachedDatasetProvider = workspace as unknown as DatasetStorageProvider;
  return cachedDatasetProvider;
}

export function getDatasetStorageProvider(): DatasetStorageProvider | null {
  return cachedDatasetProvider;
}
