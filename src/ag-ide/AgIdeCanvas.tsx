import React, { useRef, useEffect } from 'react';
import { useAgIdeStore } from './store/useAgIdeStore';

export const AgIdeCanvas: React.FC = () => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const { activeWorkspace, viewportOffset, zoom } = useAgIdeStore();

 useEffect(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let animId: number;
  let w = window.innerWidth;
  let h = window.innerHeight;

  const resize = () => {
   w = window.innerWidth;
   h = window.innerHeight;
   const dpr = window.devicePixelRatio || 1;
   canvas.width = w * dpr;
   canvas.height = h * dpr;
   ctx.scale(dpr, dpr);
  };

  window.addEventListener('resize', resize);
  resize();

  // Context-specific rendering data
  let tick = 0;
  
  // Stochastic (Particles & Faint Paths)
  const stochParticles = Array.from({ length: 50 }, () => ({
   x: Math.random() * w, y: Math.random() * h,
   vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5
  }));

  // Linear Algebra (Grid)
  const gridSize = 40;

  // Non-Linear (Topography/Contour)
  const contourPoints = Array.from({ length: 15 }, () => ({
   x: Math.random() * w, y: Math.random() * h,
   radius: Math.random() * 200 + 100, phase: Math.random() * Math.PI * 2
  }));

  const render = () => {
   tick++;
   ctx.clearRect(0, 0, w, h);
   ctx.fillStyle = '#0a0b0d';
   ctx.fillRect(0, 0, w, h);

   ctx.save();
   // Apply viewport transformation
   ctx.translate(viewportOffset.x, viewportOffset.y);
   ctx.scale(zoom, zoom);

   // We need to extend the drawing area beyond the viewport due to offset/zoom
   const extW = w / zoom;
   const extH = h / zoom;
   const extX = -viewportOffset.x / zoom;
   const extY = -viewportOffset.y / zoom;

   if (activeWorkspace === 'stochastic') {
    // Render SDE paths faintly
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
    ctx.lineWidth = 1;
    const cx = extX + extW / 2;
    const cy = extY + extH / 2;
    
    ctx.beginPath();
    for(let i = 0; i < 20; i++) {
      let x = cx - 300;
      let y = cy;
      ctx.moveTo(x, y);
      for(let j = 0; j < 100; j++) {
       x += 6;
       y += (Math.random() - 0.5) * 10 * (1 + j * 0.05);
       ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Particles
    ctx.fillStyle = 'rgba(0, 240, 255, 0.2)';
    stochParticles.forEach(p => {
     p.x += p.vx + (Math.random() - 0.5) * 0.2;
     p.y += p.vy + (Math.random() - 0.5) * 0.2;
     
     if(p.x < extX) p.x = extX + extW;
     if(p.x > extX + extW) p.x = extX;
     if(p.y < extY) p.y = extY + extH;
     if(p.y > extY + extH) p.y = extY;

     ctx.beginPath();
     ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
     ctx.fill();
    });

   } else if (activeWorkspace === 'linear-algebra') {
    // Grid lines
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.05)';
    ctx.lineWidth = 1;
    
    const startX = Math.floor(extX / gridSize) * gridSize;
    const startY = Math.floor(extY / gridSize) * gridSize;
    
    ctx.beginPath();
    for (let x = startX; x < extX + extW; x += gridSize) {
     ctx.moveTo(x, extY);
     ctx.lineTo(x, extY + extH);
    }
    for (let y = startY; y < extY + extH; y += gridSize) {
     ctx.moveTo(extX, y);
     ctx.lineTo(extX + extW, y);
    }
    ctx.stroke();

    // Slow rotating eigenvectors in background
    const cx = extX + extW / 2;
    const cy = extY + extH / 2;
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.15)';
    ctx.lineWidth = 2;
    
    [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((angleOffset, i) => {
     const angle = tick * 0.002 + angleOffset;
     const len = 200 + Math.sin(tick * 0.01 + i) * 50;
     ctx.beginPath();
     ctx.moveTo(cx, cy);
     ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
     ctx.stroke();
    });

   } else if (activeWorkspace === 'nonlinear') {
    // Topography contour blobs
    ctx.globalCompositeOperation = 'screen';
    
    contourPoints.forEach((p, i) => {
     const r = p.radius + Math.sin(tick * 0.02 + p.phase) * 20;
     
     // Draw multiple concentric circles for contour effect
     for (let c = 0; c < 3; c++) {
      const rad = r * (1 - c * 0.2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${0.02 + c * 0.01})`;
      ctx.lineWidth = 2;
      ctx.stroke();
     }
    });
    ctx.globalCompositeOperation = 'source-over';
   }

   ctx.restore();

   animId = requestAnimationFrame(render);
  };

  render();

  return () => {
   window.removeEventListener('resize', resize);
   cancelAnimationFrame(animId);
  };
 }, [activeWorkspace, viewportOffset, zoom]);

 return (
  <canvas 
   ref={canvasRef} 
   className="absolute inset-0 pointer-events-none"
   style={{ zIndex: 0 }}
  />
 );
};
