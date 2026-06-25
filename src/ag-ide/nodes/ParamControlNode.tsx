import React from 'react';
import { SpatialNode } from './SpatialNode';
import { useAgIdeStore } from '../store/useAgIdeStore';

interface ParamControlNodeProps {
 id: string;
}

export const ParamControlNode: React.FC<ParamControlNodeProps> = ({ id }) => {
 const { nodes, updateNodePayload, startScrub, endScrub, connections } = useAgIdeStore();
 const node = nodes[id];

 if (!node || node.kind !== 'param') return null;

 const params: Record<string, number> = node.payload.params || {};

 const handleChange = (key: string, val: number) => {
  updateNodePayload(id, { params: { ...params, [key]: val } });
  
  // Simulate updating connected viz nodes immediately for "scrubbing" effect
  const outgoing = connections.filter(c => c.from === id);
  outgoing.forEach(conn => {
    const targetNode = nodes[conn.to];
    if (targetNode && targetNode.kind === 'viz') {
      updateNodePayload(targetNode.id, { lastUpdate: Date.now() });
    }
  });
 };

 const handlePointerDownLabel = (e: React.PointerEvent, key: string) => {
  // Initiate scrubbing if we have a connection to a viz node
  const outgoing = connections.find(c => c.from === id);
  if (outgoing && nodes[outgoing.to]?.kind === 'viz') {
   startScrub(id, key, outgoing.to);
  }
 };

 const handlePointerUpLabel = () => {
  endScrub();
 };

 return (
  <SpatialNode id={id}>
   <div className="flex flex-col gap-3">
    {Object.entries(params).map(([key, value]) => (
     <div key={key} className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
       <span 
        className="text-xs font-bold text-emerald-400 cursor-ew-resize select-none"
        onPointerDown={(e) => handlePointerDownLabel(e, key)}
        onPointerUp={handlePointerUpLabel}
        onPointerCancel={handlePointerUpLabel}
       >
        {key}
       </span>
       <span className="text-xs font-mono text-white/80">{value.toFixed(2)}</span>
      </div>
      <input
       type="range"
       min={0}
       max={key === 'S0' || key === 'K' ? 200 : 1}
       step={key === 'S0' || key === 'K' ? 1 : 0.01}
       value={value}
       onChange={(e) => handleChange(key, parseFloat(e.target.value))}
       className="w-full h-1 appearance-none bg-white/10 rounded cursor-pointer"
       style={{ accentColor: '#DEFF9A' }}
      />
     </div>
    ))}
   </div>
  </SpatialNode>
 );
};
