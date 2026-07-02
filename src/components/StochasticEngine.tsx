import React, { useState, useRef, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ChevronDown, Check, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import 'echarts-gl';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

import { EngineModel, MODEL_DOCS } from '../shared/types/models';
import { MODEL_DESK_MAP, MODEL_DEFAULT_PARAMS, MODEL_PARAM_FIELDS, MODEL_FORMULA_MAP } from '../shared/engineModelConfig';
import { ParamInput } from './ParamInput';
import { ModelOutputsGrid } from './ModelOutputsGrid';
import { MathEngineDashboard } from './MathEngineDashboard';

const DESKS = (() => {
 const deskMap: Record<string, { value: string; label: string }[]> = {};
 for (const [modelId, deskLabel] of Object.entries(MODEL_DESK_MAP)) {
  if (!deskMap[deskLabel]) deskMap[deskLabel] = [];
  const name = MODEL_DOCS[modelId]?.name ?? modelId;
  deskMap[deskLabel].push({ value: modelId, label: name });
 }
 return Object.entries(deskMap).map(([label, options]) => ({ label, options }));
})();

const fmt = (s: string) => s.replace(/\\\\/g, '\\');

const ModelSelector = ({ value, onChange }: { value: EngineModel; onChange: (v: EngineModel) => void }) => {
 const [isOpen, setIsOpen] = useState(false);
 const [search, setSearch] = useState('');
 const ref = useRef<HTMLDivElement>(null);

 useEffect(() => {
  const handleClickOutside = (event: MouseEvent) => {
   if (ref.current && !ref.current.contains(event.target as Node)) {
    setIsOpen(false);
   }
  };
  document.addEventListener('mousedown', handleClickOutside);
  return () => document.removeEventListener('mousedown', handleClickOutside);
 }, []);

 useEffect(() => {
  if (!isOpen) setSearch('');
 }, [isOpen]);

 const selectedOption = DESKS.flatMap(d => d.options).find(o => o.value === value);

 const filteredDesks = useMemo(() => {
  if (!search) return DESKS;
  const q = search.toLowerCase();
  return DESKS
   .map(desk => ({
    ...desk,
    options: desk.options.filter(o =>
     o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)
    )
   }))
   .filter(desk => desk.options.length > 0);
 }, [search]);

 return (
  <div className="relative w-full" ref={ref}>
   <button
    onClick={() => setIsOpen(!isOpen)}
    className="w-full bg-[#1A2234] border border-white/5 text-white rounded px-2 py-1.5 text-xs outline-none uppercase font-bold tracking-widest cursor-pointer hover:bg-[#222B3E] flex justify-between items-center transition-colors"
   >
    <span className="truncate">{selectedOption?.label || 'Select Model'}</span>
    <ChevronDown size={14} className={`text-gray-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
   </button>
   {isOpen && (
    <div className="absolute top-full left-0 mt-1 w-72 bg-[#0a0b0d] border border-white/5 rounded z-50 max-h-[70vh] overflow-y-auto">
     <div className="sticky top-0 z-10 bg-[#0a0b0d] p-2 border-b border-white/5">
      <div className="flex items-center bg-[#0a0b0d] rounded px-2 py-1.5 border border-white/5">
       <Search size={12} className="text-gray-500 mr-2 flex-shrink-0" />
       <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search models..."
        className="bg-transparent text-[11px] text-white outline-none w-full placeholder:text-gray-600"
       />
      </div>
     </div>
     {filteredDesks.map(desk => (
      <div key={desk.label} className="border-b border-white/5 last:border-b-0">
       <div className="px-3 py-1.5 text-[10px] text-gray-500 font-bold uppercase tracking-wider bg-[#0a0b0d] sticky top-0 z-10 border-y border-white/5 -mt-px first:mt-0 first:border-t-0">
        {desk.label}
       </div>
       <div className="py-1">
        {desk.options.map(opt => (
         <button
          key={opt.value}
          className={`w-full flex items-center justify-between text-left px-4 py-2 min-h-[44px] md:min-h-0 text-xs transition-colors ${value === opt.value ? 'bg-[#10B981]/10 text-[#10B981] font-bold' : 'text-gray-300 hover:bg-[#1A2234] hover:text-white'}`}
          onClick={() => { onChange(opt.value as EngineModel); setIsOpen(false); }}
         >
          <span className="truncate">{opt.label}</span>
          {value === opt.value && <Check size={14} className="text-[#10B981] flex-shrink-0" />}
         </button>
        ))}
       </div>
      </div>
     ))}
    </div>
   )}
  </div>
 );
};

const DynamicParams = ({
 fields,
 params,
 onChange
}: {
 fields: { key: string; label: string; defaultVal: number | string; step?: number }[];
 params: Record<string, any>;
 onChange: (key: string, value: any) => void;
}) => (
 <div className="space-y-3 text-[10px]">
  {fields.map(p => {
   const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
   return (
    <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
     <span className="text-[#6B7280]">{p.label}</span>
     <ParamInput
      initialValue={String(val)}
      onChange={(newVal) => {
       const numeric = parseFloat(newVal);
       if (!isNaN(numeric)) {
        onChange(p.key, numeric);
       }
      }}
      className="bg-transparent text-right w-16 outline-none text-[#10B981]"
     />
    </div>
   );
  })}
 </div>
);

export const StochasticEngine: React.FC<{ initialModel?: string | null; hideSidebar?: boolean }> = ({ initialModel, hideSidebar }) => {
 const [activeModel, setActiveModel] = useState<EngineModel>((initialModel as EngineModel) || 'HESTON');
 const [resetKey, setResetKey] = useState(0);
 const [modelParams, setModelParams] = useState<Record<string, any>>({});

 const [isMobileParamsOpen, setIsMobileParamsOpen] = useState(false);
 const [isMathExpanded, setIsMathExpanded] = useState(false);

 const [financialParams, setFinancialParams] = useState({
  underlying_type: 'stock',
  asset_price: 100,
  volume: 100000,
  implied_volatility: 0.2,
  option_type: 'call',
 });

 const handleParamChange = (key: string, value: any) => {
  setModelParams(prev => ({ ...prev, [key]: value }));
 };

 const handleFinancialParamChange = (key: string, value: any) => {
  setFinancialParams(prev => ({ ...prev, [key]: value }));
 };

 useEffect(() => {
  const defaults = MODEL_DEFAULT_PARAMS[activeModel];
  setModelParams(defaults ? { ...defaults } : {});
 }, [activeModel, resetKey]);

 useEffect(() => {
  if (initialModel) {
   setActiveModel(initialModel as EngineModel);
  }
 }, [initialModel]);

 const fields = MODEL_PARAM_FIELDS[activeModel] ?? [];
 const formula = MODEL_FORMULA_MAP[activeModel];
 const doc = MODEL_DOCS[activeModel];
 const isGarch = activeModel === 'GARCH';

 const mergedParams = useMemo(() => ({
  ...modelParams,
  ...financialParams,
 }), [modelParams, financialParams]);

 return (
  <div className="flex flex-col lg:flex-row h-full w-full bg-[#0a0b0d] text-gray-200 font-mono md:overflow-hidden pb-16 md:pb-0">
   {!hideSidebar && (
    <div
     onClick={() => setIsMobileParamsOpen(!isMobileParamsOpen)}
     className="lg:hidden p-4 border-b border-white/5 bg-[#0a0b0d] flex justify-between items-center text-sm font-bold cursor-pointer shrink-0"
    >
      <span className="flex items-center text-white"> Engine Parameters</span>
      <ChevronDown className={`text-gray-400 transform transition-transform ${isMobileParamsOpen ? 'rotate-180' : ''}`} />
    </div>
   )}

   {!hideSidebar && (
    <div className={`${isMobileParamsOpen ? 'flex' : 'hidden'} lg:flex w-full lg:w-[360px] border-b lg:border-b-0 lg:border-r border-white/5 bg-[#0a0b0d] flex-col flex-shrink-0 lg:h-full lg:overflow-hidden`}>
     <div className="px-4 py-3 border-b border-white/5 shrink-0">
      <ModelSelector value={activeModel} onChange={setActiveModel} />
     </div>

     <div className={`flex-1 overflow-y-auto p-4 flex flex-col font-mono custom-scrollbar`}>
      <div className="space-y-4 mb-8">
       <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-2 pb-1 border-b border-white/5">Common Financial Parameters</div>
       <div className="space-y-3 text-[10px]">
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
         <span className="text-[#6B7280]">Underlying Type</span>
         <select
          value={financialParams.underlying_type}
          onChange={(e) => handleFinancialParamChange('underlying_type', e.target.value)}
          className="bg-transparent text-right outline-none text-[#10B981] text-[10px] w-20"
         >
          <option value="stock">Stock</option>
          <option value="crypto">Crypto</option>
          <option value="forex">Forex</option>
          <option value="index">Index</option>
         </select>
        </div>
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
         <span className="text-[#6B7280]">
          {financialParams.underlying_type === 'crypto' ? 'Crypto Price' :
           financialParams.underlying_type === 'forex' ? 'Forex Rate' :
           financialParams.underlying_type === 'index' ? 'Index Value' : 'Stock Price'}
         </span>
         <input
          type="text"
          value={financialParams.asset_price}
          onChange={(e) => {
           const v = parseFloat(e.target.value);
           if (!isNaN(v)) handleFinancialParamChange('asset_price', v);
          }}
          className="bg-transparent text-right w-16 outline-none text-[#10B981]"
         />
        </div>
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
         <span className="text-[#6B7280]">Volume</span>
         <input
          type="text"
          value={financialParams.volume}
          onChange={(e) => {
           const v = parseFloat(e.target.value);
           if (!isNaN(v)) handleFinancialParamChange('volume', v);
          }}
          className="bg-transparent text-right w-16 outline-none text-[#10B981]"
         />
        </div>
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
         <span className="text-[#6B7280]">Implied Vol (IV)</span>
         <input
          type="text"
          value={financialParams.implied_volatility}
          onChange={(e) => {
           const v = parseFloat(e.target.value);
           if (!isNaN(v)) handleFinancialParamChange('implied_volatility', v);
          }}
          className="bg-transparent text-right w-16 outline-none text-[#10B981]"
         />
        </div>
        <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
         <span className="text-[#6B7280]">Option Type</span>
         <select
          value={financialParams.option_type}
          onChange={(e) => handleFinancialParamChange('option_type', e.target.value)}
          className="bg-transparent text-right outline-none text-[#10B981] text-[10px] w-16"
         >
          <option value="call">Call</option>
          <option value="put">Put</option>
         </select>
        </div>
       </div>

       <div className="flex justify-between items-center mb-2 mt-4 pt-2 border-t border-white/5">
        <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Model Parameters</div>
        <button
         onClick={() => setResetKey(k => k + 1)}
         className="text-[10px] text-[#10B981] hover:text-white transition-colors"
        >
         Reset to Defaults
        </button>
       </div>
       {fields.length > 0 && (
        <DynamicParams fields={fields} params={modelParams} onChange={handleParamChange} />
       )}
       {isGarch && (
        <GarchStationarity params={modelParams} />
       )}
      </div>

      <div className="mt-auto">
       <div className="text-[10px] text-[#6B7280] font-bold uppercase tracking-wider mb-2 pb-2 border-b border-white/5">Native Mathematical Outputs</div>
       <ModelOutputsGrid model={activeModel} />
      </div>
     </div>
    </div>
   )}

   <div className="flex-1 flex flex-col lg:overflow-hidden bg-[#0B0C0E]">
    <div className="p-4 sm:p-6 border-b border-white/5 bg-[#0a0b0d] space-y-4">
     {doc && (
      <>
       <div>
        <h2 className="text-xl font-bold text-white mb-1 whitespace-nowrap overflow-hidden text-ellipsis">
         {doc.name}
        </h2>
        <div className="text-xs font-mono text-[#10B981]">{doc.cls}</div>
       </div>
       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mt-2">
        <div>
         <div className="text-[#6B7280] uppercase tracking-wider font-bold mb-1">Common Utility</div>
         <div className="text-gray-300 leading-relaxed">{doc.where}</div>
        </div>
        <div>
         <div className="text-[#6B7280] uppercase tracking-wider font-bold mb-1">Objective Function</div>
         <div className="text-gray-300 leading-relaxed">{doc.what}</div>
        </div>
       </div>
      </>
     )}

     <button
      onClick={() => setIsMathExpanded(!isMathExpanded)}
      className="lg:hidden w-full py-2 bg-[#0a0b0d] border border-white/5 text-xs font-bold text-white rounded-none flex items-center justify-center space-x-2"
     >
      <span>{isMathExpanded ? 'Hide Math Matrices' : 'Expand Math Matrices'}</span>
      <ChevronDown className={`w-4 h-4 transform transition-transform ${isMathExpanded ? 'rotate-180' : ''}`} />
     </button>
     {formula && (
      <div className={`bg-[#0a0b0d] p-3 rounded-none border border-white/5 ${isMathExpanded ? 'flex' : 'hidden lg:flex'} items-center justify-center text-sm relative overflow-hidden group`}>
       <div className="absolute inset-0 bg-gradient-to-br from-[#10B981]/5 to-transparent pointer-events-none" />
       <div className="pillar1-classic-typeset relative z-10 w-full overflow-x-auto overflow-y-hidden custom-scrollbar pb-1">
           <BlockMath math={fmt(formula)} />
       </div>
      </div>
     )}
    </div>

    <div className={`flex-1 p-0 relative lg:overflow-hidden flex flex-col min-h-[450px] lg:min-h-0`}>
     <MathEngineDashboard model={activeModel} params={mergedParams} />
    </div>
   </div>
  </div>
 );
};

const GarchStationarity = ({ params }: { params: Record<string, any> }) => {
 const alphaVal = params.alpha !== undefined ? params.alpha : 0.15;
 const betaVal = params.beta !== undefined ? params.beta : 0.82;
 const persistence = alphaVal + betaVal;
 const isStationary = persistence < 1.0;

 return (
   <div className={`pillar1-classic-typeset mt-4 p-2 rounded text-center border ${
    isStationary
     ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#10B981]'
     : 'bg-[#F43F5E]/10 border-[#F43F5E]/40 text-[#F43F5E]'
   }`}>
    <span className="font-bold">Stationarity: <InlineMath math={'\\alpha + \\beta < 1'} /> ({persistence.toFixed(4)})</span>
   </div>
 );
};
