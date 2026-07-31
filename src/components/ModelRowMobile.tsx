import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { FinancialModel } from '../shared/types/models';
import { DOMAIN_COLORS } from '../shared/types/models';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';

interface ModelRowMobileProps {
 model: FinancialModel;
 index: number;
 onClick: () => void;
 onStudy?: (modelId: string) => void;
}

const LATEX_RE = /\$\$?[^$]+\$?\$?/;

export const ModelRowMobile: React.FC<ModelRowMobileProps> = ({ model, index, onClick }) => {
 const domainColor = DOMAIN_COLORS[model.domain] || '#10b981';
 const hasLatex = LATEX_RE.test(model.name) || LATEX_RE.test(model.description);

 const rowStyles: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  minHeight: '48px',
  padding: '10px 12px',
  background: '#0a0b0d',
  border: '1px solid rgba(255,255,255,0.06)',
  width: '100%',
  boxSizing: 'border-box',
  gap: '10px',
  cursor: 'pointer',
  animation: `fadeInUp 0.3s ease-out both`,
  animationDelay: `${index * 0.02}s`,
 };

 return (
  <div
   onClick={onClick}
   className="mobile-model-row"
   style={rowStyles}
  >
   <div style={{
    width: '3px',
    height: '24px',
    borderRadius: '0',
    background: domainColor,
    flexShrink: 0,
   }} />

   <div style={{ flex: 1, minWidth: 0 }}>
    {hasLatex ? (
     <div className="latex-scroll-container">
      <div style={{ fontSize: '12px', fontWeight: 600, color: '#e8eaed', display: 'inline-block' }}>
       {model.name}
      </div>
     </div>
    ) : (
     <div style={{
      fontSize: '12px',
      fontWeight: 600,
      color: '#e8eaed',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
     }}>
      {model.name}
     </div>
    )}
    <div style={{
     fontSize: '10px',
     color: 'rgba(255,255,255,0.4)',
     whiteSpace: 'nowrap',
     overflow: 'hidden',
     textOverflow: 'ellipsis',
     marginTop: '2px',
    }}>
     {model.description}
    </div>
   </div>

   <div style={{
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
   }}>
    <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="xs" />
    <span style={{
     fontSize: '9px',
     fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
     color: '#4a5568',
     whiteSpace: 'nowrap',
    }}>
     {model.computeTime}
    </span>
   </div>

   <ChevronRight size={14} style={{ color: '#4a5568', flexShrink: 0 }} />
  </div>
 );
};
