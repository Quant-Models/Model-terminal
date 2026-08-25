import React, { useState, useMemo } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { X, Plus, Copy, Trash2, RotateCcw, Tag, Search, FolderOpen, Check } from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import type { ScenarioConfig } from '../types/workspace';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ScenarioManagerPanel: React.FC<Props> = ({ isOpen, onClose }) => {
  const scenarios = useWorkspaceStore((s) => s.scenarios);
  const activeModelId = useTriPanelStore((s) => s.activeModelId);
  const params = useTriPanelStore((s) => s.params);
  const createScenario = useWorkspaceStore((s) => s.createScenario);
  const updateScenario = useWorkspaceStore((s) => s.updateScenario);
  const deleteScenario = useWorkspaceStore((s) => s.deleteScenario);
  const restoreScenario = useWorkspaceStore((s) => s.restoreScenario);
  const duplicateScenario = useWorkspaceStore((s) => s.duplicateScenario);
  const setActiveScenario = useWorkspaceStore((s) => s.setActiveScenario);
  const activeScenarioId = useWorkspaceStore((s) => s.activeScenarioId);

  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTags, setNewTags] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);

  const filtered = useMemo(() => {
    return Object.values(scenarios).filter((s) => {
      if (!showDeleted && s.deletedAt) return false;
      if (activeModelId && s.modelId !== activeModelId) return false;
      if (search) {
        const q = search.toLowerCase();
        return s.name.toLowerCase().includes(q) || s.tags.some((t) => t.toLowerCase().includes(q));
      }
      return true;
    });
  }, [scenarios, activeModelId, search, showDeleted]);

  const handleCreate = () => {
    if (!newName.trim() || !activeModelId) return;
    const tags = newTags.split(',').map((t) => t.trim()).filter(Boolean);
    createScenario(newName.trim(), activeModelId, params, { tags });
    setNewName('');
    setNewTags('');
    setIsCreating(false);
  };

  const handleLoad = (scenario: ScenarioConfig) => {
    useTriPanelStore.getState().setActiveModel(scenario.modelId);
    useTriPanelStore.getState().setParams(scenario.parameters as Record<string, number>);
    setActiveScenario(scenario.id);
  };

  const handleSaveEdit = (id: string) => {
    if (editName.trim()) updateScenario(id, { name: editName.trim() });
    setEditingId(null);
    setEditName('');
  };

  const inputCls = 'w-full px-2 py-1.5 text-xs font-mono bg-white/[0.03] border border-white/5 text-white/80 outline-none focus:border-emerald-400/30 placeholder:text-white/20';
  const btnCls = 'px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider transition-colors';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/40" onClick={onClose} />
          <motion.div
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md flex flex-col overflow-hidden"
            style={{ background: '#0a0b0d', borderLeft: '1px solid rgba(255,255,255,0.05)' }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <h2 className="text-xs font-mono uppercase tracking-widest text-white/40">Scenarios</h2>
              <button onClick={onClose} className="p-1 text-white/40 hover:text-white transition-colors"><X size={14} /></button>
            </div>

            <div className="px-4 py-3 space-y-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 px-2 py-1.5 border border-white/5 bg-white/[0.02]">
                  <Search size={12} className="text-white/30" />
                  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search scenarios..." className="flex-1 bg-transparent text-xs font-mono text-white/80 outline-none placeholder:text-white/20" />
                </div>
                <button onClick={() => setShowDeleted(!showDeleted)} className={`px-2 py-1.5 text-[10px] font-mono border transition-colors ${showDeleted ? 'text-amber-400 border-amber-400/20' : 'text-white/30 border-white/5 hover:border-white/10'}`}>
                  <RotateCcw size={10} />
                </button>
              </div>
              {activeModelId && (
                <button onClick={() => setIsCreating(!isCreating)} className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[11px] font-mono uppercase tracking-wider text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/5 transition-colors">
                  <Plus size={12} /> Save Current State as Scenario
                </button>
              )}
            </div>

            <AnimatePresence>
              {isCreating && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-b border-white/5">
                  <div className="px-4 py-3 space-y-2">
                    <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Scenario name (e.g., High Vol Regime)" className={inputCls} autoFocus />
                    <input type="text" value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="Tags (comma-separated)" className={inputCls} />
                    <div className="flex gap-2">
                      <button onClick={handleCreate} disabled={!newName.trim()} className={`flex-1 ${btnCls} text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/5 disabled:opacity-30`}>Create</button>
                      <button onClick={() => setIsCreating(false)} className={`${btnCls} text-white/40 border border-white/5 hover:border-white/10`}>Cancel</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <FolderOpen size={20} className="text-white/20" />
                  <p className="text-[10px] font-mono text-white/30 uppercase tracking-wider text-center">
                    {search ? 'No matching scenarios' : 'No scenarios saved yet'}
                  </p>
                </div>
              ) : (
                filtered.map((scenario) => (
                  <div key={scenario.id} className={`group p-3 border transition-colors ${scenario.deletedAt ? 'border-amber-400/10 bg-amber-400/[0.02]' : activeScenarioId === scenario.id ? 'border-emerald-400/20 bg-emerald-400/[0.03]' : 'border-white/5 hover:border-white/10'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {editingId === scenario.id ? (
                          <div className="flex items-center gap-1">
                            <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1 px-1 py-0.5 text-xs font-mono bg-white/[0.05] border border-white/10 text-white outline-none" autoFocus onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(scenario.id); if (e.key === 'Escape') setEditingId(null); }} />
                            <button onClick={() => handleSaveEdit(scenario.id)} className="p-0.5 text-emerald-400"><Check size={12} /></button>
                          </div>
                        ) : (
                          <p className="text-xs font-mono text-white/80 truncate">
                            {scenario.name}
                            {scenario.deletedAt && <span className="ml-2 text-amber-400/60">(deleted)</span>}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono text-white/30">{scenario.modelId}</span>
                          {scenario.tags.length > 0 && (
                            <div className="flex items-center gap-1">
                              <Tag size={8} className="text-white/20" />
                              {scenario.tags.slice(0, 3).map((tag) => (
                                <span key={tag} className="text-[9px] font-mono text-white/25 px-1 py-0.5 border border-white/5">{tag}</span>
                              ))}
                              {scenario.tags.length > 3 && <span className="text-[9px] font-mono text-white/20">+{scenario.tags.length - 3}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {scenario.deletedAt ? (
                          <button onClick={() => restoreScenario(scenario.id)} className="p-1 text-amber-400/60 hover:text-amber-400 transition-colors" title="Restore"><RotateCcw size={12} /></button>
                        ) : (
                          <>
                            <button onClick={() => handleLoad(scenario)} className="p-1 text-white/30 hover:text-emerald-400 transition-colors" title="Load"><FolderOpen size={12} /></button>
                            <button onClick={() => { setEditingId(scenario.id); setEditName(scenario.name); }} className="p-1 text-white/30 hover:text-white transition-colors" title="Rename"><Copy size={12} /></button>
                            <button onClick={() => duplicateScenario(scenario.id)} className="p-1 text-white/30 hover:text-white transition-colors" title="Duplicate"><Copy size={12} /></button>
                            <button onClick={() => deleteScenario(scenario.id)} className="p-1 text-white/30 hover:text-red-400 transition-colors" title="Delete"><Trash2 size={12} /></button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
