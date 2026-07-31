import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';
import { Sigma, Box, Grid3X3, Cpu, ChevronRight, Zap, Sparkles, ArrowRight } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, ComposedChart, Area, AreaChart, BarChart, Bar, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import type { FinancialDomain } from '../shared/types/models';
import { ComplianceFooter } from './ComplianceFooter';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';


const MATH_SYMBOLS = [
 'âˆ‘', 'âˆ«', 'âˆ‚', 'âˆ‡', 'λ', 'μ', 'σ', 'Ï€', 'θ', 'Ï‰',
 'α', 'β', 'γ', 'δ', 'ε', 'Ï†', 'ψ', 'ρ', 'Ï„', 'ξ',
 'âˆš', 'âˆ', 'âˆž', 'â‰ˆ', 'â‰ ', 'âˆˆ', 'âŠ‚', 'âŠ†', 'âˆª', 'âˆ©',
 'âŠ—', 'âŠ•', 'âˆ§', 'âˆ¨', 'âˆ€', 'âˆƒ', 'â„•', 'â„', 'â„‚', 'â„š',
];

const fmt = (s: string) => s.replace(/\\\\/g, '\\');

const PDE_STREAMS = [
 'dS_t = μS_t dt + σS_t dW_t',
 'âˆ‚V/âˆ‚t + ½σ²S²âˆ‚²V/âˆ‚S² + rSâˆ‚V/âˆ‚S - rV = 0',
 'dX_t = θ(μ - X_t)dt + σdW_t',
 'C(S,t) = SN(dâ‚) - Ke^{-rt}N(dâ‚‚)',
 'σ²_t = Ï‰ + αε²_{t-1} + βσ²_{t-1}',
 'âˆ‚u/âˆ‚t + (u·âˆ‡)u = -âˆ‡p/ρ + νâˆ‡²u',
 'dS_t = μdt + σdW_t + J_t dN_t',
 'y(Ï„) = βâ‚€ + βâ‚(1-e^{-λÏ„})/(λÏ„)',
 'VaR_α = -inf{x: P(L â‰¤ x) â‰¥ α}',
 'CoVaR^{j|i}_q = β^{j|i}(VaR^i_q - VaR^iâ‚…â‚€)',
];

interface TooltipEntry {
 symbol: string;
 label: string;
}

const TOOLTIPS: Record<string, TooltipEntry> = {
 S0: { symbol: 'Sâ‚€', label: 'Initial asset price' },
 K: { symbol: 'K', label: 'Strike price' },
 T: { symbol: 'T', label: 'Time to maturity' },
 r: { symbol: 'r', label: 'Risk-free rate' },
 sigma: { symbol: 'σ', label: 'Volatility' },
 mu: { symbol: 'μ', label: 'Drift coefficient' },
 theta: { symbol: 'θ', label: 'Long-term mean' },
 kappa: { symbol: 'κ', label: 'Mean reversion speed' },
 beta: { symbol: 'β', label: 'Systematic risk coefficient' },
 rho: { symbol: 'ρ', label: 'Correlation coefficient' },
 lambda: { symbol: 'λ', label: 'Jump intensity / decay' },
 alpha: { symbol: 'α', label: 'Confidence level / intercept' },
 omega: { symbol: 'Ï‰', label: 'GARCH constant term' },
 Rm: { symbol: 'E(R_m)', label: 'Expected market return' },
};

interface MathParam {
 key: string;
 value: number | string;
}

interface ModelCardData {
 id: string;
 name: string;
 formula: string;
 params: MathParam[];
}

interface ArchSection {
 id: string;
 label: string;
 icon: React.ComponentType<{ size?: number }>;
 color: string;
 models: ModelCardData[];
}

