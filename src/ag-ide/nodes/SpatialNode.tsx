import React, { useRef, useEffect, useState } from 'react';
import { motion, useAnimation } from 'motion/react';
import { useAgIdeStore, SpatialNodeData } from '../store/useAgIdeStore';
import { calculateSnapPosition } from '../utils/spatialMath';

interface SpatialNodeProps {
 id: string;
 children: React.ReactNode;
}

export const SpatialNode: React.FC<SpatialNodeProps> = ({ id, children }) => {
 const { nodes, moveNode, selectNode, zoom } = useAgIdeStore();
 const node = nodes[id];
 const controls = useAnimation();
 const nodeRef = useRef<HTMLDivElement>(null);

 const [isDragging, setIsDragging] = useState(false);
 const dragStartPos = useRef({ x: 0, y: 0 });
 const nodeStartPos = useRef({ x: 0, y: 0 });

 useEffect(() => {
  if (node) {
   controls.set({
    x: node.pos.x,
    y: node.pos.y,
    scale: node.pos.z,
   });
  }
 }, [node?.pos, controls]);

 if (!node) return null;

 const handlePointerDown = (e: React.PointerEvent) => {
  // Only drag on left click and if not interacting with an input
  if (e.button !== 0 || (e.target as HTMLElement).tagName.toLowerCase() === 'input' || (e.target as HTMLElement).tagName.toLowerCase() === 'textarea' || (e.target as HTMLElement).tagName.toLowerCase() === 'button') {
    return;
  }

  e.stopPropagation();
  (e.target as HTMLElement).setPointerCapture(e.pointerId);
  
  setIsDragging(true);
  selectNode(id);
  dragStartPos.current = { x: e.clientX, y: e.clientY };
  nodeStartPos.current = { x: node.pos.x, y: node.pos.y };
 };

 const handlePointerMove = (e: React.PointerEvent) => {
  if (!isDragging) return;

  // Calculate delta, scaled by current zoom
  const dx = (e.clientX - dragStartPos.current.x) / zoom;
  const dy = (e.clientY - dragStartPos.current.y) / zoom;

  let newX = nodeStartPos.current.x + dx;
  let newY = nodeStartPos.current.y + dy;

  // Handle magnetic snap
  const activeNodeData = { ...node, pos: { ...node.pos, x: newX, y: newY } };
  const allNodes = Object.values(nodes);
  const snapPoint = calculateSnapPosition(activeNodeData, allNodes);

  if (snapPoint) {
   newX = snapPoint.x;
   newY = snapPoint.y;
  }

  // Instead of directly moving the node in the store on every frame (which could be slow),
  // we just update the visual representation for smoothness.
  controls.set({ x: newX, y: newY });
  
  // We will commit the move on pointer up to reduce store updates, or throttle it here if connections need live updating.
  // For now, let's update store frequently to keep connections live.
  moveNode(id, { x: newX, y: newY });
 };

 const handlePointerUp = (e: React.PointerEvent) => {
  if (!isDragging) return;
  setIsDragging(false);
  (e.target as HTMLElement).releasePointerCapture(e.pointerId);

  // Commit final position is already handled in moveNode during move.
 };

 // Determine context color
 let borderColor = 'rgba(255, 255, 255, 0.08)';
 let glowColor = 'transparent';
 if (node.selected) {
  if (node.workspace === 'stochastic') {
   borderColor = 'rgba(0, 240, 255, 0.5)';
   glowColor = 'rgba(0, 240, 255, 0.15)';
  } else if (node.workspace === 'linear-algebra') {
   borderColor = 'rgba(168, 85, 247, 0.5)';
   glowColor = 'rgba(168, 85, 247, 0.15)';
  } else {
   borderColor = 'rgba(16, 185, 129, 0.5)';
   glowColor = 'rgba(16, 185, 129, 0.15)';
  }
 }

 return (
  <motion.div
   ref={nodeRef}
   className={`absolute rounded-none overflow-hidden ag-node ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
   style={{
    width: node.width,
    height: node.height,
    background: 'var(--color-ag-node-bg, rgba(11, 15, 25, 0.85))',
    backdropFilter: 'blur(20px)',
    border: `1px solid ${borderColor}`,
    boxShadow: `0 8px 32px rgba(0, 0, 0, 0.5), 0 0 20px ${glowColor}`,
    transformOrigin: 'top left',
    zIndex: node.selected ? 100 : 10,
    touchAction: 'none'
   }}
   animate={controls}
   onPointerDown={handlePointerDown}
   onPointerMove={handlePointerMove}
   onPointerUp={handlePointerUp}
   onPointerCancel={handlePointerUp}
   onClick={(e) => { e.stopPropagation(); selectNode(id); }}
  >
   {/* Node Header */}
   <div className="h-6 bg-white/5 border-b border-white/10 flex items-center px-2 pointer-events-none">
     <span className="text-[10px] font-mono text-white/50 truncate w-full tracking-wider uppercase">
       {node.label}
     </span>
   </div>
   
   {/* Node Content */}
   <div className="p-3 w-full h-[calc(100%-1.5rem)] overflow-y-auto custom-scrollbar">
    {children}
   </div>
  </motion.div>
 );
};
