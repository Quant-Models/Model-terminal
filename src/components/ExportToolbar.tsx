import React, { useCallback, useRef, useState } from 'react';
import {
  Download, FileDown, Image, FileText, Share2, Link2,
  ChevronDown, Copy, Check, Upload, Code2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useExport, type UseExportOptions } from '../hooks/useExport';
import { ShareDrawer } from './ShareDrawer';

interface ExportToolbarProps extends UseExportOptions {
  chartContainerRef?: React.RefObject<HTMLElement | null>;
  className?: string;
  compact?: boolean;
}

export const ExportToolbar: React.FC<ExportToolbarProps> = ({
  chartContainerRef,
  className = '',
  compact = false,
  ...exportOptions
}) => {
  const exp = useExport(exportOptions);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [formulaMenu, setFormulaMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePNG = useCallback(async () => {
    if (chartContainerRef?.current) {
      await exp.exportPNG(chartContainerRef.current);
    }
    setShowDropdown(false);
  }, [exp, chartContainerRef]);

  const handleCSV = useCallback(() => {
    exp.exportCSV();
    setShowDropdown(false);
  }, [exp]);

  const handleJSON = useCallback(() => {
    exp.exportJSON();
    setShowDropdown(false);
  }, [exp]);

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        await exp.importJSON(file);
      } catch { /* toast handled inside */ }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [exp]);

  const CheckIcon = ({ field }: { field: string }) => (
    exp.copiedField === field
      ? <Check size={12} className="text-emerald-400" />
      : null
  );

  const btnClass = compact
    ? 'flex items-center gap-1.5 px-2 py-1 font-mono text-[10px] uppercase tracking-wider border border-white/5 hover:border-white/15 transition-all text-white/50 hover:text-white/80'
    : 'flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider border border-white/5 hover:border-white/15 transition-all text-white/50 hover:text-white/80';

  return (
    <>
      <div className={`flex items-center gap-1 ${className}`}>
        {/* PNG Export */}
        <button onClick={handlePNG} className={btnClass} aria-label="Export chart as PNG image" title="Export chart as high-res PNG">
          <Image size={12} aria-hidden="true" />
          {!compact && <span>PNG</span>}
          <CheckIcon field="png" />
        </button>

        {/* Data Export Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => { setShowDropdown(!showDropdown); setFormulaMenu(false); }}
            className={btnClass}
            aria-haspopup="menu"
            aria-expanded={showDropdown}
            title="Export data"
          >
            <FileDown size={12} aria-hidden="true" />
            {!compact && <span>EXPORT</span>}
            <ChevronDown size={10} aria-hidden="true" />
          </button>

          {showDropdown && (
            <div
              role="menu"
              aria-label="Data export options"
              className="absolute top-full right-0 mt-1 z-50 border border-white/10 min-w-[200px]"
              style={{ backgroundColor: '#0a0b0d' }}
            >
              <button role="menuitem" onClick={handleCSV}
                className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                <FileText size={12} aria-hidden="true" className="text-emerald-400" />
                CSV Data Export
                <CheckIcon field="csv" />
              </button>
              <button role="menuitem" onClick={handleJSON}
                className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                <FileDown size={12} aria-hidden="true" className="text-cyan-400" />
                JSON Snapshot
                <CheckIcon field="json" />
              </button>
              <div className="border-t border-white/5" />
              <button role="menuitem" onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                <Upload size={12} aria-hidden="true" className="text-amber-400" />
                Import JSON Snapshot
              </button>
              <div className="border-t border-white/5" />
              <button role="menuitem" onClick={() => { exp.copyResultSummary(); setShowDropdown(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                <Copy size={12} aria-hidden="true" className="text-purple-400" />
                Copy Result Summary
                <CheckIcon field="summary" />
              </button>
            </div>
          )}
        </div>

        {/* Formula Copy Dropdown */}
        {exportOptions.formulaLatex && (
          <div className="relative">
            <button
              onClick={() => { setFormulaMenu(!formulaMenu); setShowDropdown(false); }}
              className={btnClass}
              aria-haspopup="menu"
              aria-expanded={formulaMenu}
              title="Copy formula in multiple formats"
            >
              <Code2 size={12} aria-hidden="true" />
              {!compact && <span>FORMULA</span>}
              <ChevronDown size={10} aria-hidden="true" />
            </button>

            {formulaMenu && (
              <div
                role="menu"
                aria-label="Formula copy formats"
                className="absolute top-full right-0 mt-1 z-50 border border-white/10 min-w-[180px]"
                style={{ backgroundColor: '#0a0b0d' }}
              >
                <button role="menuitem" onClick={() => { exp.copyFormula('latex'); setFormulaMenu(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                  LaTeX
                  <CheckIcon field="formula-latex" />
                </button>
                <button role="menuitem" onClick={() => { exp.copyFormula('python'); setFormulaMenu(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                  Python / NumPy
                  <CheckIcon field="formula-python" />
                </button>
                <button role="menuitem" onClick={() => { exp.copyFormula('excel'); setFormulaMenu(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2 font-mono text-[10px] text-white/60 hover:bg-white/5 hover:text-white transition-colors text-left">
                  Excel / VBA
                  <CheckIcon field="formula-excel" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Share Button */}
        <button onClick={() => setShowShare(true)} className={btnClass} aria-label="Share model state" title="Share model state">
          <Share2 size={12} aria-hidden="true" />
          {!compact && <span>SHARE</span>}
          <CheckIcon field="share" />
        </button>
      </div>

      {/* Dismissal shield for open menus — invisible, non-interactive to AT */}
      {(showDropdown || formulaMenu) && (
        <div className="fixed inset-0 z-40" onClick={() => { setShowDropdown(false); setFormulaMenu(false); }} aria-hidden="true" />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImport}
        className="hidden"
      />

      {showShare && (
        <ShareDrawer
          shareURL={exp.getShareURL()}
          onCopyLink={() => exp.copyShareURL()}
          onCopyLocked={() => exp.copyShareURL(true)}
          onClose={() => setShowShare(false)}
          modelName={exportOptions.modelName}
        />
      )}
    </>
  );
};