const ARCH_SECTIONS: ArchSection[] = [
 {
 id: 'stochastic',
 label: 'STOCHASTIC & DIFFERENTIAL CORE',
 icon: Sigma,
 color: '#06b6d4',
 models: [
   {
   id: 'BLACK_SCHOLES',
   name: 'Black-Scholes-Merton',
   formula: 'C(S,t) = SN(d_1) - Ke^{-rt}N(d_2), \\quad d_{1,2} = \\frac{\\ln(S/K) + (r \\pm \\sigma^2/2)t}{\\sigma\\sqrt{t}}',
   params: [{ key: 'S0', value: 100 }, { key: 'K', value: 100 }, { key: 'T', value: 0.25 }, { key: 'r', value: 0.04 }, { key: 'sigma', value: 0.22 }],
   },
   {
   id: 'HESTON',
   name: 'Heston Stochastic Volatility',
   formula: 'dS_t = \\mu S_t dt + \\sqrt{v_t} S_t dW_t^s, \\quad dv_t = \\kappa(\\theta - v_t)dt + \\xi\\sqrt{v_t}dW_t^v',
   params: [{ key: 'S0', value: 100 }, { key: 'K', value: 100 }, { key: 'T', value: 1.0 }, { key: 'kappa', value: 2.0 }, { key: 'theta', value: 0.04 }, { key: 'rho', value: -0.5 }],
   },
   {
   id: 'GARCH',
   name: 'GARCH(1,1) Volatility',
   formula: '\\sigma_t^2 = \\omega + \\alpha \\varepsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2',
   params: [{ key: 'omega', value: 0.0001 }, { key: 'alpha', value: 0.15 }, { key: 'beta', value: 0.82 }, { key: 'T', value: 30 }],
   },
   {
   id: 'OU_PROCESS',
   name: 'Ornstein-Uhlenbeck Process',
   formula: 'dX_t = \\theta(\\mu - X_t)dt + \\sigma dW_t',
   params: [{ key: 'theta', value: 0.5 }, { key: 'mu', value: 50 }, { key: 'sigma', value: 5 }, { key: 'T', value: 1.0 }],
   },
   {
   id: 'SABR',
   name: 'SABR Volatility Model',
   formula: 'dF_t = \\sigma_t F_t^\\beta dW_1, \\quad d\\sigma_t = \\alpha \\sigma_t dW_2, \\quad dW_1 dW_2 = \\rho dt',
   params: [{ key: 'F', value: 100 }, { key: 'T', value: 1.0 }, { key: 'alpha', value: 0.25 }, { key: 'beta', value: 0.5 }, { key: 'rho', value: -0.3 }],
   },
 ],
 },
 {
 id: 'linear-algebra',
 label: 'LINEAR ALGEBRA & FACTOR ANALYSIS',
 icon: Grid3X3,
 color: '#a855f7',
 models: [
   {
   id: 'CAPM',
   name: 'Capital Asset Pricing Model',
   formula: 'E(R_i) = R_f + \\beta_i(E(R_m) - R_f)',
   params: [{ key: 'r', value: 0.045 }, { key: 'beta', value: 1.2 }, { key: 'Rm', value: 0.09 }],
   },
   {
   id: 'FAMA_FRENCH',
   name: 'Fama-French 5-Factor Model',
   formula: 'R_i - R_f = \\alpha + \\beta_1(R_m-R_f) + \\beta_2 SMB + \\beta_3 HML + \\beta_4 RMW + \\beta_5 CMA + \\varepsilon',
   params: [{ key: 'alpha', value: 0.02 }, { key: 'beta', value: 1.0 }, { key: 'r', value: 0.04 }],
   },
   {
   id: 'MVO',
   name: 'Markowitz Mean-Variance',
   formula: '\\min_w \\tfrac12 w^T \\Sigma w - \\lambda w^T \\mu, \\quad \\sum w_i = 1',
   params: [{ key: 'mu', value: 0.08 }, { key: 'lambda', value: 2.5 }, { key: 'T', value: 252 }],
   },
   {
   id: 'BLACK_LITTERMAN',
   name: 'Black-Litterman Model',
   formula: 'E[R] = [(\\tau\\Sigma)^{-1} + P^T\\Omega^{-1}P]^{-1}[(\\tau\\Sigma)^{-1}\\Pi + P^T\\Omega^{-1}Q]',
   params: [{ key: 'lambda', value: 2.5 }, { key: 'tau', value: 0.05 }, { key: 'alpha', value: 0.95 }],
   },
   {
   id: 'VAR',
   name: 'Value at Risk (VAR)',
   formula: '\\text{CVaR}_\\alpha = -\\mathbb{E}[R \\mid R \\le -\\text{VaR}_\\alpha]',
   params: [{ key: 'alpha', value: 0.95 }, { key: 'mu', value: 0.0005 }, { key: 'sigma', value: 0.015 }, { key: 'T', value: 10 }],
   },
 ],
 },
 {
 id: 'nonlinear',
 label: 'NON-LINEAR KERNELS & PROBABILITY GRIDS',
 icon: Box,
 color: '#10b981',
 models: [
   {
   id: 'RANDOM_FOREST',
   name: 'Random Forest Ensemble',
   formula: '\\hat{y}_i = \\frac{1}{B} \\sum_{b=1}^B T_b(x_i), \\quad T_b \\sim \\text{Bootstrap}',
   params: [{ key: 'T', value: 100 }, { key: 'alpha', value: 0.2 }, { key: 'sigma', value: 0.1 }],
   },
   {
   id: 'LSTM',
   name: 'LSTM Recurrent Network',
   formula: 'f_t = \\sigma(W_f[h_{t-1},x_t]+b_f), \\quad c_t = f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t',
   params: [{ key: 'T', value: 10 }, { key: 'mu', value: 0.01 }, { key: 'lambda', value: 0.001 }],
   },
   {
   id: 'KALMAN_FILTER',
   name: 'Kalman Filter Estimation',
   formula: '\\hat{x}_{t|t} = \\hat{x}_{t|t-1} + K_t(y_t - H\\hat{x}_{t|t-1}), \\quad K_t = P_{t|t-1}H^T(HP_{t|t-1}H^T+R)^{-1}',
   params: [{ key: 'T', value: 20 }, { key: 'mu', value: 0.05 }, { key: 'sigma', value: 0.02 }],
   },
   {
   id: 'DEEP_HEDGING_RL',
   name: 'Deep Hedging RL Agent',
   formula: '\\min_\\theta \\mathbb{E}\\left[\\sum_{t=0}^T \\beta^t \\text{PnL}_t(\\delta_\\theta)\\right], \\quad \\pi_\\theta(s_t) = \\delta_t',
   params: [{ key: 'T', value: 50 }, { key: 'mu', value: 0.001 }, { key: 'sigma', value: 0.2 }],
   },
 ],
 },
];

