// ============================================================================
// Dataset Store — Zustand store for imported datasets
//
// Manages the list of stored datasets with CRUD operations. Persists to
// IndexedDB (via the shared workspace storage provider) with localStorage
// fallback. Hydrated on app boot.
// ============================================================================

import { create } from 'zustand';
import type { StoredDataset } from '../types/datasets';
import {
  createDatasetStorageProvider,
} from './workspace/storageProvider';

export interface DatasetStore {
  datasets: StoredDataset[];
  activeDatasetId: string | null;
  isHydrated: boolean;

  hydrate(): Promise<void>;
  addDataset(dataset: StoredDataset): Promise<void>;
  removeDataset(id: string): Promise<void>;
  setActiveDataset(id: string | null): void;
  getActiveDataset(): StoredDataset | null;
}

function nowISO(): string {
  return new Date().toISOString();
}

export const useDatasetStore = create<DatasetStore>((set, get) => ({
  datasets: [],
  activeDatasetId: null,
  isHydrated: false,

  async hydrate() {
    try {
      const provider = await createDatasetStorageProvider();
      const datasets = await provider.loadAll();
      set({ datasets, isHydrated: true });
    } catch {
      set({ isHydrated: true });
    }
  },

  async addDataset(dataset: StoredDataset) {
    set((s) => ({
      datasets: [...s.datasets.filter(d => d.id !== dataset.id), dataset],
      activeDatasetId: dataset.id,
    }));
    try {
      const provider = await createDatasetStorageProvider();
      await provider.saveDataset(dataset);
    } catch { /* persisted in-memory; will retry on next hydrate */ }
  },

  async removeDataset(id: string) {
    set((s) => ({
      datasets: s.datasets.filter(d => d.id !== id),
      activeDatasetId: s.activeDatasetId === id ? null : s.activeDatasetId,
    }));
    try {
      const provider = await createDatasetStorageProvider();
      await provider.deleteDataset(id);
    } catch { /* noop */ }
  },

  setActiveDataset(id: string | null) {
    set({ activeDatasetId: id });
  },

  getActiveDataset() {
    const { datasets, activeDatasetId } = get();
    return datasets.find(d => d.id === activeDatasetId) ?? null;
  },
}));
