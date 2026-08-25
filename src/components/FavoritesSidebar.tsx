// ============================================================================
// FavoritesSidebar — Persistent, Reorderable Model Bookmarks
//
// A collapsible sidebar displaying favorited models with HTML5 drag-and-drop
// reordering. Pins frequently used models to persistent navigation.
// ============================================================================

import React, { useState, useCallback, useRef } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import {
  Star,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Trash2,
  Cpu,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import { ALL_MODELS } from '../shared/types/newModels';
import { DOMAIN_COLORS } from '../shared/types/newModels';
import type { FinancialDomain } from '../shared/types/newModels';

const MODEL_LOOKUP = new Map(ALL_MODELS.map((m) => [m.id, m]));

interface Props {
  onNavigateToModel: (modelId: string) => void;
}

export const FavoritesSidebar: React.FC<Props> = ({ onNavigateToModel }) => {
  const favorites = useWorkspaceStore((s) => s.favorites.modelIds);
  const reorderFavorites = useWorkspaceStore((s) => s.reorderFavorites);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleFavorite);
  const activeModelId = useTriPanelStore((s) => s.activeModelId);

  const [collapsed, setCollapsed] = useState(false);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const dragIdxRef = useRef<number | null>(null);

  const handleDragStart = useCallback(
    (e: React.DragEvent, idx: number) => {
      dragIdxRef.current = idx;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(idx));
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, idx: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDragOverIdx(idx);
    },
    [],
  );

  const handleDragLeave = useCallback(() => {
    setDragOverIdx(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, dropIdx: number) => {
      e.preventDefault();
      setDragOverIdx(null);
      const dragIdx = dragIdxRef.current;
      dragIdxRef.current = null;
      if (dragIdx === null || dragIdx === dropIdx) return;

      const reordered = [...favorites];
      const [moved] = reordered.splice(dragIdx, 1);
      reordered.splice(dropIdx, 0, moved);
      reorderFavorites(reordered);
    },
    [favorites, reorderFavorites],
  );

  const handleDragEnd = useCallback(() => {
    dragIdxRef.current = null;
    setDragOverIdx(null);
  }, []);

  const handleNavigate = useCallback(
    (modelId: string) => {
      useTriPanelStore.getState().setActiveModel(modelId);
      onNavigateToModel(modelId);
    },
    [onNavigateToModel],
  );

  if (favorites.length === 0 && collapsed) {
    return (
      <div
        className="flex flex-col items-center py-2 border-r border-white/5"
        style={{ background: '#0a0b0d', width: 36 }}
      >
        <button
          onClick={() => setCollapsed(false)}
          className="p-1.5 text-white/20 hover:text-white/40 transition-colors"
          title="Expand favorites"
        >
          <ChevronRight size={12} />
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={false}
      animate={{ width: collapsed ? 36 : 180 }}
      transition={{ duration: 0.15 }}
      className="flex flex-col overflow-hidden border-r border-white/5 shrink-0"
      style={{ background: '#0a0b0d' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-2 border-b border-white/5">
        {!collapsed && (
          <span className="text-[9px] font-mono uppercase tracking-widest text-white/25 pl-1">
            Favorites
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1 text-white/25 hover:text-white/50 transition-colors"
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? <ChevronRight size={10} /> : <ChevronLeft size={10} />}
        </button>
      </div>

      {/* Favorites List */}
      <div className="flex-1 overflow-y-auto py-1">
        {favorites.length === 0 ? (
          !collapsed && (
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <Star size={14} className="text-white/10" />
              <p className="text-[9px] font-mono text-white/20 text-center px-2">
                Star models to pin them here
              </p>
            </div>
          )
        ) : (
          favorites.map((modelId, idx) => {
            const model = MODEL_LOOKUP.get(modelId);
            const domainColor = model
              ? DOMAIN_COLORS[model.domain as FinancialDomain] ?? '#ffffff20'
              : '#ffffff20';
            const isActive = activeModelId === modelId;
            const isDragOver = dragOverIdx === idx;

            return (
              <div
                key={modelId}
                draggable
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                onClick={() => handleNavigate(modelId)}
                className={`group flex items-center gap-1.5 px-2 py-1.5 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-white/[0.05]'
                    : isDragOver
                      ? 'bg-white/[0.03] border-t border-emerald-400/30'
                      : 'hover:bg-white/[0.02]'
                }`}
                style={{
                  borderLeft: isActive ? `2px solid ${domainColor}` : '2px solid transparent',
                }}
              >
                {!collapsed && (
                  <>
                    <GripVertical
                      size={10}
                      className="text-white/10 group-hover:text-white/30 shrink-0 cursor-grab active:cursor-grabbing"
                    />
                    <Cpu
                      size={10}
                      className="shrink-0"
                      style={{ color: domainColor }}
                    />
                    <span className="flex-1 text-[11px] font-mono text-white/60 truncate">
                      {model?.name?.split(' ').slice(0, 2).join(' ') ?? modelId}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(modelId);
                      }}
                      className="p-0.5 text-amber-400/50 hover:text-amber-400 opacity-0 group-hover:opacity-100 transition-all"
                      title="Remove from favorites"
                    >
                      <Trash2 size={9} />
                    </button>
                  </>
                )}
                {collapsed && (
                  <div
                    className="w-1.5 h-1.5 rounded-full mx-auto"
                    style={{ background: domainColor }}
                    title={model?.name ?? modelId}
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
};
