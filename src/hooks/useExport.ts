// ============================================================================
// useExport Hook — Centralized Export Logic for Workspace Components
//
// Wraps exportHelpers with toast feedback (react-hot-toast) and provides
// a unified API for PNG, CSV, JSON, clipboard, and share operations.
// ============================================================================

import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import {
  exportChartAsPNG,
  exportCSV,
  exportJSON,
  importJSON,
  encodeShareableURL,
  copyToClipboard,
  buildResultSummary,
  buildFormulaCopy,
  type ExportModelConfig,
  type ShareableState,
} from '../utils/exportHelpers';

export interface UseExportOptions {
  modelId: string;
  modelName: string;
  params: Record<string, number | string>;
  results: Record<string, unknown>;
  chartData?: unknown[];
  formulaLatex?: string;
}

export interface UseExportReturn {
  exportPNG: (containerEl: HTMLElement, options?: {
    scale?: number;
    background?: 'dark' | 'light' | 'transparent';
  }) => Promise<void>;
  exportCSV: () => void;
  exportJSON: () => void;
  importJSON: (file: File) => Promise<ExportModelConfig>;
  copyResultSummary: () => Promise<void>;
  copyFormula: (format?: 'latex' | 'python' | 'excel') => Promise<void>;
  getShareURL: (lockMarketData?: boolean) => string;
  copyShareURL: (lockMarketData?: boolean) => Promise<void>;
  copiedField: string | null;
}

export function useExport(options: UseExportOptions): UseExportReturn {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const markCopied = useCallback((field: string) => {
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  }, []);

  const getConfig = useCallback((): ExportModelConfig => ({
    modelId: options.modelId,
    modelName: options.modelName,
    params: options.params,
    results: options.results,
    chartData: options.chartData,
    formulaLatex: options.formulaLatex,
    timestamp: new Date().toISOString(),
  }), [options]);

  const handleExportPNG = useCallback(async (
    containerEl: HTMLElement,
    exportOptions?: { scale?: number; background?: 'dark' | 'light' | 'transparent' }
  ) => {
    try {
      await exportChartAsPNG(containerEl, {
        ...exportOptions,
        title: options.modelName,
        subtitle: new Date().toISOString(),
      });
      toast.success('Chart exported as PNG');
      markCopied('png');
    } catch {
      toast.error('PNG export failed');
    }
  }, [options.modelName, markCopied]);

  const handleExportCSV = useCallback(() => {
    try {
      exportCSV(getConfig());
      toast.success('CSV downloaded successfully');
      markCopied('csv');
    } catch {
      toast.error('CSV export failed');
    }
  }, [getConfig, markCopied]);

  const handleExportJSON = useCallback(() => {
    try {
      exportJSON(getConfig());
      toast.success('JSON snapshot exported');
      markCopied('json');
    } catch {
      toast.error('JSON export failed');
    }
  }, [getConfig, markCopied]);

  const handleImportJSON = useCallback(async (file: File) => {
    try {
      const imported = await importJSON(file);
      toast(`Restored: ${imported.modelName}`, { icon: '📥' });
      return imported;
    } catch {
      toast.error('Invalid JSON file');
      throw new Error('Import failed');
    }
  }, []);

  const handleCopyResultSummary = useCallback(async () => {
    const text = buildResultSummary(getConfig());
    const ok = await copyToClipboard(text);
    if (ok) {
      toast.success('Result summary copied to clipboard');
      markCopied('summary');
    } else {
      toast.error('Copy failed');
    }
  }, [getConfig, markCopied]);

  const handleCopyFormula = useCallback(async (format: 'latex' | 'python' | 'excel' = 'latex') => {
    if (!options.formulaLatex) {
      toast('No formula available for this model', { icon: 'ℹ️' });
      return;
    }
    const formulas = buildFormulaCopy(options.formulaLatex, options.modelId);
    const text = formulas[format];
    const ok = await copyToClipboard(text);
    if (ok) {
      toast.success(`${format.toUpperCase()} formula copied`);
      markCopied(`formula-${format}`);
    } else {
      toast.error('Copy failed');
    }
  }, [options.formulaLatex, options.modelId, markCopied]);

  const getShareURL = useCallback((lockMarketData = false): string => {
    const state: ShareableState = {
      v: 1,
      modelId: options.modelId,
      params: options.params,
      lockMarketData,
    };
    return encodeShareableURL(state);
  }, [options.modelId, options.params]);

  const handleCopyShareURL = useCallback(async (lockMarketData = false) => {
    const url = getShareURL(lockMarketData);
    const ok = await copyToClipboard(url);
    if (ok) {
      toast.success('Share link copied to clipboard');
      markCopied('share');
    } else {
      toast.error('Copy failed');
    }
  }, [getShareURL, markCopied]);

  return {
    exportPNG: handleExportPNG,
    exportCSV: handleExportCSV,
    exportJSON: handleExportJSON,
    importJSON: handleImportJSON,
    copyResultSummary: handleCopyResultSummary,
    copyFormula: handleCopyFormula,
    getShareURL,
    copyShareURL: handleCopyShareURL,
    copiedField,
  };
}
