import React from 'react';
import { ShieldAlert } from 'lucide-react';

export const ComplianceFooter: React.FC<{ onOpenTerms: () => void; onOpenPrivacy: () => void; onOpenRisk: () => void }> = ({ onOpenTerms, onOpenPrivacy, onOpenRisk }) => {
 const linkClass = "text-[10px] text-text-muted hover:text-emerald-400 transition-colors tracking-wider cursor-pointer";

 return (
  <footer className="w-full py-6 px-6" style={{ zIndex: 1, position: 'relative' }}>
   <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
    <div className="flex items-center gap-4">
     <span className="text-[10px] text-text-muted font-mono">&copy; {new Date().getFullYear()} Model Terminal â€” Institutional Quant Framework</span>
    </div>
    <div className="flex items-center gap-5">
     <button onClick={onOpenTerms} className={linkClass}>Terms of Service</button>
     <button onClick={onOpenPrivacy} className={linkClass}>Privacy Framework</button>
     <button
      onClick={onOpenRisk}
      className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#f43f5e] hover:text-[#ff6b9d] transition-colors cursor-pointer"
     >
      <ShieldAlert size={11} />
      FINANCIAL RISK DISCLAIMER
     </button>
    </div>
   </div>
  </footer>
 );
};