function VectorCanvas() {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const mouseRef = useRef({ x: -9999, y: -9999 });

 useEffect(() => {
 const canvas = canvasRef.current;
 if (!canvas) return;
 const ctx = canvas.getContext('2d');
 if (!ctx) return;

 let animId: number;
 let w = window.innerWidth;
 let h = window.innerHeight;

 const resize = () => { w = window.innerWidth; h = window.innerHeight; canvas!.width = w; canvas!.height = h; };
 window.addEventListener('resize', resize);
 resize();

 const drops: { x: number; y: number; speed: number; chars: string[]; maxLen: number; alpha: number; hue: number }[] = [];
 const DROP_COUNT = Math.min(60, Math.floor(w / 24));

 for (let i = 0; i < DROP_COUNT; i++) {
  const hexChars = '0123456789ABCDEF';
  const len = 8 + Math.floor(Math.random() * 16);
  const chars: string[] = [];
  for (let j = 0; j < len; j++) {
   chars.push(Math.random() > 0.5
    ? hexChars[Math.floor(Math.random() * 16)]
    : MATH_SYMBOLS[Math.floor(Math.random() * MATH_SYMBOLS.length)]);
  }
  drops.push({
   x: Math.random() * w,
   y: -len * 14,
   speed: 0.3 + Math.random() * 0.8,
   chars,
   maxLen: len,
   alpha: 0.1 + Math.random() * 0.35,
   hue: 140 + Math.random() * 60,
  });
 }

 const pdeParticles: { x: number; y: number; text: string; size: number; alpha: number; life: number; maxLife: number; vx: number; vy: number }[] = [];

 const spawnPDE = () => {
  if (pdeParticles.length < 15) {
   pdeParticles.push({
    x: Math.random() * w,
    y: h + 20,
    text: PDE_STREAMS[Math.floor(Math.random() * PDE_STREAMS.length)],
    size: 8 + Math.random() * 4,
    alpha: 0.04 + Math.random() * 0.08,
    life: 0,
    maxLife: 600 + Math.random() * 400,
    vx: (Math.random() - 0.5) * 0.15,
    vy: -(0.15 + Math.random() * 0.2),
   });
  }
 };

 const eigenVectors: { x: number; y: number; vx: number; vy: number; length: number; alpha: number; life: number; maxLife: number }[] = [];
 const spawnEigen = () => {
  if (eigenVectors.length < 6) {
   const cx = Math.random() * w;
   const cy = Math.random() * h;
   const angle = Math.random() * Math.PI * 2;
   const len = 20 + Math.random() * 40;
   eigenVectors.push({
    x: cx, y: cy,
    vx: Math.cos(angle) * 0.2,
    vy: Math.sin(angle) * 0.2,
    length: len,
    alpha: 0.15 + Math.random() * 0.2,
    life: 0,
    maxLife: 200 + Math.random() * 300,
   });
  }
 };

 let tick = 0;

 const draw = () => {
  tick++;
  ctx!.clearRect(0, 0, w, h);
  ctx!.fillStyle = '#0a0b0d';
  ctx!.fillRect(0, 0, w, h);

  const mx = mouseRef.current.x;
  const my = mouseRef.current.y;

  ctx!.font = '10px "JetBrains Mono", monospace';

  for (let i = drops.length - 1; i >= 0; i--) {
   const d = drops[i];
   d.y += d.speed;

   if (d.y > h + d.maxLen * 14) {
    const len = 8 + Math.floor(Math.random() * 16);
    const chars: string[] = [];
    for (let j = 0; j < len; j++) {
     chars.push(Math.random() > 0.5
      ? '0123456789ABCDEF'[Math.floor(Math.random() * 16)]
      : MATH_SYMBOLS[Math.floor(Math.random() * MATH_SYMBOLS.length)]);
    }
    drops[i] = {
     x: Math.random() * w,
     y: -len * 14,
     speed: 0.3 + Math.random() * 0.8,
     chars,
     maxLen: len,
     alpha: 0.1 + Math.random() * 0.35,
     hue: 140 + Math.random() * 60,
    };
    continue;
   }

   for (let j = 0; j < d.chars.length; j++) {
    const fade = Math.min(1, j < 3 ? (j + 1) / 3 : 1) * d.alpha;
    const yPos = d.y - j * 14;
    if (yPos < -20 || yPos > h + 20) continue;

    const dx = d.x - mx;
    const dy = yPos - my;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const glow = Math.max(0, 1 - dist / 150) * 0.3;

    ctx!.fillStyle = `rgba(222, 255, 154, ${fade + glow})`;
    ctx!.fillText(d.chars[j], d.x, yPos);
   }
  }

  for (let i = pdeParticles.length - 1; i >= 0; i--) {
   const p = pdeParticles[i];
   p.x += p.vx + (mx - w / 2) * 0.0005;
   p.y += p.vy + (my - h / 2) * 0.0003;
   p.life++;
   if (p.life > p.maxLife) {
    pdeParticles.splice(i, 1);
    continue;
   }
   const fade = Math.min(1, p.life / 80, (p.maxLife - p.life) / 80);
   ctx!.font = `${p.size}px "JetBrains Mono", monospace`;
   ctx!.fillStyle = `rgba(0, 240, 255, ${p.alpha * fade})`;
   ctx!.fillText(p.text, p.x, p.y);
  }

  for (let i = eigenVectors.length - 1; i >= 0; i--) {
   const ev = eigenVectors[i];
   ev.x += ev.vx;
   ev.y += ev.vy;
   ev.life++;
   if (ev.life > ev.maxLife) {
    eigenVectors.splice(i, 1);
    continue;
   }
   const fade = Math.min(1, ev.life / 40, (ev.maxLife - ev.life) / 40);
   const angle = Math.atan2(ev.vy, ev.vx);
   const endX = ev.x + Math.cos(angle) * ev.length;
   const endY = ev.y + Math.sin(angle) * ev.length;

   ctx!.beginPath();
   ctx!.moveTo(ev.x, ev.y);
   ctx!.lineTo(endX, endY);
   ctx!.strokeStyle = `rgba(222, 255, 154, ${ev.alpha * fade * 0.5})`;
   ctx!.lineWidth = 1.5;
   ctx!.stroke();

   const arrowSize = 5;
   const arrowAngle = Math.PI * 0.8;
   ctx!.beginPath();
   ctx!.moveTo(endX, endY);
   ctx!.lineTo(endX - arrowSize * Math.cos(angle - arrowAngle), endY - arrowSize * Math.sin(angle - arrowAngle));
   ctx!.moveTo(endX, endY);
   ctx!.lineTo(endX - arrowSize * Math.cos(angle + arrowAngle), endY - arrowSize * Math.sin(angle + arrowAngle));
   ctx!.strokeStyle = `rgba(222, 255, 154, ${ev.alpha * fade * 0.7})`;
   ctx!.lineWidth = 1;
   ctx!.stroke();
  }

  if (tick % 3 === 0) spawnPDE();
  if (tick % 5 === 0) spawnEigen();

  animId = requestAnimationFrame(draw);
 };

 draw();
 return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
 }, []);

 const handleMouse = useCallback((e: React.MouseEvent) => {
 mouseRef.current = { x: e.clientX, y: e.clientY };
 }, []);

 return <canvas ref={canvasRef} onMouseMove={handleMouse} className="absolute inset-0" style={{ zIndex: 0 }} />;
}

function MathTooltip({ entry, children }: { entry: TooltipEntry; children: React.ReactNode }) {
 const [show, setShow] = useState(false);

 return (
 <span
  className="relative inline-block cursor-help"
  onMouseEnter={() => setShow(true)}
  onMouseLeave={() => setShow(false)}
 >
  {children}
  {show && (
  <span
   className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 rounded-none text-[9px] font-mono whitespace-nowrap pointer-events-none z-50"
   style={{
   background: '#0a0b0d',
   border: '1px solid rgba(222, 255, 154, 0.3)',
   color: '#10b981',
   }}
  >
   {entry.symbol}: {entry.label}
  </span>
  )}
 </span>
 );
}

