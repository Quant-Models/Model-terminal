import React from 'react';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { getConnectionPoints, generateBezierPath } from '../utils/spatialMath';
import { motion } from 'motion/react';

export const FlowConnections: React.FC = () => {
 const { nodes, connections, zoom, viewportOffset } = useAgIdeStore();

 return (
  <svg 
   className="absolute inset-0 w-full h-full pointer-events-none" 
   style={{ zIndex: 5 }}
  >
   <g transform={`scale(${zoom}) translate(${viewportOffset.x}, ${viewportOffset.y})`}>
    {connections.map(conn => {
     const fromNode = nodes[conn.from];
     const toNode = nodes[conn.to];
     
     if (!fromNode || !toNode) return null;

     const pts = getConnectionPoints(fromNode, toNode);
     const pathD = generateBezierPath(pts.x1, pts.y1, pts.x2, pts.y2);

     // Context color
     let color = '#DEFF9A';
     if (fromNode.workspace === 'stochastic') color = '#00f0ff';
     else if (fromNode.workspace === 'linear-algebra') color = '#a855f7';
     else if (fromNode.workspace === 'nonlinear') color = '#10b981';

     return (
      <g key={conn.id}>
       {/* Background thick path for glow */}
       <path 
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={conn.active ? 4 : 2}
        opacity={conn.active ? 0.3 : 0.05}
        className="transition-all duration-300"
       />
       {/* Foreground crisp path */}
       <path 
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray={conn.active ? "4 4" : "none"}
        opacity={conn.active ? 1 : 0.3}
        className={conn.active ? 'animate-flow' : ''}
       />
       
       {/* Particle flow animation when compiling/active */}
       {conn.active && (
        <motion.circle
         r={3}
         fill="#FFF"
         style={{ boxShadow: `0 0 8px ${color}` }}
        >
         <animateMotion 
          dur="0.8s" 
          repeatCount="indefinite" 
          path={pathD}
         />
        </motion.circle>
       )}
      </g>
     );
    })}
   </g>
   <style>{`
    @keyframes flowDash {
     from { stroke-dashoffset: 16; }
     to { stroke-dashoffset: 0; }
    }
    .animate-flow {
     animation: flowDash 0.5s linear infinite;
    }
   `}</style>
  </svg>
 );
};
