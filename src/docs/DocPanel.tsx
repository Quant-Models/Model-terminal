import React, { useEffect, useState } from 'react';
import type { ModelDoc } from './registry';
import { getDocForModelAsync } from '../registries/docs/loaders';
import { Book, FileText, Code, ChevronDown, ExternalLink, Copy, Check, Terminal } from 'lucide-react';

interface DocPanelProps {
 modelId: string | null;
 isOpen: boolean;
 onClose: () => void;
}

export const DocPanel: React.FC<DocPanelProps> = ({ modelId, isOpen, onClose }) => {
 const [expandedProof, setExpandedProof] = useState<number | null>(null);
 const [expandedCode, setExpandedCode] = useState<string | null>(null);
 const [copiedId, setCopiedId] = useState<string | null>(null);

 // Docs load per-domain via dynamic import; keep the panel responsive with a
 // loading state instead of flashing the empty view while chunks resolve.
 const [doc, setDoc] = useState<ModelDoc | null>(null);
 const [loading, setLoading] = useState(false);

 useEffect(() => {
  let active = true;
  setDoc(null);
  if (!modelId) {
   setLoading(false);
   return;
  }
  setLoading(true);
  getDocForModelAsync(modelId).then((entry) => {
   if (active) {
    setDoc(entry);
    setLoading(false);
   }
  });
  return () => {
   active = false;
  };
 }, [modelId]);

 if (!isOpen) return null;

 const handleCopy = async (code: string, id: string) => {
 await navigator.clipboard.writeText(code);
 setCopiedId(id);
 setTimeout(() => setCopiedId(null), 2000);
 };

 return (
 <div
  className="fixed inset-y-0 right-0 w-full max-w-xl z-[80] flex flex-col transition-transform duration-300"
   style={{
   transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
   background: '#0a0b0d',
   borderLeft: '1px solid rgba(255,255,255,0.06)',
   }}
 >
  <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
  <div className="flex items-center gap-2.5">
   <Book size={14} className="text-cyan-400" />
   <span className="text-xs font-bold text-white uppercase tracking-wider">Documentation</span>
  </div>
  <div className="flex items-center gap-2">
   {doc && (
     <span className="text-[9px] px-2 py-0.5 font-mono text-white/40" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
    {doc.domain}
   </span>
   )}
   <button onClick={onClose} aria-label="Close documentation" className="p-1 rounded text-white/40 hover:text-white transition-colors">
   <ChevronDown size={14} />
   </button>
  </div>
  </div>

  <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-6">
  {!doc ? (
   loading ? (
    <div className="flex flex-col items-center justify-center h-full text-center">
     <div className="w-5 h-5 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin mb-3" />
     <p className="text-[10px] font-mono text-white/40 tracking-widest">LOADING DOCUMENTATION…</p>
    </div>
   ) : (
    <div className="flex flex-col items-center justify-center h-full text-center">
     <FileText size={28} className="text-white/20 mb-3" />
     <p className="text-xs font-bold text-white/40 uppercase tracking-wider">No Documentation</p>
     <p className="text-[10px] text-white/40 mt-1 font-mono">Select a model to view its documentation</p>
    </div>
   )
  ) : (
   <>
   <div>
    <h2 className="text-base font-bold text-white tracking-tight mb-1">{doc.title}</h2>
    <div className="flex items-center gap-2">
     <span className="text-[10px] font-mono text-cyan-400">{doc.modelId}</span>
     <span className="text-[8px] text-white/40">|</span>
    <span className="text-[10px] text-white/40">{doc.domain}</span>
    </div>
   </div>

   <section>
     <h3 className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-3 flex items-center gap-1.5">
     <Book size={11} /> Mathematical Proofs
     </h3>
    <div className="space-y-1.5">
    {doc.proofs.map((proof, idx) => (
     <div
     key={idx}
     className="rounded-none px-3 py-2 cursor-pointer transition-all"
     style={{
      background: expandedProof === idx ? 'rgba(16,185,129,0.04)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${
      expandedProof === idx ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.04)'
      }`,
     }}
     onClick={() => setExpandedProof(expandedProof === idx ? null : idx)}
     >
     <p className="text-[11px] text-white/40 font-mono leading-relaxed">{proof}</p>
     </div>
    ))}
    </div>
   </section>

   <section>
     <h3 className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 mb-3 flex items-center gap-1.5">
     <FileText size={11} /> Parameter Definitions
     </h3>
    <div className="space-y-1.5">
    {doc.params.map((p, idx) => (
     <div
     key={idx}
     className="rounded-none px-3 py-2.5 grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-1 items-center"
     style={{ border: '1px solid rgba(255,255,255,0.04)' }}
     >
     <span className="text-xs font-bold font-mono text-emerald-400">{p.symbol}</span>
     <span className="text-[10px] text-white/40">{p.definition}</span>
     <span className="text-[8px] font-mono text-white/40 text-right">{p.typicalRange}</span>
     </div>
    ))}
    </div>
   </section>

   <section>
     <h3 className="text-[10px] font-bold uppercase tracking-wider text-violet-500 mb-3 flex items-center gap-1.5">
     <ExternalLink size={11} /> Whitepapers
     </h3>
    <div className="space-y-2">
    {doc.whitepapers.map((wp, idx) => (
     <div
     key={idx}
     className="rounded-none px-3 py-2.5"
     style={{ border: '1px solid rgba(255,255,255,0.04)' }}
     >
     <p className="text-[11px] font-bold text-white">{wp.title}</p>
     <p className="text-[9px] text-white/40 mt-0.5">{wp.authors} · {wp.year}</p>
     <p className="text-[10px] text-white/40 mt-1">{wp.description}</p>
     </div>
    ))}
    </div>
   </section>

   <section>
     <h3 className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-3 flex items-center gap-1.5">
     <Terminal size={11} /> Live API Playground
     </h3>
    <div className="space-y-2">
    {doc.codeSnippets.map((snippet, idx) => {
     const snippetId = `${doc.modelId}-${idx}`;
     const isExpanded = expandedCode === snippetId;
     return (
     <div
      key={idx}
      className="rounded-none overflow-hidden transition-all"
      style={{ border: '1px solid rgba(255,255,255,0.06)' }}
     >
      <button
      onClick={() => setExpandedCode(isExpanded ? null : snippetId)}
      className="w-full flex items-center justify-between px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider"
      style={{ background: 'rgba(255,255,255,0.02)' }}
      >
      <span className="flex items-center gap-2">
       <Code size={11} className="text-emerald-400" />
       {snippet.label}
      </span>
      <span className="text-[8px] px-1.5 py-0.5 rounded font-mono text-white/40" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
       {snippet.lang}
      </span>
      </button>
      {isExpanded && (
      <div className="relative">
       <pre className="text-[10px] font-mono leading-relaxed p-3 overflow-x-auto" style={{ background: '#0a0b0d' }}>
       <code>{snippet.code}</code>
       </pre>
       <button
       onClick={() => handleCopy(snippet.code, snippetId)}
       className="absolute top-2 right-2 p-1 rounded text-white/40 hover:text-white transition-colors"
       title="Copy to clipboard"
       >
       {copiedId === snippetId ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
       </button>
      </div>
      )}
     </div>
     );
    })}
    </div>
   </section>
   </>
  )}
  </div>
 </div>
 );
};
