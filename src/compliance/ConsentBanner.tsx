import React, { useState, useEffect } from 'react';
import { Shield, X } from 'lucide-react';
import { getPrivacyConsent } from './PrivacyFramework';

const BANNER_KEY = 'qnt_consent_banner_dismissed';

export const ConsentBanner: React.FC = () => {
 const [visible, setVisible] = useState(false);

 useEffect(() => {
  const dismissed = localStorage.getItem(BANNER_KEY) === 'true';
  const consent = getPrivacyConsent();
  if (!dismissed && !consent) {
   const timer = setTimeout(() => setVisible(true), 3000);
   return () => clearTimeout(timer);
  }
 }, []);

 if (!visible) return null;

 const handleDismiss = () => {
  setVisible(false);
  localStorage.setItem(BANNER_KEY, 'true');
 };

 const handleOpenSettings = () => {
  handleDismiss();
  const event = new CustomEvent('open-privacy-settings');
  window.dispatchEvent(event);
 };

 return (
  <div
   className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-md z-[105] rounded-none p-4 animate-in slide-in-from-bottom"
    style={{
     background: '#0a0b0d',
     border: '1px solid rgba(255,255,255,0.08)',
    }}
  >
   <div className="flex items-start gap-3">
     <Shield size={16} className="text-cyan-400 mt-0.5 flex-shrink-0" />
    <div className="flex-1 min-w-0">
     <p className="text-xs font-bold text-white tracking-tight mb-1">Cookie & Privacy Consent</p>
     <p className="text-[10px] text-white/40 leading-relaxed">
      Model Terminal uses minimal local storage for session management and anonymous telemetry to improve platform performance. Configure your preferences at any time.
     </p>
     <div className="flex items-center gap-2 mt-3">
      <button
       onClick={handleOpenSettings}
        className="px-3 py-1.5 rounded-none text-[9px] font-bold uppercase tracking-wider text-[#0a0b0d] transition-all"
        style={{ background: '#10b981' }}
      >
       Configure
      </button>
      <button
       onClick={handleDismiss}
       className="px-3 py-1.5 rounded-none text-[9px] font-bold uppercase tracking-wider text-white/40 transition-all"
       style={{ border: '1px solid rgba(255,255,255,0.08)' }}
      >
       Accept All
      </button>
     </div>
    </div>
    <button onClick={handleDismiss} className="p-0.5 rounded text-white/40 hover:text-white transition-colors flex-shrink-0">
     <X size={12} />
    </button>
   </div>
  </div>
 );
};
