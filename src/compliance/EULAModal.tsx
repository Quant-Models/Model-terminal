import React, { useEffect, useRef, useState } from 'react';
import { Shield, ShieldAlert, X, FileText } from 'lucide-react';

const EULA_STORAGE_KEY = 'qnt_eula_accepted_v2';

interface EULAModalProps {
 isOpen: boolean;
 onAccept: () => void;
 onDecline: () => void;
}

export const EULAModal: React.FC<EULAModalProps> = ({ isOpen, onAccept, onDecline }) => {
 const overlayRef = useRef<HTMLDivElement>(null);
 const [hasScrolled, setHasScrolled] = useState(false);
 const contentRef = useRef<HTMLDivElement>(null);

 useEffect(() => {
  if (!isOpen) return;
  setHasScrolled(false);
  const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onDecline(); };
  window.addEventListener('keydown', handler);
  document.body.style.overflow = 'hidden';
  return () => {
   window.removeEventListener('keydown', handler);
   document.body.style.overflow = '';
  };
 }, [isOpen, onDecline]);

 const handleScroll = () => {
  const el = contentRef.current;
  if (!el || hasScrolled) return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
   setHasScrolled(true);
  }
 };

 if (!isOpen) return null;

 return (
  <div
   ref={overlayRef}
   className="fixed inset-0 z-[110] flex items-center justify-center p-4"
   onClick={(e) => { if (e.target === overlayRef.current) onDecline(); }}
    style={{ background: 'rgba(10, 11, 13, 0.85)' }}
  >
   <div
    className="relative w-full max-w-2xl rounded-none flex flex-col max-h-[85vh] transition-all"
     style={{
      background: '#0a0b0d',
      border: '1px solid rgba(255,255,255,0.06)',
     }}
   >
    <div className="flex items-center gap-3 p-6 pb-4 border-b border-white/5">
     <div className="w-10 h-10 rounded-none flex items-center justify-center" style={{
      background: 'rgba(244, 63, 94, 0.1)',
      border: '1px solid rgba(244, 63, 94, 0.2)',
     }}>
      <ShieldAlert size={18} className="text-[#f43f5e]" />
     </div>
     <div>
      <h2 className="text-lg font-bold text-white tracking-tight">Institutional End User License Agreement</h2>
      <p className="text-[11px] text-text-muted mt-0.5">Model Terminal — Binding Legal Terms</p>
     </div>
    </div>

    <div
     ref={contentRef}
     className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-[11px] text-white/40 leading-relaxed custom-scrollbar"
     onScroll={handleScroll}
    >
     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
       <FileText size={11} className="text-cyan-400" /> 1. License Grant
      </h3>
      <p>This Institutional End User License Agreement ("EULA") is a binding contract between you ("Licensee") and Model Terminal Inc. ("Licensor") governing the use of the Model Terminal quantitative finance platform, including all associated software, models, datasets, and documentation ("Platform").</p>
      <p>Subject to payment of applicable fees and compliance with this EULA, Licensor grants Licensee a non-exclusive, non-transferable, revocable license to access and use the Platform solely for internal business purposes.</p>
     </section>

     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <Shield size={11} className="text-emerald-400" /> 2. Financial Liability Waiver
      </h3>
      <p className="font-semibold text-amber-300">THE PLATFORM PROVIDES MATHEMATICAL MODELS FOR INFORMATIONAL AND EDUCATIONAL PURPOSES ONLY. MODEL OUTPUTS DO NOT CONSTITUTE FORMAL INVESTMENT ADVICE, RECOMMENDATIONS, OR SOLICITATIONS TO TRADE.</p>
      <p>Licensee assumes full responsibility for any financial decisions, trading strategies, portfolio allocations, or risk management actions derived from Platform outputs. Licensor shall not be held liable for any direct, indirect, incidental, special, consequential, or punitive damages arising from the use or inability to use the Platform, including but not limited to trading losses, data inaccuracies, or system downtime.</p>
      <p>Simulated past performance is not indicative of future market returns. All outputs must be validated with alternative sources and licensed financial professionals before deployment in live markets.</p>
     </section>

     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
       <ShieldAlert size={11} className="text-[#f43f5e]" /> 3. Regulatory Compliance
      </h3>
      <p>Licensee represents and warrants that it is either (a) a qualified institutional buyer, (b) an accredited investor as defined under applicable securities laws, or (c) accessing the Platform for academic research purposes only.</p>
      <p>The Platform is not registered with the U.S. Securities and Exchange Commission, the Financial Industry Regulatory Authority, or any equivalent regulatory body. Licensee shall not hold out any Platform output as registered investment advice or as a substitute for professional financial consultation.</p>
     </section>

     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <FileText size={11} className="text-emerald-400" /> 4. Data Privacy & Sovereignty
      </h3>
      <p>Licensor processes personal data in accordance with its Privacy Policy. Licensee acknowledges that model parameters, usage patterns, and telemetry data may be collected to improve Platform performance. Licensee may opt out of telemetry sharing via the Privacy Settings panel.</p>
      <p>For GDPR and CCPA compliance, Licensee may request full data erasure via the Data Sovereignty interface. Cross-border data transfers are governed by Standard Contractual Clauses and applicable data protection frameworks.</p>
     </section>

     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <Shield size={11} className="text-violet-500" /> 5. Intellectual Property
      </h3>
      <p>All mathematical models, algorithms, visualization engines, and platform code are proprietary to Licensor and protected by copyright, trade secret, and patent laws. Licensee shall not reverse-engineer, decompile, or attempt to extract source code from the Platform.</p>
      <p>Model outputs generated by the Platform remain the property of Licensee, subject to the license restrictions herein.</p>
     </section>

     <section>
      <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <FileText size={11} className="text-emerald-400" /> 6. Term & Termination
      </h3>
      <p>This EULA remains effective until terminated. Licensor may terminate this agreement immediately if Licensee breaches any term. Upon termination, Licensee must cease all use of the Platform and destroy any copies.</p>
     </section>

     <div className="pt-2 text-[10px] text-text-muted italic border-t border-white/5">
      By accepting this agreement, you acknowledge that you have read, understood, and agree to be bound by all terms and conditions herein.
     </div>
    </div>

    <div className="p-6 pt-4 border-t border-white/5 space-y-3">
     {!hasScrolled && (
      <p className="text-[10px] text-amber-400/80 text-center">
       Please scroll through the full agreement to enable acceptance
      </p>
     )}
     <div className="flex gap-3">
      <button
       onClick={onDecline}
       className="flex-1 py-3 rounded-none text-[11px] font-bold uppercase tracking-widest text-white/40 transition-all"
       style={{ border: '1px solid rgba(255,255,255,0.08)' }}
      >
       Decline
      </button>
      <button
       onClick={hasScrolled ? onAccept : undefined}
       disabled={!hasScrolled}
       className="flex-1 py-3 rounded-none text-[11px] font-bold uppercase tracking-widest text-[#0a0b0d] transition-all"
       style={{
       background: hasScrolled
        ? 'linear-gradient(135deg, #10b981, #059669)'
        : 'rgba(255,255,255,0.05)',
        opacity: hasScrolled ? 1 : 0.4,
        cursor: hasScrolled ? 'pointer' : 'not-allowed',
       }}
      >
       Accept & Continue
      </button>
     </div>
     <p className="text-[9px] text-text-muted text-center">
      By accepting, you consent to the terms above. This agreement is governed by the laws of the State of Delaware.
     </p>
    </div>
   </div>
  </div>
 );
};

export function isEULAAccepted(): boolean {
 return localStorage.getItem(EULA_STORAGE_KEY) === 'true';
}

export function acceptEULA(): void {
 localStorage.setItem(EULA_STORAGE_KEY, 'true');
}

export function declineEULA(): void {
 localStorage.removeItem(EULA_STORAGE_KEY);
}
