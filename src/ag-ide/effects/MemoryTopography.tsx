import React, { useEffect, useRef } from 'react';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { X } from 'lucide-react';

export const MemoryTopography: React.FC = () => {
 const { showMemoryTopography, toggleMemoryTopography, moduleResources, setModuleResources } = useAgIdeStore();
 const canvasRef = useRef<HTMLCanvasElement>(null);

 // Initialize fake data on mount
 useEffect(() => {
  if (moduleResources.length === 0) {
   const generated = Array.from({ length: 80 }, (_, i) => ({
    id: `mod-${i}`,
    name: `Module ${i}`,
    memoryMb: Math.random() * 500 + 10,
    cpuMs: Math.random() * 100 + 1,
    category: ['Stochastic', 'Pricing', 'Risk', 'Factor', 'ML'][Math.floor(Math.random() * 5)]
   }));
   setModuleResources(generated);
  }
 }, [moduleResources.length, setModuleResources]);

 // Render gravity well
 useEffect(() => {
  if (!showMemoryTopography) return;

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

  let tick = 0;
  
  // Sort modules by CPU (heaviest = closest to center)
  const sorted = [...moduleResources].sort((a, b) => b.cpuMs - a.cpuMs);
  
  // Assign orbit parameters
  const nodes = sorted.map((mod, i) => {
   // Heavier -> smaller orbit radius
   const rank = i / sorted.length; 
   const orbitRadius = 50 + rank * (Math.min(w, h) / 2 - 100);
   const size = Math.sqrt(mod.memoryMb) * 1.5;
   const speed = 0.005 + (1 - rank) * 0.015; // Inner orbits faster
   const startAngle = Math.random() * Math.PI * 2;
   
   let color = '#10b981'; // Green
   if (mod.cpuMs > 80) color = '#f43f5e'; // Rose
   else if (mod.cpuMs > 50) color = '#f59e0b'; // Amber

   return { ...mod, orbitRadius, size, speed, startAngle, color };
  });

  const render = () => {
   tick++;
   ctx.clearRect(0, 0, w, h);
   
   ctx.fillStyle = 'rgba(5, 8, 20, 0.9)';
   ctx.fillRect(0, 0, w, h);

   const cx = w / 2;
   const cy = h / 2;

   // Draw gravity well grid lines
   ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
   ctx.lineWidth = 1;
   for(let r = 50; r < Math.min(w,h)/2; r += 50) {
     ctx.beginPath();
     ctx.arc(cx, cy, r, 0, Math.PI * 2);
     ctx.stroke();
   }

   // Draw nodes
   nodes.forEach(n => {
    const angle = n.startAngle + tick * n.speed;
    const nx = cx + Math.cos(angle) * n.orbitRadius;
    const ny = cy + Math.sin(angle) * n.orbitRadius;

    // Pulse effect for heavy modules
    const pulse = n.cpuMs > 80 ? Math.sin(tick * 0.1) * 3 : 0;
    
    // Glow
    const gradient = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.size + 10 + pulse);
    gradient.addColorStop(0, n.color);
    gradient.addColorStop(1, 'transparent');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(nx, ny, n.size + 10 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(nx, ny, n.size/3, 0, Math.PI * 2);
    ctx.fill();
    
    // Label (only for larger nodes or inner orbits)
    if (n.size > 20 || n.orbitRadius < 150) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = '10px "JetBrains Mono"';
      ctx.fillText(`${n.memoryMb.toFixed(0)}MB`, nx + n.size + 2, ny + 4);
    }
   });

   // Center core
   ctx.fillStyle = '#DEFF9A';
   ctx.shadowColor = '#DEFF9A';
   ctx.shadowBlur = 30;
   ctx.beginPath();
   ctx.arc(cx, cy, 10, 0, Math.PI * 2);
   ctx.fill();
   ctx.shadowBlur = 0;

   animId = requestAnimationFrame(render);
  };

  render();

  return () => {
   window.removeEventListener('resize', resize);
   cancelAnimationFrame(animId);
  };
 }, [showMemoryTopography, moduleResources]);

 if (!showMemoryTopography) return null;

 return (
  <div className="absolute inset-0 z-50 overflow-hidden" style={{ animation: 'fadeIn 0.3s ease-out' }}>
   <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
   
   {/* Overlay UI */}
   <div className="absolute top-20 right-8 w-64 bg-black/60 border border-white/10 rounded-none p-4">
    <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-2">
      <h3 className="text-xs font-bold text-white uppercase tracking-wider">Memory Topography</h3>
      <button onClick={toggleMemoryTopography} className="text-white/50 hover:text-white">
       <X size={14} />
      </button>
    </div>
    <p className="text-[10px] text-white/40 font-mono mb-4">
     Gravity well representation of the 80 compiled execution modules. Central proximity indicates high CPU util; size indicates memory allocation.
    </p>
    <div className="space-y-2">
      <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-none bg-[#10b981]" /><span className="text-xs text-white">Optimal (&lt;50ms)</span></div>
      <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-none bg-[#f59e0b]" /><span className="text-xs text-white">Elevated (50-80ms)</span></div>
      <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-none bg-[#f43f5e]" /><span className="text-xs text-white">Heavy (&gt;80ms)</span></div>
    </div>
   </div>
  </div>
 );
};
