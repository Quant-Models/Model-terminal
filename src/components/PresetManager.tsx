// ============================================================================
// PresetManager — Parameter Preset Management Panel
//
// Slide-in panel for creating, browsing, applying, and deleting reusable
// parameter presets. Supports custom tags (asset class, volatility regime,
// macro conditions, date tags) for cross-model preset discovery.
// ============================================================================

import React, { useState, useMemo } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Trash2,
  Play,
  Tag,
  Search,
  Bookmark,
  Filter,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import { ALL_MODELS } from '../shared/types/newModels';
import type { ParameterPreset } from '../types/workspace';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const MODEL_LOOKUP = new Map(ALL_MODELS.map((m) => [m.id, m]));

const BUILTIN_PRESETS: Omit<ParameterPreset, 'id' | 'createdAt'>[] = [
  {
    name: 'Post-Earnings Crash',
    modelId: 'BLACK_SCHOLES',
    parameters: { S: 100, K: 95, T: 0.25, r: 0.05, sigma: 0.65 },
    tags: ['volatility', 'earnings', 'crash'],
    isBuiltIn: true,
  },
  {
    name: 'FOMC Rate Hike',
    modelId: 'BLACK_SCHOLES',
    parameters: { S: 100, K: 100, T: 0.5, r: 0.075, sigma: 0.3 },
    tags: ['macro', 'rates', 'fomc'],
    isBuiltIn: true,
  },
  {
    name: 'Zero-Rates Baseline',
    modelId: 'BLACK_SCHOLES',
    parameters: { S: 100, K: 100, T: 1.0, r: 0.001, sigma: 0.2 },
    tags: ['baseline', 'rates', 'zero-rate'],
    isBuiltIn: true,
  },
  {
    name: 'High Vol Regime',
    modelId: 'HESTON',
    parameters: { S: 100, K: 100, T: 1.0, r: 0.05, v0: 0.09, kappa: 2.0, theta: 0.09, sigma: 0.8, rho: -0.7 },
    tags: ['volatility', 'regime', 'stress'],
    isBuiltIn: true,
  },
  {
    name: 'Calm Market',
    modelId: 'HESTON',
    parameters: { S: 100, K: 100, T: 1.0, r: 0.05, v0: 0.04, kappa: 3.0, theta: 0.04, sigma: 0.3, rho: -0.3 },
    tags: ['volatility', 'regime', 'low-vol'],
    isBuiltIn: true,
  },
  {
    name: 'Smooth Smile',
    modelId: 'SABR',
    parameters: { F: 100, T: 1.0, alpha: 0.25, beta: 0.5, nu: 0.3, rho: -0.3 },
    tags: ['volatility', 'smile', 'sabr'],
    isBuiltIn: true,
  },
];