function ParamValue({ param }: { param: MathParam }) {
 const entry = TOOLTIPS[param.key];
 if (!entry) {
 return <span className="text-white/80 text-[10px] font-mono">{String(param.value)}</span>;
 }
 return (
 <MathTooltip entry={entry}>
  <span className="text-white/80 text-[10px] font-mono">{String(param.value)}</span>
 </MathTooltip>
 );
}

function HeroKernel({ onLaunchEngine, onLaunchAcademy }: {
 onLaunchEngine: () => void;
 onLaunchAcademy?: () => void;
}) {
 const containerVariants = {
 hidden: { opacity: 0 },
 visible: { opacity: 1, transition: { staggerChildren: 0.15, delayChildren: 0.2 } },
 };

 const itemVariants = {
 hidden: { opacity: 0, y: 24 },
 visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } },
 };

 return (
 <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
  <div className="flex items-center justify-between">
  <motion.div variants={itemVariants} className="flex items-center gap-3">
   <div
   className="w-10 h-10 rounded-none flex items-center justify-center text-sm font-bold"
   style={{
    background: 'transparent',
    border: '1px solid rgba(222,255,154,0.25)',
    color: '#10b981',
   }}
   >
   âˆ‡
   </div>
   <div>
   <span className="text-sm font-bold tracking-widest text-white">MATH KERNEL <span className="text-[11px] text-emerald-400 ml-1 font-mono tracking-[0.15em]">v3.0.1</span></span>
   <div className="text-[10px] font-mono text-white/40 tracking-wider">QUANTITATIVE EXECUTION FRAMEWORK</div>
   </div>
  </motion.div>
  <motion.div variants={itemVariants} className="flex items-center gap-2">
   <div className="flex items-center gap-1.5 text-[10px] font-mono text-white/40">
   <Zap size={12} className="text-emerald-400" />
   <span className="text-emerald-400">80 MODULES</span>
   <span className="mx-2 opacity-20">|</span>
   <span>0.12ms LATENCY</span>
   </div>
  </motion.div>
  </div>

  <motion.div variants={itemVariants} className="pt-6 pb-4">
  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none text-[10px] font-bold uppercase tracking-widest"
   style={{
   background: 'rgba(222,255,154,0.06)',
   border: '1px solid rgba(222,255,154,0.12)',
   color: '#10b981',
   }}
  >
   <Sparkles size={12} />
   Math-First Execution Kernel
  </div>
  </motion.div>

  <motion.h1 variants={itemVariants}
  className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-wider leading-tight"
  >
  QUANTITATIVE<br />
  <span style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.15)' }}>
   EXECUTION KERNEL
  </span>
  </motion.h1>

  <motion.p variants={itemVariants}
  className="text-sm text-white/40 max-w-xl leading-relaxed"
  >
  80 stochastic, algebraic &amp; machine learning modules compiled.
  </motion.p>

  <motion.div variants={itemVariants}
  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none text-[10px] font-mono"
  style={{
   background: 'rgba(222,255,154,0.05)',
   border: '1px solid rgba(222,255,154,0.1)',
   color: '#10b981',
  }}
  >
  <span className="w-1.5 h-1.5 rounded-none bg-emerald-400 animate-pulse" />
  COMPUTATIONAL ENGINE STATUS: OPTIMAL // LATENCY: 0.12ms
  </motion.div>

  <motion.div variants={itemVariants} className="flex flex-col gap-4 pt-2">
  <div className="flex items-center gap-3">
   <button
   onClick={onLaunchEngine}
   className="flex-1 h-14 text-sm font-mono font-bold tracking-[0.2em] uppercase transition-all duration-200 border flex items-center justify-center gap-3 group"
   style={{
    background: 'transparent',
    borderColor: 'rgba(255,255,255,0.2)',
    color: '#06b6d4',
   }}
   onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
   onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
   >
   <span className="text-cyan-400 opacity-70 group-hover:opacity-100 transition-opacity">&gt;</span>
   BROWSE ALL MODELS
   <span className="text-[10px] opacity-40 group-hover:opacity-70 transition-opacity">_</span>
   </button>
   {onLaunchAcademy && (
   <button
    onClick={onLaunchAcademy}
    className="h-14 px-5 text-xs font-mono font-bold tracking-widest uppercase transition-all duration-200 border flex items-center justify-center gap-2"
    style={{
    background: 'transparent',
    borderColor: 'rgba(255,255,255,0.2)',
    color: 'rgba(255,255,255,0.6)',
    }}
    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
   >
    <Sigma size={14} />
    ACADEMY
   </button>
   )}
  </div>
  </motion.div>
 </motion.div>
 );
}

