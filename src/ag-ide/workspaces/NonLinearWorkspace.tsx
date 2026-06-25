import React, { useEffect } from 'react';
import { useAgIdeStore } from '../store/useAgIdeStore';

export const NonLinearWorkspace: React.FC = () => {
 const { nodes, addNode, addConnection } = useAgIdeStore();

 useEffect(() => {
  const hasNodes = Object.values(nodes).some(n => n.workspace === 'nonlinear');
  if (!hasNodes) {
   const codeId = 'nonlin-code';
   const paramId = 'nonlin-param';
   const vizId = 'nonlin-viz';

   addNode({
    id: codeId,
    kind: 'code',
    workspace: 'nonlinear',
    pos: { x: 100, y: 150, z: 1 },
    width: 380,
    height: 250,
    label: 'Energy Function Manifold',
    selected: false,
    payload: {
     formula: 'E(x,y) = \\sin(x) \\cos(y) + \\frac{1}{2} (x^2 + y^2)',
     code: 'function compute_energy(x, y, params) {\n const { a, b } = params;\n return Math.sin(a*x) * Math.cos(b*y) + 0.5*(x*x + y*y);\n}'
    }
   });

   addNode({
    id: paramId,
    kind: 'param',
    workspace: 'nonlinear',
    pos: { x: 100, y: 450, z: 1 },
    width: 300,
    height: 180,
    label: 'Manifold Constraints',
    selected: false,
    payload: {
     params: { a: 1.0, b: 1.0, lr: 0.01 }
    }
   });

   addNode({
    id: vizId,
    kind: 'viz',
    workspace: 'nonlinear',
    pos: { x: 550, y: 150, z: 1 },
    width: 400,
    height: 400,
    label: 'Gradient Flow Map',
    selected: false,
    payload: { chartType: 'line', lastUpdate: Date.now() } // Will render heat map in real version
   });

   setTimeout(() => {
    addConnection(codeId, vizId);
    addConnection(paramId, vizId);
   }, 100);
  }
 }, [addNode, addConnection, nodes]);

 return null;
};