export const PresetManager: React.FC<Props> = ({ isOpen, onClose }) => {
  const allPresets = useWorkspaceStore((s) => s.parameterPresets);
  const createPreset = useWorkspaceStore((s) => s.createPreset);
  const deletePreset = useWorkspaceStore((s) => s.deletePreset);
  const applyPreset = useWorkspaceStore((s) => s.applyPreset);
  const activeModelId = useTriPanelStore((s) => s.activeModelId);
  const params = useTriPanelStore((s) => s.params);

  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTags, setNewTags] = useState('');
  const [showAllModels, setShowAllModels] = useState(false);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    Object.values(allPresets).forEach((p) => p.tags.forEach((t) => tags.add(t)));
    BUILTIN_PRESETS.forEach((p) => p.tags.forEach((t) => tags.add(t)));
    return Array.from(tags).sort();
  }, [allPresets]);

  const filtered = useMemo(() => {
    const userPresets = Object.values(allPresets);
    const builtins = BUILTIN_PRESETS.map((p, i) => ({
      ...p,
      id: `builtin_${i}`,
      createdAt: new Date().toISOString(),
    }));
    const combined = [...builtins, ...userPresets];

    return combined.filter((p) => {
      if (!showAllModels && activeModelId && p.modelId !== activeModelId) return false;
      if (search) {
        const q = search.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchModel = (MODEL_LOOKUP.get(p.modelId)?.name ?? p.modelId).toLowerCase().includes(q);
        const matchTags = p.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchName && !matchModel && !matchTags) return false;
      }
      if (tagFilter && !p.tags.includes(tagFilter)) return false;
      return true;
    });
  }, [allPresets, activeModelId, search, tagFilter, showAllModels]);

  const handleCreate = () => {
    if (!newName.trim() || !activeModelId) return;
    const tags = newTags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    createPreset(newName.trim(), activeModelId, params, tags);
    setNewName('');
    setNewTags('');
    setIsCreating(false);
  };

  const handleApply = (preset: ParameterPreset) => {
    applyPreset(preset.id);
  };

  const handleDelete = (id: string) => {
    if (id.startsWith('builtin_')) return;
    deletePreset(id);
  };

  const inputCls =
    'w-full px-2 py-1.5 text-xs font-mono bg-white/[0.03] border border-white/5 text-white/80 outline-none focus:border-emerald-400/30 placeholder:text-white/20';
  const btnCls =
    'px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider transition-colors';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md flex flex-col overflow-hidden"
            style={{ background: '#0a0b0d', borderLeft: '1px solid rgba(255,255,255,0.05)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <h2 className="text-xs font-mono uppercase tracking-widest text-white/40">
                Parameter Presets
              </h2>
              <button
                onClick={onClose}
                className="p-1 text-white/40 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Controls */}
            <div className="px-4 py-3 space-y-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 px-2 py-1.5 border border-white/5 bg-white/[0.02]">
                  <Search size={12} className="text-white/30" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search presets..."
                    className="flex-1 bg-transparent text-xs font-mono text-white/80 outline-none placeholder:text-white/20"
                  />
                </div>
                <button
                  onClick={() => setShowAllModels(!showAllModels)}
                  className={`px-2 py-1.5 text-[10px] font-mono border transition-colors ${
                    showAllModels
                      ? 'text-emerald-400 border-emerald-400/20'
                      : 'text-white/30 border-white/5 hover:border-white/10'
                  }`}
                  title={showAllModels ? 'Showing all models' : `Show only ${MODEL_LOOKUP.get(activeModelId ?? '')?.name ?? activeModelId}`}
                >
                  <Filter size={10} />
                </button>
              </div>

              {/* Tag filter */}
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {tagFilter && (
                    <button
                      onClick={() => setTagFilter('')}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/5 transition-colors"
                    >
                      <X size={8} /> {tagFilter}
                    </button>
                  )}
                  {allTags
                    .filter((t) => t !== tagFilter)
                    .slice(0, 12)
                    .map((tag) => (
                      <button
                        key={tag}
                        onClick={() => setTagFilter(tag)}
                        className="px-1.5 py-0.5 text-[9px] font-mono text-white/25 border border-white/5 hover:border-white/15 hover:text-white/40 transition-colors"
                      >
                        {tag}
                      </button>
                    ))}
                </div>
              )}

              {activeModelId && (
                <button
                  onClick={() => setIsCreating(!isCreating)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[11px] font-mono uppercase tracking-wider text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/5 transition-colors"
                >
                  <Plus size={12} /> Save Current Params as Preset
                </button>
              )}
            </div>

            {/* Create Form */}
            <AnimatePresence>
              {isCreating && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-white/5"
                >
                  <div className="px-4 py-3 space-y-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Preset name (e.g., Post-Earnings Crash)"
                      className={inputCls}
                      autoFocus
                    />
                    <input
                      type="text"
                      value={newTags}
                      onChange={(e) => setNewTags(e.target.value)}
                      placeholder="Tags (comma-separated: volatility, macro, rates)"
                      className={inputCls}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleCreate}
                        disabled={!newName.trim()}
                        className={`flex-1 ${btnCls} text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/5 disabled:opacity-30`}
                      >
                        Create
                      </button>
                      <button
                        onClick={() => setIsCreating(false)}
                        className={`${btnCls} text-white/40 border border-white/5 hover:border-white/10`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Preset List */}
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Bookmark size={20} className="text-white/20" />
                  <p className="text-[10px] font-mono text-white/30 uppercase tracking-wider text-center">
                    {search || tagFilter ? 'No matching presets' : 'No presets saved yet'}
                  </p>
                </div>
              ) : (
                filtered.map((preset) => {
                  const isBuiltin = preset.id.startsWith('builtin_');
                  const model = MODEL_LOOKUP.get(preset.modelId);
                  return (
                    <div
                      key={preset.id}
                      className={`group p-3 border transition-colors ${
                        isBuiltin
                          ? 'border-amber-400/10 bg-amber-400/[0.02]'
                          : 'border-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-mono text-white/80 truncate">
                              {preset.name}
                            </p>
                            {isBuiltin && (
                              <span className="text-[8px] font-mono text-amber-400/50 px-1 py-0.5 border border-amber-400/10 uppercase">
                                built-in
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-white/30 mt-0.5">
                            {model?.name ?? preset.modelId}
                          </p>
                          {preset.tags.length > 0 && (
                            <div className="flex items-center gap-1 mt-1.5">
                              <Tag size={8} className="text-white/20" />
                              {preset.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[9px] font-mono text-white/25 px-1 py-0.5 border border-white/5"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {/* Parameter preview */}
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5">
                            {Object.entries(preset.parameters)
                              .slice(0, 4)
                              .map(([k, v]) => (
                                <span
                                  key={k}
                                  className="text-[9px] font-mono text-white/20"
                                >
                                  {k}={typeof v === 'number' ? (v % 1 === 0 ? v : v.toFixed(4)) : String(v)}
                                </span>
                              ))}
                            {Object.keys(preset.parameters).length > 4 && (
                              <span className="text-[9px] font-mono text-white/15">
                                +{Object.keys(preset.parameters).length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleApply(preset)}
                            className="p-1 text-white/30 hover:text-emerald-400 transition-colors"
                            title="Apply preset"
                          >
                            <Play size={12} />
                          </button>
                          {!isBuiltin && (
                            <button
                              onClick={() => handleDelete(preset.id)}
                              className="p-1 text-white/30 hover:text-red-400 transition-colors"
                              title="Delete preset"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
