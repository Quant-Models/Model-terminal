import React, { useState, useMemo } from 'react';
import { getDocForModel, type CodeSnippet } from './docRegistry';
import { Copy, Check, Terminal, Send, ChevronDown } from 'lucide-react';

interface APIPlaygroundProps {
 modelId: string | null;
}

export const APIPlayground: React.FC<APIPlaygroundProps> = ({ modelId }) => {
 const [activeLang, setActiveLang] = useState<string>('python');
 const [expandedId, setExpandedId] = useState<string | null>(null);
 const [copiedId, setCopiedId] = useState<string | null>(null);
 const [queryResult, setQueryResult] = useState<string | null>(null);

 const snippets: CodeSnippet[] = useMemo(() => {
  const doc = modelId ? getDocForModel(modelId) : null;
  return doc?.codeSnippets || [];
 }, [modelId]);

 const currentSnippet = snippets.find((s) => s.lang === activeLang) || snippets[0];

 const handleCopy = async (code: string, id: string) => {
  await navigator.clipboard.writeText(code);
  setCopiedId(id);
  setTimeout(() => setCopiedId(null), 2000);
 };

 const handleExecute = () => {
  setQueryResult(null);
  const delay = 600 + Math.random() * 400;
  setTimeout(() => {
   setQueryResult(
    JSON.stringify(
     {
      status: 'success',
      modelId: modelId || 'unknown',
      timestamp: new Date().toISOString(),
      result: {
       price: (Math.random() * 50 + 5).toFixed(4),
       delta: (Math.random() * 0.8 + 0.1).toFixed(4),
       gamma: (Math.random() * 0.05).toFixed(4),
       vega: (Math.random() * 0.3).toFixed(4),
       theta: (-Math.random() * 0.1).toFixed(4),
      },
     },
     null,
     2,
    ),
   );
  }, delay);
 };

 if (!currentSnippet) {
  return (
   <div className="rounded-none p-6 text-center" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
     <Terminal size={24} className="text-white/20 mx-auto mb-2" />
    <p className="text-[11px] text-white/40">Select a model to view executable code snippets</p>
   </div>
  );
 }

 return (
  <div className="space-y-3">
   <div className="flex items-center justify-between">
     <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
      <Terminal size={11} /> Sandbox Console
     </span>
    <div className="flex gap-1">
     {['python', 'curl', 'cpp', 'javascript'].filter((l) => snippets.some((s) => s.lang === l)).map((lang) => (
      <button
       key={lang}
       onClick={() => setActiveLang(lang)}
        className={`px-2 py-1 rounded text-[8px] font-bold uppercase tracking-wider transition-all ${
         activeLang === lang ? 'text-emerald-400' : 'text-white/40 hover:text-white'
        }`}
        style={activeLang === lang ? { background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' } : {}}
      >
       {lang}
      </button>
     ))}
    </div>
   </div>

   <div className="rounded-none overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
    <div className="relative">
     <pre className="text-[10px] font-mono leading-relaxed p-3 overflow-x-auto max-h-48" style={{ background: '#0a0b0d' }}>
      <code>{currentSnippet.code}</code>
     </pre>
     <button
      onClick={() => handleCopy(currentSnippet.code, `api-${activeLang}`)}
      className="absolute top-2 right-2 p-1 rounded text-white/40 hover:text-white transition-colors"
     >
      {copiedId === `api-${activeLang}` ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
     </button>
    </div>
   </div>

   <button
    onClick={handleExecute}
    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-none text-[10px] font-bold uppercase tracking-widest transition-all"
    style={{
     background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(5,150,105,0.05))',
     border: '1px solid rgba(16,185,129,0.2)',
      color: 'rgba(16,185,129,1)',
    }}
   >
    <Send size={11} />
    Execute Sandbox Query
   </button>

    {queryResult && (
     <div className="rounded-none overflow-hidden transition-all animate-in fade-in" style={{ border: '1px solid rgba(6,182,212,0.1)' }}>
      <div className="flex items-center justify-between px-3 py-2" style={{ background: 'rgba(6,182,212,0.03)' }}>
       <span className="text-[9px] font-mono text-cyan-400 uppercase tracking-wider">RESPONSE</span>
      <button
       onClick={() => handleCopy(queryResult, 'api-result')}
       className="p-0.5 rounded text-white/40 hover:text-white transition-colors"
      >
       {copiedId === 'api-result' ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
      </button>
     </div>
     <pre className="text-[10px] font-mono leading-relaxed p-3 overflow-x-auto" style={{ background: '#0a0b0d' }}>
      <code>{queryResult}</code>
     </pre>
    </div>
   )}
  </div>
 );
};
