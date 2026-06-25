import React from 'react';
import { EngineModel } from '../shared/types/models';
import { useStore } from '../store/useStore';
import { motion, AnimatePresence } from 'motion/react';

const AnimatedValue = ({ value }: { value: string | number }) => (
 <AnimatePresence mode="popLayout" initial={false}>
  <motion.span
   key={String(value)}
   initial={{ y: -10, opacity: 0 }}
   animate={{ y: 0, opacity: 1 }}
   exit={{ y: 10, opacity: 0 }}
   transition={{ duration: 0.2 }}
  >
   {value}
  </motion.span>
 </AnimatePresence>
);

export const ModelOutputsGrid = ({ model }: { model: EngineModel }) => {
 const activeResult = useStore(state => state.activeResult);

 const outputs = React.useMemo(() => {
  if (!activeResult) {
   return [];
  }

  const res: { label: string; value: string }[] = [];
  
  // Check if result contains direct metrics or a metrics container
  const metrics = activeResult.metrics || {};
  
  // Add primary metric first if present
  if (metrics.label && metrics.primary !== undefined && metrics.primary !== null) {
   let valStr = String(metrics.primary);
   if (typeof metrics.primary === 'number') {
    if (metrics.primary > 1000) valStr = metrics.primary.toLocaleString(undefined, { maximumFractionDigits: 2 });
    else if (metrics.primary < 1) valStr = metrics.primary.toFixed(6);
    else valStr = metrics.primary.toFixed(4);
   }
   res.push({
    label: metrics.label,
    value: valStr + (metrics.unit ? ` ${metrics.unit}` : '')
   });
  }

  // Map other keys inside metrics
  Object.entries(metrics).forEach(([key, val]) => {
   if (['primary', 'label', 'unit', 'status'].includes(key)) return;
   
   if (val !== null && typeof val === 'object') {
    // Flatten nested object metrics (e.g. nested dict from statistical/portfolio models)
    Object.entries(val).forEach(([nestedKey, nestedVal]) => {
     if (typeof nestedVal === 'number') {
      res.push({
       label: `${key.toUpperCase()} ${nestedKey.toUpperCase().replace(/_/g, ' ')}`,
       value: nestedVal.toFixed(4)
      });
     } else if (typeof nestedVal === 'string') {
      res.push({
       label: `${key.toUpperCase()} ${nestedKey.toUpperCase().replace(/_/g, ' ')}`,
       value: nestedVal
      });
     }
    });
   } else if (typeof val === 'number') {
    res.push({
     label: key.replace(/_/g, ' '),
     value: val.toFixed(4)
    });
   } else if (typeof val === 'string' || typeof val === 'boolean') {
    res.push({
     label: key.replace(/_/g, ' '),
     value: String(val)
    });
   }
  });

  // Fallback if we have extra fields on root of activeResult
  if (res.length === 0) {
   Object.entries(activeResult).forEach(([key, val]) => {
    if (['status', 'visualization_data', 'charts', 'type'].includes(key)) return;
    if (typeof val === 'number') {
     res.push({ label: key.replace(/_/g, ' '), value: val.toFixed(4) });
    } else if (typeof val === 'string') {
     res.push({ label: key.replace(/_/g, ' '), value: val });
    }
   });
  }

  return res;
 }, [activeResult]);

 if (outputs.length === 0) {
  return (
   <div className="text-[10px] text-gray-500 font-mono text-center py-6 border border-white/5 rounded bg-[#0a0b0d]">
    Awaiting model run coordinates...
   </div>
  );
 }

 return (
  <div className="grid grid-cols-2 gap-2 mt-4 text-[10px] font-mono max-h-[160px] overflow-y-auto custom-scrollbar">
   {outputs.map((out, i) => (
    <div key={i} className="bg-[#0a0b0d] border border-white/5 p-2 rounded flex flex-col justify-between group hover:border-[#10B981]/50 transition-colors">
     <span className="text-[#6B7280] uppercase tracking-wider mb-1 leading-tight truncate" title={out.label}>{out.label}</span>
     <span className="text-[#10B981] font-bold text-xs truncate" title={out.value}>
      <AnimatedValue value={out.value} />
     </span>
    </div>
   ))}
  </div>
 );
};
