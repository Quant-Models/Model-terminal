import React, { useEffect } from 'react';
import { useAgIdeStore } from '../store/useAgIdeStore';

export const LinearAlgebraWorkspace: React.FC = () => {
 const { nodes, addNode, addConnection } = useAgIdeStore();

 useEffect(() => {
  const hasNodes = Object.values(nodes).some(n => n.workspace === 'linear-algebra');
  if (!hasNodes) {
   const matA = 'linalg-mat-a';
   const matB = 'linalg-mat-b';
   const codeId = 'linalg-code';

   addNode({
    id: matA,
    kind: 'matrix',
    workspace: 'linear-algebra',
    pos: { x: 150, y: 200, z: 1 },
    width: 250,
    height: 250,
    label: 'Covariance Matrix Σ',
    selected: false,
    payload: {
     data: [
      [1.0, 0.4, -0.2, 0.1, 0.3],
      [0.4, 1.0, 0.5, -0.1, 0.2],
      [-0.2, 0.5, 1.0, 0.6, -0.4],
      [0.1, -0.1, 0.6, 1.0, 0.5],
      [0.3, 0.2, -0.4, 0.5, 1.0]
     ]
    }
   });

   addNode({
    id: matB,
    kind: 'matrix',
    workspace: 'linear-algebra',
    pos: { x: 150, y: 500, z: 1 },
    width: 250,
    height: 80,
    label: 'Weights w',
    selected: false,
    payload: {
     data: [[0.2, 0.3, 0.1, 0.25, 0.15]]
    }
   });

   addNode({
    id: codeId,
    kind: 'code',
    workspace: 'linear-algebra',
    pos: { x: 500, y: 200, z: 1 },
    width: 350,
    height: 200,
    label: 'Portfolio Variance',
    selected: false,
    payload: {
     formula: '\\sigma_p^2 = w^T \\Sigma w',
     code: '// BLAS optimized multiplication\nfloat var = sdot(w, sgemv(Sigma, w));\nreturn var;'
    }
   });

   setTimeout(() => {
    addConnection(matA, codeId);
    addConnection(matB, codeId);
   }, 100);
  }
 }, [addNode, addConnection, nodes]);

 return null;
};
