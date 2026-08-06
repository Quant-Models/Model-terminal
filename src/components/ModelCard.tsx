import React from 'react';
import { Activity } from 'lucide-react';
import type { FinancialModel } from '../shared/types/models';
import { DOMAIN_SHORT_LABELS, DOMAIN_COLORS } from '../shared/types/models';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';
import { ExecutionTierBadge } from './ExecutionTierBadge';

interface ModelCardProps {
 model: FinancialModel;
 index: number;
 onClick: () => void;
 onStudy?: (modelId: string) => void;
}

export const ModelCard: React.FC<ModelCardProps> = ({ model, index, onClick, onStudy }) => {
 const domainColor = DOMAIN_COLORS[model.domain] || '#10b981';
 const domainLabel = DOMAIN_SHORT_LABELS[model.domain] || model.domain;

 return (
  <div
   id={`model-card-${model.id}`}
   onClick={onClick}
   className="p-4 cursor-pointer transition-all duration-300 group flex flex-col h-full font-mono"
   style={{
    border: '1px solid rgba(255,255,255,0.06)',
    background: '#0a0b0d',
    animation: `fadeInUp 0.4s ease-out both`,
    animationDelay: `${index * 0.03}s`,
   }}
  >
   <div className="flex justify-between items-start mb-2">
    <h3 className="font-semibold text-xs text-white leading-tight pr-2">
     {model.name}
    </h3>
    <div className="flex items-center space-x-1.5 flex-shrink-0">
     <Activity size={8} className="text-emerald-400" />
     <span className="text-[9px] font-mono font-semibold tracking-tight text-white/60">
      {model.computeTime}
     </span>
    </div>
   </div>

   <div className="mb-2 flex items-center gap-1.5 flex-wrap">
    <span
     className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5"
     style={{
      color: domainColor,
      border: `1px solid ${domainColor}30`,
     }}
    >
     {domainLabel}
    </span>
     <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="xs" />
     <ExecutionTierBadge modelId={model.id} size="xs" />
    </div>

   <p className="text-[10px] text-white/50 leading-relaxed line-clamp-2 flex-1">
    {model.description}
   </p>

   <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/5">
    <div className="flex items-center space-x-1">
     <div className="w-1.5 h-1.5 bg-emerald-400" />
     <span className="text-[8px] font-mono text-white/40 uppercase tracking-wider">Online</span>
    </div>
    <div className="flex items-center gap-2">
     {onStudy && (
      <button
       onClick={(e) => { e.stopPropagation(); onStudy(model.id); }}
       className="text-[8px] font-mono text-emerald-400 hover:text-[#06b6d4] transition-colors uppercase tracking-wider px-2 py-0.5"
       style={{ border: '1px solid rgba(16,185,129,0.15)' }}
      >
       DEEP STUDY
      </button>
     )}
     <span className="text-[8px] font-mono text-white/40 group-hover:text-[#06b6d4] transition-colors uppercase tracking-wider">
      Open →
     </span>
    </div>
   </div>
  </div>
 );
};
