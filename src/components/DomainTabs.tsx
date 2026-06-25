import React, { useRef, useEffect } from 'react';
import type { FinancialDomain } from '../shared/types/models';
import { DOMAIN_SHORT_LABELS, DOMAIN_COLORS } from '../shared/types/models';

interface DomainTabsProps {
 domains: FinancialDomain[];
 activeDomain: FinancialDomain | 'ALL';
 onSelect: (domain: FinancialDomain | 'ALL') => void;
 modelCounts: Record<string, number>;
}

export const DomainTabs: React.FC<DomainTabsProps> = ({ domains, activeDomain, onSelect, modelCounts }) => {
 const scrollRef = useRef<HTMLDivElement>(null);
 const activeRef = useRef<HTMLButtonElement>(null);

 // Auto-scroll to active tab
 useEffect(() => {
  if (activeRef.current && scrollRef.current) {
   const container = scrollRef.current;
   const tab = activeRef.current;
   const scrollLeft = tab.offsetLeft - container.offsetWidth / 2 + tab.offsetWidth / 2;
   container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
  }
 }, [activeDomain]);

 const totalCount = Object.values(modelCounts).reduce((a, b) => a + b, 0);

 return (
  <div className="sticky top-0 z-30 orbital-hud overflow-x-hidden" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
   <div
    ref={scrollRef}
    className="overflow-x-auto touch-scroll"
    style={{ WebkitOverflowScrolling: 'touch' }}
   >
   <div className="flex items-center space-x-1 px-4 py-2" style={{ width: 'max-content', minWidth: '100%' }}>
    {/* ALL Tab */}
    <button
     ref={activeDomain === 'ALL' ? activeRef : undefined}
     id="domain-tab-all"
     onClick={() => onSelect('ALL')}
     className={`flex-shrink-0 flex items-center space-x-1.5 px-3 py-2 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all duration-250 ${
      activeDomain === 'ALL'
       ? 'text-[#06b6d4] border-b border-[#06b6d4]'
       : 'text-white/40 hover:text-white/70'
     }`}
    >
     <span>All</span>
     <span
      className={`text-[9px] font-mono px-1.5 py-0.5 rounded-none ${
       activeDomain === 'ALL'
        ? 'text-[#06b6d4]'
        : 'text-white/40'
      }`}
     >
      {totalCount}
     </span>
    </button>

    {/* Separator */}
    <div className="w-px h-5 bg-white/5 flex-shrink-0 mx-1" />

    {/* Domain Tabs */}
    {domains.map((domain) => {
     const isActive = activeDomain === domain;
     const color = DOMAIN_COLORS[domain] || '#10b981';
     const label = DOMAIN_SHORT_LABELS[domain] || domain;
     const count = modelCounts[domain] || 0;

     return (
      <button
       key={domain}
       ref={isActive ? activeRef : undefined}
       id={`domain-tab-${domain.replace(/\s+/g, '-').toLowerCase()}`}
       onClick={() => onSelect(domain)}
       className={`flex-shrink-0 flex items-center space-x-1.5 px-3 py-2 rounded-none text-[11px] font-bold uppercase tracking-wider transition-all duration-250 ${
        isActive
         ? 'border-b border-[#06b6d4]'
         : 'text-white/40 hover:text-white/70'
       }`}
       style={
        isActive
         ? {
           color: color,
          }
         : undefined
       }
      >
       <span>{label}</span>
       <span
        className={`text-[9px] font-mono px-1.5 py-0.5 rounded-none ${
         isActive ? 'text-[#06b6d4]' : 'text-white/40'
        }`}
       >
        {count}
       </span>
      </button>
     );
    })}
   </div>
   </div>
  </div>
 );
};
