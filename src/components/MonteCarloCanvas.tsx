import React, { useRef, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export const MonteCarloCanvas: React.FC = () => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const [isCalculating, setIsCalculating] = useState(true);

 useEffect(() => {
  setIsCalculating(true);
  let cancel = false;

  const canvas = canvasRef.current;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Handle high DPI displays
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  
  ctx.scale(dpr, dpr);
  
  const width = rect.width;
  const height = rect.height;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  // Simulation params
  const S0 = 100;
  const mu = 0.05;
  const sigma = 0.2;
  const dt = 1 / 252; // Daily steps (1 year)
  const steps = 252;
  const numPaths = 250;
  const batchSize = 50;

  // Generate paths (GBM)
  const paths: number[][] = [];
  const finalPrices: number[] = [];

  // Pre-calculate drift and vol parts for efficiency
  const drift = (mu - 0.5 * sigma * sigma) * dt;
  const volScale = sigma * Math.sqrt(dt);

  let pathIdx = 0;

  const generateBatch = () => {
   if (cancel) return;
   const endIdx = Math.min(pathIdx + batchSize, numPaths);
   
   for (; pathIdx < endIdx; pathIdx++) {
     const path = [S0];
     let currentPrice = S0;
     for (let t = 1; t <= steps; t++) {
      // Box-Muller for normal distribution Z ~ N(0,1)
      let u1 = Math.random();
      let u2 = Math.random();
      let z = Math.sqrt(-2.0 * Math.log(u1 + 1e-9)) * Math.cos(2.0 * Math.PI * u2);
      
      currentPrice = currentPrice * Math.exp(drift + volScale * z);
      path.push(currentPrice);
     }
     paths.push(path);
     finalPrices.push(currentPrice);
   }

   if (pathIdx < numPaths) {
     setTimeout(generateBatch, 0); // yield to main thread
   } else {
     renderChart();
     setIsCalculating(false);
   }
  };

  const renderChart = () => {
   if (cancel) return;

  // Expected Mean Path formula: E[S_t] = S0 * exp(mu * t)
  const meanPath: number[] = [];
  for (let t = 0; t <= steps; t++) {
    meanPath.push(S0 * Math.exp(mu * t * dt));
  }

  // Determine Y axis scale
  let minPrice = S0 * 0.5;
  let maxPrice = S0 * 1.5;
  
  // Auto-scale based on percentiles to avoid extreme outliers expanding chart too much
  finalPrices.sort((a,b) => a - b);
  const p01 = finalPrices[Math.floor(numPaths * 0.01)] || minPrice;
  const p99 = finalPrices[Math.floor(numPaths * 0.99)] || maxPrice;
  
  minPrice = Math.min(S0, p01) * 0.95;
  maxPrice = Math.max(S0, p99) * 1.05;

  const priceRange = maxPrice - minPrice;

  // Chart dimensions
  const chartEndX = width * 0.85; // Leave 15% for histogram
  const stepX = chartEndX / steps;

  // Draw Grid lines
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
   const y = (height / 4) * i;
   ctx.moveTo(0, y);
   ctx.lineTo(chartEndX, y);
  }
  ctx.stroke();

  // Draw paths
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.05)';
  
  for (const path of paths) {
    ctx.beginPath();
    ctx.moveTo(0, height - ((path[0] - minPrice) / priceRange) * height);
    for (let t = 1; t <= steps; t++) {
     const x = t * stepX;
     const y = height - ((path[t] - minPrice) / priceRange) * height;
     ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Draw Mean Path
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, height - ((meanPath[0] - minPrice) / priceRange) * height);
  for (let t = 1; t <= steps; t++) {
    const x = t * stepX;
    const y = height - ((meanPath[t] - minPrice) / priceRange) * height;
    ctx.lineTo(x, y);
  }
  ctx.stroke();

  // --- Vertical Probability Density Histogram ---
  const histStartX = chartEndX;
  const histWidth = width - chartEndX;
  
  // Bin prices
  const numBins = 40;
  const bins = new Float32Array(numBins);
  const binHeight = priceRange / numBins;
  
  let maxBinCount = 0;
  for (const p of finalPrices) {
    if (p >= minPrice && p <= maxPrice) {
     const binIdx = Math.floor((p - minPrice) / binHeight);
     const safeIdx = Math.max(0, Math.min(numBins - 1, binIdx));
     bins[safeIdx]++;
     if (bins[safeIdx] > maxBinCount) {
       maxBinCount = bins[safeIdx];
     }
    }
  }

  // Draw Histogram
  ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
  for (let i = 0; i < numBins; i++) {
    if (bins[i] > 0) {
     const barLen = (bins[i] / maxBinCount) * histWidth;
     const barY = height - ((minPrice + (i + 1) * binHeight - minPrice) / priceRange) * height;
     const barH = (binHeight / priceRange) * height;
     
     // Draw rect
     ctx.fillRect(histStartX, barY, barLen, barH * 0.9); // 0.9 for slight gap
    }
  }

  // Draw Histogram Base Line
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#222B3E';
  ctx.beginPath();
  ctx.moveTo(histStartX, 0);
  ctx.lineTo(histStartX, height);
  ctx.stroke();
  };

  generateBatch();

  return () => {
   cancel = true;
  };
 }, []);

 return (
  <div className="w-full h-full relative border border-transparent">
   {isCalculating && (
    <div className="absolute inset-0 bg-[#0a0b0d]/80 z-20 flex flex-col items-center justify-center font-mono">
     <Loader2 className="w-6 h-6 text-[#10B981] animate-spin mb-2" />
     <span className="text-[10px] text-gray-400 uppercase tracking-widest">Calculating Matrix...</span>
    </div>
   )}
   <canvas 
    ref={canvasRef} 
    style={{ width: '100%', height: '100%', opacity: isCalculating ? 0 : 1, transition: 'opacity 0.3s ease-in-out' }}
   />
   {/* Overlay labels */}
   <div className="absolute top-2 left-2 text-[10px] text-gray-500 font-mono pointer-events-none">
     GBM Paths: 250<br/>
     μ: 5.00% / yr<br/>
     σ: 20.0% / yr
   </div>
   <div className="absolute bottom-2 right-4 text-[10px] text-gray-500 font-mono pointer-events-none text-right">
     Final Price<br/>Distribution
   </div>
  </div>
 );
};
