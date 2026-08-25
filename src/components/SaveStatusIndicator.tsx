// ============================================================================
// SaveStatusIndicator — Un-intrusive Workspace Persistence Toast
//
// Displays auto-save status in the bottom-right corner. Uses motion for
// fade-in/out transitions. Follows the dark font-mono aesthetic.
// ============================================================================

import React from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { Cloud, CloudOff, Check, Loader2 } from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';
import type { SaveStatus } from '../types/workspace';

const STATUS_CONFIG: Record<
  SaveStatus,
  { label: string; color: string; icon: React.ReactNode } | null
> = {
  idle: null,
  saving: {
    label: 'Syncing...',
    color: '#f59e0b',
    icon: <Loader2 size={12} className="animate-spin" />,
  },
  saved: {
    label: 'Saved to Local Workspace',
    color: '#10b981',
    icon: <Check size={12} />,
  },
  error: {
    label: 'Save Failed',
    color: '#f43f5e',
    icon: <CloudOff size={12} />,
  },
};

export const SaveStatusIndicator: React.FC = () => {
  const saveStatus = useWorkspaceStore((s) => s.saveStatus);
  const config = STATUS_CONFIG[saveStatus];

  return (
    <AnimatePresence>
      {config && (
        <motion.div
          key={saveStatus}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider pointer-events-none"
          style={{
            background: '#0a0b0d',
            border: `1px solid ${config.color}22`,
            color: config.color,
          }}
        >
          {config.icon}
          <span>{config.label}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
