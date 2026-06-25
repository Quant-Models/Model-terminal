import { create } from 'zustand';

export interface AuditEntry {
  id: string;
  userId: string;
  timestamp: number;
  modelId: string;
  action: 'PARAM_CHANGE' | 'MODEL_EXECUTE' | 'EXPORT_DATA' | 'API_CALL' | 'AUTH_EVENT' | 'TIER_CHANGE' | 'CONSENT_UPDATE';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  delta?: Record<string, { from: number | string; to: number | string }>;
  metadata?: Record<string, unknown>;
  ipHash?: string;
  sessionId: string;
}

interface AuditState {
  entries: AuditEntry[];
  isAuditEnabled: boolean;
  encryptionKey: string | null;
  addEntry: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void;
  exportAuditLog: () => AuditEntry[];
  clearAuditLog: () => void;
  setAuditEnabled: (v: boolean) => void;
  rotateEncryptionKey: () => void;
}

function generateEncryptionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const STORAGE_KEY = 'qnt_audit_log';

function loadEntries(): AuditEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { }
  return [];
}

function persistEntries(entries: AuditEntry[]) {
  const recent = entries.slice(-5000);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
}

export const useAuditStore = create<AuditState>((set, get) => ({
  entries: loadEntries(),
  isAuditEnabled: true,
  encryptionKey: generateEncryptionKey(),

  addEntry: (entry) => {
    if (!get().isAuditEnabled) return;
    const newEntry: AuditEntry = {
      ...entry,
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: Date.now(),
    };
    const updated = [...get().entries, newEntry];
    set({ entries: updated });
    persistEntries(updated);
  },

  exportAuditLog: () => {
    return get().entries;
  },

  clearAuditLog: () => {
    set({ entries: [] });
    localStorage.removeItem(STORAGE_KEY);
  },

  setAuditEnabled: (v) => set({ isAuditEnabled: v }),

  rotateEncryptionKey: () => {
    set({ encryptionKey: generateEncryptionKey() });
  },
}));

export function emitParamAudit(
  userId: string,
  modelId: string,
  delta: Record<string, { from: number | string; to: number | string }>,
  sessionId: string,
) {
  useAuditStore.getState().addEntry({
    userId,
    modelId,
    action: 'PARAM_CHANGE',
    severity: 'INFO',
    delta,
    sessionId,
  });
}
