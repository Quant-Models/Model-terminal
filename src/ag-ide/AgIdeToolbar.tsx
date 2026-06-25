import React from 'react';
import { useAgIdeStore, WorkspaceContext } from './store/useAgIdeStore';
import { Sigma, Grid3X3, Box, ArrowLeft, ZoomIn, ZoomOut, Activity, Plus } from 'lucide-react';

interface AgIdeToolbarProps {
 onBack: () => void;
 onAddCodeNode: () => void;
 onAddParamNode: () => void;
 onAddVizNode: () => void;
 onAddMatrixNode: () => void;
}

export const AgIdeToolbar: React.FC<AgIdeToolbarProps> = ({ 
 onBack, 
 onAddCodeNode,
 onAddParamNode,
 onAddVizNode,
 onAddMatrixNode
}) => {
 const { activeWorkspace, setActiveWorkspace, toggleMemoryTopography, zoom, setZoom, triggerCompile, nodes } = useAgIdeStore();

 const handleWorkspaceChange = (ws: WorkspaceContext) => {
  setActiveWorkspace(ws);
 };

 const handleCompileAll = () => {
  Object.values(nodes).filter(n => n.kind === 'code').forEach(n => triggerCompile(n.id));
 };

 return (
  <div className="absolute top-4 left-4 right-4 h-14 bg-black/60 border border-white/10 rounded-none flex items-center justify-between px-4 z-40 ">
   
   {/* Left section: Back & Context Switcher */}
   <div className="flex items-center gap-4">
    <button 
     onClick={onBack}
     className="flex items-center gap-1.5 text-xs font-bold text-white/40 hover:text-white uppercase tracking-wider transition-colors border-r border-white/10 pr-4"
    >
     <ArrowLeft size={14} />
     Terminal
    </button>

    <div className="flex bg-white/5 rounded-none p-1 border border-white/5">
     <button
      onClick={() => handleWorkspaceChange('stochastic')}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-wider transition-all ${activeWorkspace === 'stochastic' ? 'bg-[#00f0ff]/20 text-cyan-400' : 'text-white/40 hover:text-white'}`}
     >
      <Sigma size={12} /> Stochastic
     </button>
     <button
      onClick={() => handleWorkspaceChange('linear-algebra')}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-wider transition-all ${activeWorkspace === 'linear-algebra' ? 'bg-[#a855f7]/20 text-[#a855f7]' : 'text-white/40 hover:text-white'}`}
     >
      <Grid3X3 size={12} /> Tensor
     </button>
     <button
      onClick={() => handleWorkspaceChange('nonlinear')}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-wider transition-all ${activeWorkspace === 'nonlinear' ? 'bg-[#10b981]/20 text-[#10b981]' : 'text-white/40 hover:text-white'}`}
     >
      <Box size={12} /> Non-Linear
     </button>
    </div>
   </div>

   {/* Center: Add Nodes Palette */}
   <div className="flex items-center gap-2">
     <span className="text-[10px] font-mono text-white/40 mr-2 uppercase">Nodes</span>
     <button onClick={onAddCodeNode} className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-none text-white/70 hover:text-white transition-colors" title="Add Code Block"><Plus size={14} /></button>
     <button onClick={onAddParamNode} className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-none text-white/70 hover:text-white transition-colors text-[10px] font-mono font-bold" title="Add Parameters">P</button>
     <button onClick={onAddVizNode} className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-none text-white/70 hover:text-white transition-colors text-[10px] font-mono font-bold" title="Add Visualization">V</button>
     <button onClick={onAddMatrixNode} className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-none text-white/70 hover:text-white transition-colors text-[10px] font-mono font-bold" title="Add Matrix">M</button>
   </div>

   {/* Right section: HUD & Controls */}
   <div className="flex items-center gap-4">
    
    <div className="flex items-center gap-2 border-r border-white/10 pr-4">
      <button onClick={() => setZoom(zoom - 0.1)} className="text-white/40 hover:text-white"><ZoomOut size={14} /></button>
      <span className="text-[10px] font-mono text-white/40 w-8 text-center">{Math.round(zoom * 100)}%</span>
      <button onClick={() => setZoom(zoom + 0.1)} className="text-white/40 hover:text-white"><ZoomIn size={14} /></button>
    </div>

    <button 
     onClick={toggleMemoryTopography}
     className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-none text-[10px] font-bold text-white/40 uppercase tracking-wider transition-colors"
    >
     <Activity size={14} className="text-[#f59e0b]" />
     Topography
    </button>

    <button 
     onClick={handleCompileAll}
     className="flex items-center gap-2 px-4 py-1.5 rounded-none text-xs font-bold text-[#0a0b0d] uppercase tracking-wider transition-transform hover:scale-105 active:scale-95"
     style={{ background: 'linear-gradient(135deg, #DEFF9A, #10b981)', boxShadow: "none" }}
    >
     Inject All
    </button>

   </div>
  </div>
 );
};
