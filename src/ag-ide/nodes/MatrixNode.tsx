import React from 'react';
import { SpatialNode } from './SpatialNode';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { isOverlapping } from '../utils/spatialMath';

interface MatrixNodeProps {
 id: string;
}

export const MatrixNode: React.FC<MatrixNodeProps> = ({ id }) => {
 const { nodes } = useAgIdeStore();
 const node = nodes[id];

 if (!node || node.kind !== 'matrix') return null;

 const data: number[][] = node.payload.data || [[1, 0], [0, 1]];
 const rows = data.length;
 const cols = data[0]?.length || 0;

 // Render a heatmap grid
 return (
  <SpatialNode id={id}>
   <div className="flex flex-col h-full gap-2">
    <div className="text-[10px] font-mono text-[#a855f7] tracking-widest text-center">
     {rows} × {cols} TENSOR
    </div>
    <div 
     className="flex-1 grid gap-0.5 p-1 bg-black/40 rounded border border-white/10"
     style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`
     }}
    >
     {data.map((row, rIdx) => 
      row.map((val, cIdx) => {
       // Normalize for color (assume values between -1 and 1 for simple visual)
       const norm = Math.max(-1, Math.min(1, val));
       const hue = norm > 0 ? 150 : 280; // Green for positive, Purple for negative
       const alpha = Math.abs(norm) * 0.8 + 0.2;
       
       return (
        <div 
         key={`${rIdx}-${cIdx}`}
         className="flex items-center justify-center text-[9px] font-mono rounded-sm transition-colors cursor-crosshair hover:border hover:border-white/50"
         style={{
          backgroundColor: `hsla(${hue}, 70%, 50%, ${alpha})`,
          color: alpha > 0.5 ? '#fff' : 'rgba(255,255,255,0.5)'
         }}
        >
         {val.toFixed(1)}
        </div>
       );
      })
     )}
    </div>
   </div>
  </SpatialNode>
 );
};