function ArchitectureDock({ activeArch, setActiveArch }: {
 activeArch: string;
 setActiveArch: (id: string) => void;
}) {
 const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
 const [hoveredCard, setHoveredCard] = useState<string | null>(null);
 const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

 const handleMouseMove = useCallback((e: React.MouseEvent, id: string) => {
 const ref = cardRefs.current[id];
 if (!ref) return;
 const rect = ref.getBoundingClientRect();
 setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
 }, []);

 return (
 <div className="space-y-4">
  <div className="flex items-center gap-2">
  <Sigma size={13} className="text-emerald-400" />
  <h2 className="text-[10px] font-bold text-white/80 uppercase tracking-wider">
   MATH-DRIVEN ARCHITECTURE DOCK
  </h2>
  <div className="ml-auto flex items-center gap-1.5">
   <div className="w-1.5 h-1.5 rounded-none bg-emerald-400" />
   <span className="text-xs text-white/40 font-mono uppercase tracking-wider">ACTIVE</span>
  </div>
  </div>

  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
  {ARCH_SECTIONS.map((arch) => {
   const isActive = activeArch === arch.id;
   const isHovered = hoveredCard === arch.id;

   return (
   <div
    key={arch.id}
    ref={(el) => { cardRefs.current[arch.id] = el; }}
    onClick={() => setActiveArch(arch.id)}
    onMouseEnter={() => { setHoveredCard(arch.id); }}
    onMouseLeave={() => { setHoveredCard(null); }}
    onMouseMove={(e) => handleMouseMove(e, arch.id)}
    className="group relative cursor-pointer p-5 transition-all duration-500"
    style={{
    background: isActive ? `${arch.color}08` : 'transparent',
    border: isActive
     ? `1px solid ${arch.color}30`
     : isHovered
     ? `1px solid ${arch.color}15`
     : '1px solid rgba(255,255,255,0.06)',
    }}
   >
    <div
    className="absolute inset-0 rounded-none opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
    style={{
     background: `radial-gradient(circle at ${mousePos.x}px ${mousePos.y}px, ${arch.color}08, transparent 60%)`,
    }}
    />
    <div className="flex items-center gap-3 mb-3">
    <div
     className="w-10 h-10 rounded-none flex items-center justify-center"
     style={{
     background: `${arch.color}15`,
     border: `1px solid ${arch.color}25`,
     color: arch.color,
     }}
    >
     <arch.icon size={20} />
    </div>
    <span className="text-xs text-white font-bold tracking-widest" style={{ color: arch.color }}>
     {arch.label}
    </span>
    </div>
    <div className="text-[10px] text-white/40 font-mono">
    <span style={{ color: arch.color }}>{arch.models.length}</span> compiled modules
    </div>
    <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
    <span className="text-xs text-white/40 font-mono uppercase tracking-wider">
     {isActive ? 'SELECTED' : 'SELECT ARCHITECTURE'}
    </span>
    <ChevronRight size={12} style={{ color: arch.color, opacity: isActive ? 1 : 0.3 }} />
    </div>
   </div>
   );
  })}
  </div>
 </div>
 );
}

function QuantMatrixGrid({ activeArch, onQuickDeploy }: {
 activeArch: string;
 onQuickDeploy?: (domain: FinancialDomain, searchQuery: string) => void;
}) {
 const section = ARCH_SECTIONS.find((s) => s.id === activeArch);
 if (!section) return null;

 return (
 <div className="space-y-3">
  <div className="flex items-center gap-2">
  <Grid3X3 size={12} className="text-white/40" />
  <h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
   ACTIVE COMPUTATION GRID — <span style={{ color: section.color }}>{section.label}</span>
  </h3>
  </div>
  <AnimatePresence mode="wait">
  <motion.div
   key={section.id}
   initial={{ opacity: 0 }}
   animate={{ opacity: 1 }}
   exit={{ opacity: 0 }}
   transition={{ duration: 0.3 }}
   className="flex flex-col gap-3"
  >
   {section.models.map((model, idx) => (
   <ComputationRow
    key={model.id}
    model={model}
    section={section}
    index={idx}
    onQuickDeploy={onQuickDeploy}
   />
   ))}
  </motion.div>
  </AnimatePresence>
 </div>
 );
}

function ComputationRow({ model, section, index, onQuickDeploy }: {
 model: ModelCardData;
 section: ArchSection;
 index: number;
 onQuickDeploy?: (domain: FinancialDomain, searchQuery: string) => void;
}) {
 const [isHovered, setIsHovered] = useState(false);

 return (
 <motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  exit={{ opacity: 0, y: -10 }}
  transition={{ duration: 0.35, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
  onMouseEnter={() => setIsHovered(true)}
  onMouseLeave={() => setIsHovered(false)}
  className="group transition-all duration-300 relative"
  style={{
  background: 'transparent',
  border: isHovered ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.06)',
  }}
 >
  <div className="flex flex-col lg:flex-row">
  {/* Left Panel — Identity & Mathematical Core */}
  <div className="w-full lg:w-[40%] p-4 space-y-3">
   <div className="flex items-center gap-2">
    <span
     className="text-[10px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded-none"
     style={{
     color: section.color,
     backgroundColor: `${section.color}10`,
     border: `1px solid ${section.color}20`,
     }}
    >
     {section.id === 'stochastic' ? 'SDE CORE' : section.id === 'linear-algebra' ? 'FACTOR CORE' : 'KERNEL CORE'}
    </span>
    <ExecutionGradeBadge modelId={model.id} size="xs" />
   </div>

   <h4 className="text-xs font-bold text-white leading-tight tracking-tight">{model.name}</h4>

   {/* Mathematical Formula — compact, nowrap, scrollable */}
   <div className="rounded-none overflow-hidden py-2 px-2" style={{ minHeight: 36, background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.03)' }}>
   <div className="pillar1-classic-typeset overflow-x-auto whitespace-nowrap [&_.katex-display]:my-0 [&_.katex-display]:inline [&_.katex]:text-[11px]">
      <BlockMath math={fmt(model.formula)} />
   </div>
   </div>

   {/* Parameter Matrix — 4-column compressed readout */}
   <div
   className="rounded-none p-2"
   style={{
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.04)',
   }}
   >
   <div className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1.5">PARAMETER MATRIX</div>
   <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-1.5">
    {model.params.map((p) => {
    const entry = TOOLTIPS[p.key];
    return (
     <div key={p.key} className="flex flex-col">
     <MathTooltip entry={entry ?? { symbol: p.key, label: p.key }}>
      <span className="text-[11px] font-mono" style={{ color: section.color }}>
      {entry?.symbol ?? p.key}
      </span>
     </MathTooltip>
     <ParamValue param={p} />
     </div>
    );
    })}
   </div>
   </div>

   {/* CAPM-specific output details */}
   {model.id === 'CAPM' && (() => {
   const rf = 0.045;
   const beta = 1.2;
   const rm = 0.09;
   const eri = rf + beta * (rm - rf);
   return (
    <div className="rounded-none p-2 space-y-1.5" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.04)' }}>
    <div className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-1">EXECUTION OUTPUT</div>
    <div className="grid grid-cols-3 gap-2">
     <div className="flex flex-col">
     <span className="text-[8px] font-mono text-white/40 uppercase tracking-wider">Hurdle Rate</span>
     <span className="text-[11px] font-mono font-bold text-emerald-400">{(eri * 100).toFixed(1)}%</span>
     </div>
     <div className="flex flex-col">
     <span className="text-[8px] font-mono text-white/40 uppercase tracking-wider">Risk Premium</span>
     <span className="text-[11px] font-mono font-bold text-white">{(beta * (rm - rf) * 100).toFixed(1)}%</span>
     </div>
     <div className="flex flex-col">
     <span className="text-[8px] font-mono text-white/40 uppercase tracking-wider">Alpha Signal</span>
     <span className="text-[11px] font-mono font-bold text-emerald-400">+0.8% α</span>
     </div>
    </div>
    </div>
   );
   })()}
  </div>

  {/* Right Panel — Live Runtime Simulation */}
  <div className="w-full lg:w-[60%] p-4 border-t lg:border-t-0 lg:border-l border-white/5 relative flex flex-col">
   <div className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-2">LIVE OUTPUT SIMULATION</div>
   <div className="h-[200px] lg:flex-1 lg:relative">
   <SimulationPreview modelId={model.id} color={section.color} />
   </div>

   {/* Compute Button — slides out on hover */}
   <div
   className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 transition-all duration-300 z-10"
   style={{
    transform: isHovered ? 'translateX(0)' : 'translateX(100%)',
    opacity: isHovered ? 1 : 0,
   }}
   >
   <button
    onClick={(e) => {
    e.stopPropagation();
    onQuickDeploy?.('Derivatives Pricing & Volatility' as FinancialDomain, model.id);
    }}
    className="flex items-center gap-2 px-3 py-2 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap transition-all duration-200"
    style={{
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.15)',
    color: 'rgba(255,255,255,0.6)',
    }}
    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
   >
    <span>Compute Vector Matrix</span>
    <ChevronRight size={11} />
   </button>
   </div>

   {/* Mobile compute button */}
   <button
   onClick={(e) => {
    e.stopPropagation();
    onQuickDeploy?.('Derivatives Pricing & Volatility' as FinancialDomain, model.id);
   }}
   className="lg:hidden w-full flex items-center justify-between px-3 py-2 mt-2 text-[11px] font-bold uppercase tracking-widest transition-all duration-200"
   style={{
    background: 'transparent',
    border: '1px solid rgba(255,255,255,0.15)',
    color: 'rgba(255,255,255,0.6)',
   }}
   >
   <span>Compute Vector Matrix</span>
   <ChevronRight size={11} />
   </button>
  </div>
  </div>
 </motion.div>
 );
}

