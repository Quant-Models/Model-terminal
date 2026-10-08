import React, { ReactNode } from 'react';
import { ArrowLeft, TrendingUp, Zap } from 'lucide-react';
import { WorkspaceTransparencyBar } from './WorkspaceTransparencyBar';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { MobileModelTerminal } from './mobile/MobileModelTerminal';

export interface AbstractModelLayoutProps {
  title: string;
  description: string;
  icon?: string;
  onBack?: () => void;
  modelId?: string;

  parameterControls?: ReactNode;
  outputPanel?: ReactNode;
  outputsGrid?: Array<{ label: string; value: string | number; color?: string }>;
  chartSection?: ReactNode;
  chartHeader?: ReactNode;
  chartFooter?: ReactNode;

  governingEquation?: ReactNode;

  errors?: string[];
  warnings?: string[];
  status?: 'nominal' | 'warning' | 'error';

  latency?: string;

  headerExtra?: ReactNode;
}

export const AbstractModelLayout: React.FC<AbstractModelLayoutProps> = ({
  title,
  description,
  icon = '◆',
  onBack,
  modelId,
  parameterControls,
  outputPanel,
  outputsGrid = [],
  chartSection,
  chartHeader,
  chartFooter,
  governingEquation,
  errors = [],
  warnings = [],
  status = 'nominal',
  latency = '0.42ms',
  headerExtra,
}) => {
  const isMobile = useIsMobileViewport();

  if (isMobile) {
    return (
      <MobileModelTerminal
        title={title}
        description={description}
        modelId={modelId}
        onBack={onBack}
        governingEquation={governingEquation}
        parameterControls={parameterControls}
        outputPanel={outputPanel}
        outputsGrid={outputsGrid}
        chartSection={chartSection}
        errors={errors}
        warnings={warnings}
        status={status}
      />
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">

        {/* HEADER */}
        <div className="border border-white/5 p-4 flex items-center gap-4">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div
            className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold"
            style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            {icon}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">{title}</h1>
            <p className="text-sm text-white/40">{description}</p>
          </div>
          <div className="ml-auto hidden sm:flex items-center gap-3">
            {headerExtra}
            <span className="text-[10px] font-mono text-white/40">ENGINE LATENCY:</span>
            <span className="text-xs font-mono font-bold text-emerald-400">{latency}</span>
          </div>
        </div>

        {/* EXECUTION GRADE + ASSUMPTIONS */}
        {modelId && (
          <div className="pt-3">
            <WorkspaceTransparencyBar modelId={modelId} modelName={title} />
          </div>
        )}

        {/* GOVERNING EQUATION */}
        {governingEquation && (
          <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
            {governingEquation}
          </div>
        )}

        {/* ERROR / WARNING BANNERS */}
        {status === 'error' && errors.length > 0 && (
          <div className="bg-[#0a0b0d] border border-rose-500/30 p-5 text-center">
            <div className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest">
              [ SYSTEM ERROR ]
            </div>
            {errors.map((err, i) => (
              <p key={i} className="text-xs text-white/40 font-mono mt-1">{err}</p>
            ))}
          </div>
        )}

        {status === 'warning' && warnings.length > 0 && (
          <div className="bg-[#0a0b0d] border border-amber-400/30 p-5 text-center">
            <div className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">
              [ WARNING ]
            </div>
            {warnings.map((warn, i) => (
              <p key={i} className="text-xs text-white/40 font-mono mt-1">{warn}</p>
            ))}
          </div>
        )}

        {/* THREE-PANEL GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

          {/* LEFT PANEL: PARAMETERS */}
          {parameterControls && (
            <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
              <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
                <TrendingUp size={14} className="text-cyan-400" />
                // PARAMETER_CONTROLS // INPUT_VECTORS
              </div>
              {parameterControls}
            </div>
          )}

          {/* CENTER PANEL: OUTPUTS */}
          {outputPanel && (
            <div className="lg:col-span-4 fluid-card space-y-5">
              {outputPanel}
            </div>
          )}

          {outputsGrid.length > 0 && !outputPanel && (
            <div className="lg:col-span-4 fluid-card space-y-5">
              <div className="bg-[#0a0b0d] border border-white/5 p-5">
                <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
                  ENGINE_OUTPUT // ANALYTICS
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {outputsGrid.map((output, i) => (
                    <div key={i} className="border border-white/5 p-3">
                      <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">
                        {output.label}
                      </div>
                      <div className={`text-lg font-bold font-mono ${output.color || 'text-cyan-400'}`}>
                        {output.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* RIGHT PANEL: CHART */}
          {(chartSection || chartHeader) && (
            <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5">
              <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Zap size={14} className="text-cyan-400" />
                  // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
                </h2>
                {chartHeader}
              </div>
              {chartSection}
              {chartFooter}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
