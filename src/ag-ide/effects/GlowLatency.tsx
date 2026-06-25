import React, { useEffect, useState } from 'react';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { motion } from 'motion/react';

interface GlowLatencyProps {
 nodeId: string;
}

export const GlowLatency: React.FC<GlowLatencyProps> = ({ nodeId }) => {
 const { compileStates } = useAgIdeStore();
 const state = compileStates[nodeId];

 const [intensity, setIntensity] = useState<'high' | 'med' | 'low' | 'none'>('none');
 const [color, setColor] = useState('#DEFF9A');
 const [pulse, setPulse] = useState(false);

 useEffect(() => {
  if (!state) return;
  
  if (state.status === 'compiling') {
   setPulse(true);
   return;
  }
  
  setPulse(false);
  
  if (state.latencyMs < 5) {
   setIntensity('high');
   setColor('#DEFF9A');
  } else if (state.latencyMs < 20) {
   setIntensity('med');
   setColor('#00f0ff');
  } else if (state.latencyMs > 0) {
   setIntensity('low');
   setColor('#8b5cf6');
  } else {
   setIntensity('none');
  }
  
  // Fade out indicator after 2 seconds
  const t = setTimeout(() => setIntensity('none'), 2000);
  return () => clearTimeout(t);
 }, [state]);

 if (!state || (intensity === 'none' && !pulse)) return null;

 return (
  <div className="flex items-center gap-1.5 p-1 rounded-bl-lg bg-black/40 border-b border-l border-white/5">
   <div className="relative flex h-2 w-2">
    {pulse && (
     <span 
      className="animate-ping absolute inline-flex h-full w-full rounded-none opacity-75" 
      style={{ backgroundColor: color }} 
     />
    )}
    <span 
     className="relative inline-flex rounded-none h-2 w-2" 
     style={{ 
      backgroundColor: color,
      boxShadow: `0 0 ${intensity === 'high' ? '12px 2px' : '4px'} ${color}`
     }} 
    />
   </div>
   <span className="text-[8px] font-mono text-white/70">
    {pulse ? 'COMPILING...' : `${state.latencyMs.toFixed(1)}ms`}
   </span>
  </div>
 );
};