/* â”€â”€â”€ Recharts Visualizations â”€â”€â”€ */

const chartStyles = {
 bg: '#0a0b0d', tooltip: { backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '0', fontSize: '11px', padding: '6px 10px' },
 axis: { stroke: 'rgba(255,255,255,0.4)', tickFill: 'rgba(255,255,255,0.4)', tickSize: 8, nameColor: 'rgba(255,255,255,0.4)', nameSize: 9 },
};

function SimulationPreview({ modelId, color }: { modelId: string; color: string }) {
 switch (modelId) {
 case 'BLACK_SCHOLES': return <BlackScholesChart color={color} />;
 case 'HESTON': return <HestonChart color={color} />;
 case 'GARCH': return <GarchChart color={color} />;
 case 'OU_PROCESS': return <OUChart color={color} />;
 case 'SABR': return <SABRChart color={color} />;
 case 'CAPM': return <CAPMChart color={color} />;
 case 'FAMA_FRENCH':
 case 'BLACK_LITTERMAN': return <FactorChart color={color} />;
 case 'MVO': return <FrontierChart color={color} />;
 case 'VAR': return <VaRChart color={color} />;
 case 'XGBOOST':
 case 'RANDOM_FOREST': return <EnsembleChart />;
 case 'LSTM':
 case 'KALMAN_FILTER': return <RecurrentChart color={color} />;
 case 'DEEP_HEDGING_RL': return <PolicyChart color={color} />;
 default: return <DefaultChart color={color} />;
 }
}

