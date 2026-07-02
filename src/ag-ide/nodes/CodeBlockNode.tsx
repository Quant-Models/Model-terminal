import React, { useState } from 'react';
import { SpatialNode } from './SpatialNode';
import { BlockMath } from 'react-katex';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { Play } from 'lucide-react';
import { GlowLatency } from '../effects/GlowLatency';

interface CodeBlockNodeProps {
 id: string;
}

export const CodeBlockNode: React.FC<CodeBlockNodeProps> = ({ id }) => {
 const { nodes, updateNodePayload, triggerCompile, finishCompile } = useAgIdeStore();
 const node = nodes[id];

 if (!node || node.kind !== 'code') return null;

 const { formula, code } = node.payload;

 const handleCodeChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
  updateNodePayload(id, { code: e.target.value });
 };

 const handleCompile = () => {
  triggerCompile(id);
  // Simulate compilation
  const latency = Math.random() * 50 + 1; // 1-51ms simulated latency
  setTimeout(() => {
   finishCompile(id, latency, 'done');
   
   // Update any connected visualization nodes with new dummy data to trigger animation
   const { connections, nodes: allNodes, updateNodePayload: updatePayload } = useAgIdeStore.getState();
   const outgoing = connections.filter(c => c.from === id);
   outgoing.forEach(conn => {
     const targetNode = allNodes[conn.to];
     if (targetNode && targetNode.kind === 'viz') {
       updatePayload(targetNode.id, { lastUpdate: Date.now() });
     }
   });
   
  }, latency);
 };

 return (
  <SpatialNode id={id}>
   <div className="flex flex-col h-full gap-3 relative">
    {/* Glow Latency Indicator */}
    <div className="absolute top-0 right-0">
     <GlowLatency nodeId={id} />
    </div>

    {/* Formula Rendering */}
    <div className="flex-shrink-0 bg-black/40 rounded border border-white/5 p-2 overflow-x-auto custom-scrollbar min-h-[40px] flex items-center">
      <div className="[&_.katex-display]:my-0 [&_.katex-display]:inline [&_.katex]:text-sm text-center w-full pillar1-classic-typeset">
         <BlockMath math={formula || '\\text{No formula defined}'} />
      </div>
    </div>

    {/* Code Editor */}
    <textarea
     value={code || ''}
     onChange={handleCodeChange}
     className="flex-1 w-full bg-[#0a0b0d]/50 border border-white/10 rounded-none p-3 text-xs font-mono text-[#e8eaed] focus:outline-none focus:border-[#DEFF9A]/50 resize-none"
     spellCheck={false}
     placeholder="Enter kernel execution code..."
    />

    {/* Compile Button */}
    <button
     onClick={handleCompile}
     className="flex-shrink-0 flex items-center justify-center gap-2 w-full py-2 rounded-none text-xs font-bold uppercase tracking-widest transition-all"
     style={{
      background: 'rgba(222, 255, 154, 0.1)',
      border: '1px solid rgba(222, 255, 154, 0.2)',
      color: '#DEFF9A'
     }}
    >
     <Play size={12} />
     Compile & Inject
    </button>
   </div>
  </SpatialNode>
 );
};
