import React, { useEffect, useRef, useState } from 'react';
import { useAgIdeStore, SpatialNodeData, NodeKind } from './store/useAgIdeStore';
import { AgIdeCanvas } from './AgIdeCanvas';
import { FlowConnections } from './connections/FlowConnections';
import { AgIdeToolbar } from './AgIdeToolbar';
import { SpatialNode } from './nodes/SpatialNode';
import { CodeBlockNode } from './nodes/CodeBlockNode';
import { ParamControlNode } from './nodes/ParamControlNode';
import { VisualizationNode } from './nodes/VisualizationNode';
import { MatrixNode } from './nodes/MatrixNode';
import { MemoryTopography } from './effects/MemoryTopography';
import { StochasticWorkspace } from './workspaces/StochasticWorkspace';
import { LinearAlgebraWorkspace } from './workspaces/LinearAlgebraWorkspace';
import { NonLinearWorkspace } from './workspaces/NonLinearWorkspace';

interface AgIdeProps {
 onBack: () => void;
}

export const AgIde: React.FC<AgIdeProps> = ({ onBack }) => {
 const { 
  nodes, 
  activeWorkspace, 
  zoom, 
  setZoom, 
  viewportOffset, 
  setViewport, 
  selectNode,
  addNode 
 } = useAgIdeStore();
 
 const containerRef = useRef<HTMLDivElement>(null);
 const [isPanning, setIsPanning] = useState(false);
 const panStart = useRef({ x: 0, y: 0 });

 // Handle background click (deselect)
 const handleBackgroundClick = (e: React.MouseEvent) => {
  // Only deselect if clicked directly on background
  if (e.target === containerRef.current) {
   selectNode(null);
  }
 };

 // Handle pan
 const handlePointerDown = (e: React.PointerEvent) => {
  if (e.target === containerRef.current) {
   setIsPanning(true);
   panStart.current = { x: e.clientX - viewportOffset.x, y: e.clientY - viewportOffset.y };
   (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }
 };

 const handlePointerMove = (e: React.PointerEvent) => {
  if (isPanning) {
   setViewport({
    x: e.clientX - panStart.current.x,
    y: e.clientY - panStart.current.y
   });
  }
 };

 const handlePointerUp = (e: React.PointerEvent) => {
  if (isPanning) {
   setIsPanning(false);
   (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  }
 };

 // Handle wheel zoom
 const handleWheel = (e: React.WheelEvent) => {
  // Basic zoom implementation
  if (e.ctrlKey || e.metaKey) {
   e.preventDefault();
   const zoomDelta = e.deltaY > 0 ? -0.05 : 0.05;
   setZoom(zoom + zoomDelta);
  }
 };

 // Add node helpers
 const handleAddNode = (kind: NodeKind) => {
  const id = `${kind}-${Date.now()}`;
  
  // Position at center of current viewport
  const x = (-viewportOffset.x + window.innerWidth / 2) / zoom - 150;
  const y = (-viewportOffset.y + window.innerHeight / 2) / zoom - 100;
  
  const newNode: SpatialNodeData = {
   id,
   kind,
   workspace: activeWorkspace,
   pos: { x, y, z: 1 },
   width: 300,
   height: 200,
   label: `New ${kind} Node`,
   selected: true,
   payload: {}
  };

  if (kind === 'code') {
   newNode.payload = { formula: 'y = mx + c', code: '// Enter code here' };
  } else if (kind === 'param') {
   newNode.payload = { params: { x: 10, y: 20 } };
  } else if (kind === 'viz') {
   newNode.payload = { chartType: 'line', lastUpdate: Date.now() };
  } else if (kind === 'matrix') {
   newNode.payload = { data: [[1, 0], [0, 1]] };
  }

  addNode(newNode);
  selectNode(id);
 };

 // Render correct workspace seeder
 const renderWorkspaceSeeder = () => {
  switch (activeWorkspace) {
   case 'stochastic': return <StochasticWorkspace />;
   case 'linear-algebra': return <LinearAlgebraWorkspace />;
   case 'nonlinear': return <NonLinearWorkspace />;
   default: return null;
  }
 };

 // Render specific node type
 const renderNode = (node: SpatialNodeData) => {
  // Only render nodes for active workspace
  if (node.workspace !== activeWorkspace) return null;

  switch (node.kind) {
   case 'code': return <CodeBlockNode key={node.id} id={node.id} />;
   case 'param': return <ParamControlNode key={node.id} id={node.id} />;
   case 'viz': return <VisualizationNode key={node.id} id={node.id} />;
   case 'matrix': return <MatrixNode key={node.id} id={node.id} />;
   default: return <SpatialNode key={node.id} id={node.id}><div>Unknown Node</div></SpatialNode>;
  }
 };

 return (
  <div className="relative w-full h-screen overflow-hidden bg-[#0a0b0d] text-white select-none font-mono">
   
   {/* Background Canvas (Ambient Effects) */}
   <AgIdeCanvas />

   {/* Workspace Seeders (Logic only) */}
   {renderWorkspaceSeeder()}

   {/* Toolbar */}
   <AgIdeToolbar 
    onBack={onBack} 
    onAddCodeNode={() => handleAddNode('code')}
    onAddParamNode={() => handleAddNode('param')}
    onAddVizNode={() => handleAddNode('viz')}
    onAddMatrixNode={() => handleAddNode('matrix')}
   />

   {/* Spatial Canvas / Node Container */}
   <div 
    ref={containerRef}
    className={`absolute inset-0 z-10 ${isPanning ? 'cursor-grabbing' : 'cursor-default'}`}
    onClick={handleBackgroundClick}
    onPointerDown={handlePointerDown}
    onPointerMove={handlePointerMove}
    onPointerUp={handlePointerUp}
    onPointerCancel={handlePointerUp}
    onWheel={handleWheel}
    style={{ touchAction: 'none' }} // Prevent browser zoom/pan
   >
    <div 
     className="absolute inset-0 pointer-events-none origin-top-left transition-transform duration-75"
     style={{ transform: `scale(${zoom}) translate(${viewportOffset.x}px, ${viewportOffset.y}px)` }}
    >
     {/* We must re-enable pointer events for nodes */}
     <div className="relative w-full h-full pointer-events-auto">
      {Object.values(nodes).map(renderNode)}
     </div>
    </div>

    {/* Connections (SVG Layer) */}
    <FlowConnections />
   </div>

   {/* Overlays */}
   <MemoryTopography />
   
  </div>
 );
};
