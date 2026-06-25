import React, { useState } from 'react';
import { Shield, ShieldCheck, Eye, Trash2, Download, X } from 'lucide-react';
import { useAuditStore } from './auditStore';

type ConsentStatus = 'GRANTED' | 'DENIED' | 'NOT_SET';

interface PrivacyState {
 telemetryOptIn: ConsentStatus;
 dataRetentionDays: number;
 gdprRequested: boolean;
 ccpaOptOut: boolean;
}

const PRIVACY_KEY = 'qnt_privacy_settings';

function loadPrivacy(): PrivacyState {
 try {
  const raw = localStorage.getItem(PRIVACY_KEY);
  if (raw) return JSON.parse(raw);
 } catch { }
 return { telemetryOptIn: 'NOT_SET', dataRetentionDays: 90, gdprRequested: false, ccpaOptOut: false };
}

function savePrivacy(state: PrivacyState) {
 localStorage.setItem(PRIVACY_KEY, JSON.stringify(state));
}

export function getPrivacyConsent(): boolean {
 const state = loadPrivacy();
 return state.telemetryOptIn === 'GRANTED';
}

interface PrivacyFrameworkProps {
 isOpen: boolean;
 onClose: () => void;
}

export const PrivacyFramework: React.FC<PrivacyFrameworkProps> = ({ isOpen, onClose }) => {
 const [state, setState] = useState<PrivacyState>(loadPrivacy);
 const [erasureRequested, setErasureRequested] = useState(false);
 const exportAuditLog = useAuditStore((s) => s.exportAuditLog);

 if (!isOpen) return null;

 const updateState = (partial: Partial<PrivacyState>) => {
  const next = { ...state, ...partial };
  setState(next);
  savePrivacy(next);
 };

 const handleDataErasure = () => {
  localStorage.removeItem(PRIVACY_KEY);
  localStorage.removeItem('qnt_audit_log');
  localStorage.removeItem('qnt_active_user');
  localStorage.removeItem('qnt_usage_meter');
  setErasureRequested(true);
  updateState({ telemetryOptIn: 'DENIED', gdprRequested: true });
 };

 const handleDataExport = () => {
  const audit = exportAuditLog();
  const payload = { exportedAt: new Date().toISOString(), audit, privacy: state };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `model-terminal-data-export-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
 };

 return (
  <div
   className="fixed inset-0 z-[100] flex items-center justify-center p-4"
   onClick={(e) => { if (e.target === (e.currentTarget)) onClose(); }}
    style={{ background: 'rgba(10, 11, 13, 0.8)' }}
  >
   <div
    className="relative w-full max-w-lg rounded-none p-6 sm:p-8 transition-all"
     style={{
      background: '#0a0b0d',
      border: '1px solid rgba(255,255,255,0.06)',
     }}
   >
    <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-none text-text-muted hover:text-white hover:bg-white/5 transition-all">
     <X size={16} />
    </button>

    <div className="flex items-center gap-3 mb-6">
      <div className="w-10 h-10 rounded-none flex items-center justify-center" style={{
       background: 'rgba(139,92,246,0.1)',
       border: '1px solid rgba(139,92,246,0.2)',
      }}>
       <Shield size={18} className="text-violet-500" />
     </div>
     <div>
      <h2 className="text-lg font-bold text-white tracking-tight">Privacy & Data Sovereignty</h2>
      <p className="text-[11px] text-text-muted mt-0.5">GDPR · CCPA · Cross-Border Compliance</p>
     </div>
    </div>

    <div className="space-y-5">
     <div className="rounded-none p-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center justify-between mb-3">
       <div className="flex items-center gap-2">
         <Eye size={13} className="text-cyan-400" />
        <span className="text-xs font-bold text-white uppercase tracking-wider">Anonymous Telemetry</span>
       </div>
       <span
        className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${
         state.telemetryOptIn === 'GRANTED'
          ? 'text-emerald-400'
          : state.telemetryOptIn === 'DENIED'
           ? 'text-rose-400'
           : 'text-amber-400'
        }`}
        style={{
         border: `1px solid ${
          state.telemetryOptIn === 'GRANTED'
           ? 'rgba(52,211,153,0.2)'
           : state.telemetryOptIn === 'DENIED'
            ? 'rgba(244,63,94,0.2)'
            : 'rgba(245,158,11,0.2)'
         }`,
        }}
       >
        {state.telemetryOptIn === 'GRANTED' ? 'Opted In' : state.telemetryOptIn === 'DENIED' ? 'Opted Out' : 'Not Set'}
       </span>
      </div>
      <p className="text-[10px] text-white/40 mb-3 leading-relaxed">
       Share anonymous parameter configurations and usage patterns to help improve model accuracy and platform performance. No personally identifiable information is collected.
      </p>
      <div className="flex gap-2">
       <button
        onClick={() => updateState({ telemetryOptIn: 'GRANTED' })}
        className={`flex-1 py-2 rounded-none text-[10px] font-bold uppercase tracking-wider transition-all ${
         state.telemetryOptIn === 'GRANTED' ? 'bg-emerald-500/10 text-emerald-400' : 'text-white/40 hover:text-white'
        }`}
        style={state.telemetryOptIn === 'GRANTED' ? { border: '1px solid rgba(52,211,153,0.2)' } : {}}
       >
        <ShieldCheck size={10} className="inline mr-1" /> Opt In
       </button>
       <button
        onClick={() => updateState({ telemetryOptIn: 'DENIED' })}
        className={`flex-1 py-2 rounded-none text-[10px] font-bold uppercase tracking-wider transition-all ${
         state.telemetryOptIn === 'DENIED' ? 'bg-rose-500/10 text-rose-400' : 'text-white/40 hover:text-white'
        }`}
        style={state.telemetryOptIn === 'DENIED' ? { border: '1px solid rgba(244,63,94,0.2)' } : {}}
       >
        <Shield size={10} className="inline mr-1" /> Opt Out
       </button>
      </div>
     </div>

     <div className="rounded-none p-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center gap-2 mb-2">
       <Trash2 size={13} className="text-rose-400" />
       <span className="text-xs font-bold text-white uppercase tracking-wider">Data Erasure</span>
      </div>
      <p className="text-[10px] text-white/40 mb-3 leading-relaxed">
       Exercise your GDPR/CCPA right to erasure. This will permanently delete all locally stored usage data, audit logs, and preferences.
      </p>
      {erasureRequested ? (
       <div className="rounded-none p-3 text-center" style={{ background: 'rgba(52,211,153,0.06)', border: '1px solid rgba(52,211,153,0.12)' }}>
        <ShieldCheck size={14} className="text-emerald-400 mx-auto mb-1" />
        <p className="text-[10px] text-emerald-300 font-bold">Erasure request submitted. Local data cleared.</p>
       </div>
      ) : (
       <button
        onClick={handleDataErasure}
        className="w-full py-2 rounded-none text-[10px] font-bold uppercase tracking-wider text-rose-400 transition-all"
        style={{ border: '1px solid rgba(244,63,94,0.2)' }}
       >
        <Trash2 size={10} className="inline mr-1" /> Request Data Erasure
       </button>
      )}
     </div>

     <div className="rounded-none p-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center gap-2 mb-2">
        <Download size={13} className="text-cyan-400" />
       <span className="text-xs font-bold text-white uppercase tracking-wider">Data Portability</span>
      </div>
      <p className="text-[10px] text-white/40 mb-3 leading-relaxed">
       Download a complete archive of your audit trail and privacy preferences in machine-readable JSON format.
      </p>
      <button
       onClick={handleDataExport}
        className="w-full py-2 rounded-none text-[10px] font-bold uppercase tracking-wider text-cyan-400 transition-all"
        style={{ border: '1px solid rgba(6,182,212,0.2)' }}
      >
       <Download size={10} className="inline mr-1" /> Export My Data
      </button>
     </div>
    </div>
   </div>
  </div>
 );
};