function BlackScholesChart({ color }: { color: string }) {
 const S = 100, K = 105, days = 182, r = 0.05, sigma = 0.25;
 const T = days / 365, sqrtT = Math.sqrt(T);
 const data = Array.from({ length: 101 }, (_, i) => {
 const price = (i / 100) * 200;
 const intrinsic = Math.max(0, price - K);
 const d1 = (Math.log(price / K) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
 const d2 = d1 - sigma * sqrtT;
 const premium = price * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
 return { price, intrinsic, premium };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg, borderRadius: 0 }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickFormatter={(v: number) => `${v}`} />
   <Tooltip contentStyle={chartStyles.tooltip} labelFormatter={(l: number) => `S=$${l}`} formatter={(v: number, n: string) => [`$${v.toFixed(2)}`, n === 'premium' ? 'Theoretical Premium' : 'Intrinsic Value']} />
   <Legend wrapperStyle={{ fontSize: '8px' }} formatter={(v: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '8px' }}>{v === 'premium' ? 'Premium' : 'Intrinsic'}</span>} />
   <Line type="monotone" dataKey="intrinsic" stroke="rgba(255,255,255,0.4)" strokeWidth={1.2} strokeDasharray="5 3" dot={false} name="intrinsic" />
   <Line type="monotone" dataKey="premium" stroke="#10b981" strokeWidth={2} dot={false} name="premium" />
   <ReferenceLine x={S} stroke="#fff" strokeWidth={0.6} strokeDasharray="2 2" label={{ value: 'S', position: 'top', fill: '#fff', fontSize: 8, fontFamily: 'monospace' }} />
   <ReferenceLine x={K} stroke="#f59e0b" strokeWidth={0.6} strokeDasharray="3 2" label={{ value: 'K', position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function HestonChart({ color }: { color: string }) {
 const data = Array.from({ length: 80 }, (_, t) => ({
 t, path1: 100 + 15 * Math.sin(t * 0.15) + (Math.random() - 0.5) * 8,
 path2: 100 + 10 * Math.cos(t * 0.12) + (Math.random() - 0.5) * 12,
 path3: 100 + 20 * Math.sin(t * 0.08 + 1) + (Math.random() - 0.5) * 6,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} strokeDasharray="3 3" />
   <XAxis dataKey="t" tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="path1" stroke={color} strokeWidth={1} dot={false} opacity={0.6} />
   <Line type="monotone" dataKey="path2" stroke="#10b981" strokeWidth={1} dot={false} opacity={0.5} />
   <Line type="monotone" dataKey="path3" stroke="#06b6d4" strokeWidth={1.2} dot={false} opacity={0.7} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function GarchChart({ color }: { color: string }) {
 const data = Array.from({ length: 61 }, (_, i) => {
 const t = i - 40;
 const hist = t <= 0 ? 0.015 + 0.01 * Math.sin(t * 0.2) + 0.005 * (Math.random() - 0.5) : null;
 const f = t > 0 ? 0.015 + 0.005 * (1 - Math.exp(-t * 0.15)) : null;
 const upper = f ? f + 0.008 * Math.sqrt(t / 20) : null;
 const lower = f ? f - 0.008 * Math.sqrt(t / 20) : null;
 return { t, historical: hist, forecast: f, upper95: upper, lower95: lower };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} tickFormatter={(v: number) => v <= 0 ? `t${v}` : `+${v}`} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => (v * 100).toFixed(1) + '%'} />
   <Area type="monotone" dataKey="upper95" fill="#10b981" stroke="none" fillOpacity={0.08} />
   <Area type="monotone" dataKey="lower95" fill="#0a0b0d" stroke="none" />
   <Line type="monotone" dataKey="historical" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="Conditional Vol" />
   <Line type="monotone" dataKey="forecast" stroke="#06b6d4" strokeWidth={2} dot={false} strokeDasharray="4 2" name="Forecast σ" />
   <ReferenceLine x={0} stroke="rgba(255,255,255,0.4)" strokeWidth={1} strokeDasharray="6 3" />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function OUChart({ color }: { color: string }) {
 const data = Array.from({ length: 60 }, (_, t) => ({
 t, path1: 50 + (60 - 50) * Math.exp(-1.85 * t / 60) + 12 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 path2: 50 + (40 - 50) * Math.exp(-1.85 * t / 60) + 10 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 path3: 50 + (70 - 50) * Math.exp(-1.85 * t / 60) + 15 * (Math.random() - 0.5) * Math.exp(-1.85 * t / 120),
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="path1" stroke={color} strokeWidth={1} dot={false} opacity={0.6} />
   <Line type="monotone" dataKey="path2" stroke="#10b981" strokeWidth={1} dot={false} opacity={0.5} />
   <Line type="monotone" dataKey="path3" stroke="#06b6d4" strokeWidth={1.2} dot={false} opacity={0.7} />
   <ReferenceLine y={50} stroke={color} strokeWidth={0.6} strokeDasharray="4 4" opacity={0.4} />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function SABRChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => {
 const k = 50 + i * 2;
 const smile = 0.15 + 0.08 * Math.pow((k - 100) / 50, 2);
 return { strike: k, iv: smile };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} />
   <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => (v * 100).toFixed(1) + '%'} />
   <Line type="monotone" dataKey="iv" stroke={color} strokeWidth={2} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function CAPMChart({ color }: { color: string }) {
 const rf = 0.045, beta = 1.2, rm = 0.09;
 const smlData = Array.from({ length: 26 }, (_, i) => {
 const b = i * 0.1;
 return { beta: b, er: (rf + b * (rm - rf)) * 100 };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <ComposedChart data={smlData} margin={{ top: 6, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
   <XAxis dataKey="beta" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} domain={[0, 2.5]} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => v.toFixed(2) + '%'} />
   <Line type="monotone" dataKey="er" stroke="#06b6d4" strokeWidth={2} dot={false} />
   <ReferenceLine x={beta} stroke="rgba(222,255,154,0.2)" strokeDasharray="3 2" />
   <Scatter data={[{ beta, er: (rf + beta * (rm - rf)) * 100 }]} fill="#10b981" />
  </ComposedChart>
  </ResponsiveContainer>
 </div>
 );
}

function FactorChart({ color }: { color: string }) {
 const data = [
 { factor: 'MKT-RF', loading: 0.92 }, { factor: 'SMB', loading: -0.18 },
 { factor: 'HML', loading: 0.34 }, { factor: 'RMW', loading: 0.12 },
 { factor: 'CMA', loading: -0.08 },
 ];
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <BarChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis dataKey="factor" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Bar dataKey="loading" fill={color} />
  </BarChart>
  </ResponsiveContainer>
 </div>
 );
}

function FrontierChart({ color }: { color: string }) {
 const frontier = Array.from({ length: 50 }, (_, i) => {
 const risk = 5 + i * 0.5;
 const ret = 8 + 0.7 * risk - 0.008 * risk * risk + (Math.random() - 0.5) * 0.2;
 return { risk, ret };
 });
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={frontier} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} formatter={(v: number) => v.toFixed(1) + '%'} />
   <Area type="monotone" dataKey="ret" fill={color} stroke={color} strokeWidth={2} fillOpacity={0.1} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function VaRChart({ color }: { color: string }) {
 const data = Array.from({ length: 60 }, (_, i) => {
 const x = -4 + i * 0.133;
 return { x, density: Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) };
 });
 const var95 = data.find(d => d.x >= -1.645)!;
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <defs><linearGradient id={`varGrad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
   <Area type="monotone" dataKey="density" fill={`url(#varGrad)`} stroke={color} strokeWidth={1.5} dot={false} />
   <ReferenceLine x={-1.645} stroke="#f43f5e" strokeWidth={1} strokeDasharray="4 2" label={{ value: 'VaR 95%', position: 'top', fill: '#f43f5e', fontSize: 7, fontFamily: 'monospace' }} />
  </AreaChart>
  </ResponsiveContainer>
 </div>
 );
}

function EnsembleChart() {
 return (
 <div className="w-full h-full flex items-center justify-center" style={{ background: '#0a0b0d' }}>
  <svg viewBox="0 0 200 120" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
  {[[20,100,40,50],[50,100,70,40],[80,100,100,55],[110,100,120,35],[140,100,160,60],[170,100,190,45],[40,50,80,60],[90,55,110,35],[140,55,170,50]].map(([x1,y1,x2,y2],i) => (
   <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#10b981" strokeWidth="0.6" strokeOpacity="0.4" /><circle cx={x1} cy={y1} r="2.5" fill="#10b981" fillOpacity="0.4" /><circle cx={x2} cy={y2} r="2" fill="#06b6d4" fillOpacity="0.3" /></g>
  ))}
  <circle cx={100} cy={70} r="4" fill="#10b981" fillOpacity="0.5" />
  </svg>
 </div>
 );
}

function RecurrentChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => ({
 t: i, actual: 100 + 10 * Math.sin(i * 0.15) + (Math.random() - 0.5) * 4, predicted: 100 + 10 * Math.sin(i * 0.15) + (Math.random() - 0.5) * 6,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="actual" stroke={color} strokeWidth={1.5} dot={false} name="Actual" />
   <Line type="monotone" dataKey="predicted" stroke="#10b981" strokeWidth={1.2} strokeDasharray="4 3" dot={false} name="Predicted" />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function PolicyChart({ color }: { color: string }) {
 const data = Array.from({ length: 50 }, (_, i) => ({
 episode: i, reward: -200 + 400 * (1 - Math.exp(-i * 0.08)) + (Math.random() - 0.5) * 30,
 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <defs><linearGradient id={`polGrad`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
   <Area type="monotone" dataKey="reward" fill={`url(#polGrad)`} stroke={color} strokeWidth={2} dot={false} />
  </AreaChart>
  </ResponsiveContainer>
 </div>
 );
}

function DefaultChart({ color }: { color: string }) {
 const data = Array.from({ length: 30 }, (_, i) => ({ x: i, y: Math.random() * 100 }));
 return (
 <div className="w-full h-full" style={{ background: chartStyles.bg }}>
  <ResponsiveContainer width="100%" height="100%">
  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 2, left: 0 }}>
   <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.15} />
   <XAxis tick={false} axisLine={false} />
   <Tooltip contentStyle={chartStyles.tooltip} />
   <Line type="monotone" dataKey="y" stroke={color} strokeWidth={1.5} dot={false} />
  </LineChart>
  </ResponsiveContainer>
 </div>
 );
}

function normCdf(x: number): number {
 const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
 const sign = x < 0 ? -1 : 1;
 x = Math.abs(x);
 const t = 1 / (1 + p * x);
 return 0.5 * (1 + sign * (1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x / 2)));
}

function SwipeTransitionOverlay({ navigating }: { navigating: string | null }) {
 return (
 <AnimatePresence>
  {navigating && (
  <motion.div
   key="swipe-overlay"
   initial={{ clipPath: 'circle(0% at 50% 50%)' }}
   animate={{ clipPath: 'circle(150% at 50% 50%)' }}
   exit={{ clipPath: 'circle(0% at 50% 50%)' }}
   transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
   className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center"
   style={{
   background: '#0a0b0d',
   }}
  >
   <motion.div
   initial={{ opacity: 0, scale: 0.8 }}
   animate={{ opacity: 1, scale: 1 }}
   transition={{ delay: 0.15, duration: 0.4 }}
   className="text-center"
   >
   <div className="text-[10px] font-mono tracking-widest text-emerald-400 mb-2">
    INITIALIZING COMPUTATIONAL ENGINE
   </div>
   <div className="flex items-center justify-center gap-3 mb-3">
    <div className="w-2 h-2 rounded-none bg-emerald-400 animate-pulse" />
    <div className="w-2 h-2 rounded-none bg-emerald-400 animate-pulse" style={{ animationDelay: '0.2s' }} />
    <div className="w-2 h-2 rounded-none bg-emerald-400 animate-pulse" style={{ animationDelay: '0.4s' }} />
   </div>
   <div className="text-[8px] font-mono text-white/40">
    {navigating === 'engine' ? 'LAUNCHING EXECUTION ENGINE' : 'DEPLOYING TO TERMINAL'}
   </div>
   </motion.div>
  </motion.div>
  )}
 </AnimatePresence>
 );
}

interface LandingPageProps {
 onLaunchEngine: () => void;
 onLaunchAcademy?: () => void;
 onQuickDeploy: (domain: FinancialDomain, searchQuery: string) => void;
 onOpenTerms?: () => void;
 onOpenPrivacy?: () => void;
 onOpenRisk?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ 
 onLaunchEngine, 
 onLaunchAcademy, 
 onQuickDeploy, 
 onOpenTerms, 
 onOpenPrivacy, 
 onOpenRisk 
}) => {
 const [activeArch, setActiveArch] = useState('stochastic');
 const [navigating, setNavigating] = useState<string | null>(null);

 const handleNavigate = useCallback((target: string, callback: () => void) => {
 setNavigating(target);
 setTimeout(() => {
  setNavigating(null);
  callback();
 }, 700);
 }, []);

 return (
 <div className="min-h-screen w-full overflow-y-auto custom-scrollbar relative antialiased" style={{ backgroundColor: '#0a0b0d' }}>
  <VectorCanvas />

  <div className="relative" style={{ zIndex: 1 }}>
  <div className="max-w-7xl mx-auto px-6 py-10 space-y-16">
   <HeroKernel
   onLaunchEngine={() => handleNavigate('engine', onLaunchEngine)}
   onLaunchAcademy={onLaunchAcademy}
   />

   <ArchitectureDock activeArch={activeArch} setActiveArch={setActiveArch} />

   <QuantMatrixGrid activeArch={activeArch} onQuickDeploy={(domain, query) =>
   handleNavigate('terminal', () => onQuickDeploy?.(domain, query))
   } />

   <ComplianceFooter
   onOpenTerms={onOpenTerms ?? (() => {})}
   onOpenPrivacy={onOpenPrivacy ?? (() => {})}
   onOpenRisk={onOpenRisk ?? (() => {})}
   />
  </div>
  </div>

  <SwipeTransitionOverlay navigating={navigating} />
 </div>
 );
};
