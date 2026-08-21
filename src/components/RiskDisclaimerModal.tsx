import React, { useRef } from 'react';
import { X, ShieldAlert } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useOverlayRegistration } from '../hooks/useOverlayRegistration';

export const RiskDisclaimerModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
 const closeBtnRef = useRef<HTMLButtonElement>(null);
 const titleId = 'risk-disclaimer-title';
 const descId = 'risk-disclaimer-desc';

 // Focus containment: Tab cycles inside the dialog; focus returns to the
 // invoking element when it unmounts. Esc handled by the global overlay stack.
 const trapRef = useFocusTrap<HTMLDivElement>(isOpen, { initialFocusRef: closeBtnRef });
 useOverlayRegistration('risk-disclaimer', onClose, isOpen);

 if (!isOpen) return null;

 return (
  <div
   className="fixed inset-0 z-[100] flex items-center justify-center p-4"
   onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
   style={{ background: 'rgba(5, 8, 20, 0.8)', backdropFilter: 'blur(12px)' }}
  >
   <div
    ref={trapRef}
    role="dialog"
    aria-modal="true"
    aria-labelledby={titleId}
    aria-describedby={descId}
    className="relative w-full max-w-lg rounded-none p-8 transition-all duration-300"
    style={{
     background: 'rgba(15, 23, 42, 0.92)',
     border: '1px solid rgba(255,255,255,0.08)',
     backdropFilter: 'blur(24px)',
     boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
    }}
   >
    <button ref={closeBtnRef} onClick={onClose} aria-label="Close risk disclaimer" className="absolute top-4 right-4 p-1.5 rounded-none text-text-muted hover:text-white hover:bg-white/5 transition-all">
     <X size={16} aria-hidden="true" />
    </button>

    <div className="flex items-center gap-3 mb-6">
     <div className="w-10 h-10 rounded-none flex items-center justify-center" style={{
      background: 'rgba(244, 63, 94, 0.1)',
      border: '1px solid rgba(244, 63, 94, 0.2)',
     }}>
      <ShieldAlert size={18} aria-hidden="true" className="text-[#f43f5e]" />
     </div>
     <div>
      <h2 id={titleId} className="text-lg font-bold text-white tracking-tight">Financial Risk Disclaimer</h2>
      <p className="text-[11px] text-text-muted mt-0.5">Model Terminal — Institutional Use Only</p>
     </div>
    </div>

    <div id={descId} className="space-y-4 text-sm text-text-secondary leading-relaxed">
     <p>
      Quantitative modeling involves substantial downside hazards. Past performance simulated within these 80 engines is not indicative of future market returns.
     </p>
     <p>
      All models and analytics provided through this terminal are for informational and educational purposes only. They do not constitute financial advice, investment recommendations, or solicitation to trade.
     </p>
     <p>
      Users of this platform assume full responsibility for any financial decisions, trading strategies, or allocation models derived from the system. The developers, operators, and affiliated institutions shall not be held liable for any losses, damages, or adverse outcomes resulting from the use of the platform.
     </p>
     <p>
      No guarantee is made regarding the accuracy, completeness, or timeliness of the data, calculations, or model outputs. Users are strongly advised to validate all results with alternative sources and licensed financial professionals before deployment in live markets.
     </p>
     <div className="pt-2 border-t border-white/5 flex items-center gap-2 text-[10px] text-text-muted">
      <ShieldAlert size={10} aria-hidden="true" />
      <span>By continuing to use this terminal you acknowledge these terms.</span>
     </div>
    </div>
   </div>
  </div>
 );
};
