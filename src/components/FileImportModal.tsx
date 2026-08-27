// ============================================================================
// File Import Modal — Drag-drop upload, mapping, validation, and management
//
// Follows RiskDisclaimerModal pattern: useFocusTrap + useOverlayRegistration,
// fixed inset-0 z-[100], dark theme, monospace.
// ============================================================================

import React, { useRef, useState, useCallback } from 'react';
import { X, Upload, Database, Trash2, Download } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useOverlayRegistration } from '../hooks/useOverlayRegistration';
import { useDatasetStore } from '../store/datasetStore';
import { parsePreview, parseFull } from '../lib/datasets/parse';
import { resolveMapping } from '../lib/datasets/mapping';
import { validateRows, type RowError } from '../lib/datasets/schema';
import type { DatasetSchemaId, StoredDataset, DatasetRow } from '../types/datasets';
import { ColumnMapper } from './ColumnMapper';
import { ImportValidationErrorTable } from './ImportValidationErrorTable';
import { SampleDataSelector } from './SampleDataSelector';
import { SCHEMA_LABELS } from '../lib/datasets/samples';
import toast from 'react-hot-toast';

const SCHEMAS: DatasetSchemaId[] = [
  'prices', 'weights', 'covariance', 'options',
  'yield_curve', 'transactions', 'order_book', 'portfolio_weights',
];

type Phase = 'select' | 'map' | 'validate' | 'manage';

function genId(): string {
  return `ds_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const FileImportModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = 'file-import-title';
  const trapRef = useFocusTrap<HTMLDivElement>(isOpen, { initialFocusRef: closeBtnRef });
  useOverlayRegistration('file-import', onClose, isOpen);

  const { datasets, addDataset, removeDataset, setActiveDataset } = useDatasetStore();

  const [phase, setPhase] = useState<Phase>('select');
  const [schema, setSchema] = useState<DatasetSchemaId>('prices');
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [errors, setErrors] = useState<RowError[]>([]);
  const [skipRows, setSkipRows] = useState<Set<number>>(new Set());
  const [allRows, setAllRows] = useState<Record<string, unknown>[]>([]);
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);

  const reset = useCallback(() => {
    setPhase('select');
    setHeaders([]);
    setPreview([]);
    setMapping({});
    setErrors([]);
    setSkipRows(new Set());
    setAllRows([]);
    setFileName('');
    setParsing(false);
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setParsing(true);
    setFileName(file.name);
    try {
      const previewResult = await parsePreview(file);
      const autoMapping = resolveMapping(previewResult.headers, schema);
      setHeaders(previewResult.headers);
      setPreview(previewResult.rows);
      setMapping(autoMapping);
      setPhase('map');
    } catch (err) {
      toast.error(`Parse failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setParsing(false);
      const input = document.getElementById('import-file-input') as HTMLInputElement | null;
      if (input) input.value = '';
    }
  }, [schema]);

  const handleImport = useCallback(async () => {
    setParsing(true);
    try {
      const fileInput = document.querySelector<HTMLInputElement>('#import-file-input');
      const file = fileInput?.files?.[0];
      if (!file) { toast.error('No file selected'); setParsing(false); return; }

      const result = await parseFull(file);
      setAllRows(result.rows);

      const validated = validateRows(result.rows, schema, mapping, { autoNormalize: true });
      setErrors(validated.errors);

      if (validated.errors.length === 0) {
        const dataset: StoredDataset = {
          id: genId(),
          name: fileName.replace(/\.[^.]+$/, ''),
          schema,
          rowCount: validated.validRows.length,
          rows: validated.validRows,
          headers: result.headers,
          mapping,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await addDataset(dataset);
        toast.success(`Imported ${validated.validRows.length} rows`);
        reset();
        onClose();
      } else {
        setSkipRows(new Set(validated.errors.map(e => e.rowIndex)));
        setPhase('validate');
      }
    } catch (err) {
      toast.error(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setParsing(false);
    }
  }, [schema, mapping, fileName, addDataset, reset, onClose]);

  const handleConfirmImport = useCallback(async () => {
    const rowsToImport = allRows.filter((_, i) => !skipRows.has(i));
    const validated = validateRows(rowsToImport, schema, mapping, { autoNormalize: true });

    if (validated.validRows.length === 0) {
      toast.error('No valid rows remaining after skipping');
      return;
    }

    const dataset: StoredDataset = {
      id: genId(),
      name: fileName.replace(/\.[^.]+$/, ''),
      schema,
      rowCount: validated.validRows.length,
      rows: validated.validRows as DatasetRow[],
      headers,
      mapping,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await addDataset(dataset);
    toast.success(`Imported ${validated.validRows.length} rows (${skipRows.size} skipped)`);
    reset();
    onClose();
  }, [allRows, schema, mapping, skipRows, fileName, headers, addDataset, reset, onClose]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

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
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-none p-6 transition-all duration-300 custom-scrollbar"
        style={{
          background: 'rgba(15, 23, 42, 0.92)',
          border: '1px solid rgba(255,255,255,0.08)',
          backdropFilter: 'blur(24px)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        }}
      >
        <button ref={closeBtnRef} onClick={() => { reset(); onClose(); }}
          aria-label="Close import modal"
          className="absolute top-4 right-4 p-1.5 rounded-none text-text-muted hover:text-white hover:bg-white/5 transition-all">
          <X size={16} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-none flex items-center justify-center"
            style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <Database size={18} aria-hidden="true" className="text-emerald-400" />
          </div>
          <div>
            <h2 id={titleId} className="text-lg font-bold text-white tracking-tight">Data Import</h2>
            <p className="text-[11px] text-text-muted mt-0.5">Model Terminal — Import & Manage Datasets</p>
          </div>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 mb-6 border-b border-white/5">
          {(['select', 'manage'] as Phase[]).map((p) => (
            <button key={p} onClick={() => setPhase(p)}
              className={`px-4 py-2 text-[10px] font-mono font-bold uppercase tracking-wider transition-all border-b-2 ${
                phase === p
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-white/40 border-transparent hover:text-white/60'
              }`}>
              {p === 'select' ? 'Import' : `Manage (${datasets.length})`}
            </button>
          ))}
        </div>

        {phase === 'select' && (
          <div className="space-y-6">
            <div>
              <label className="text-[10px] font-mono text-white/40 uppercase tracking-widest block mb-2">
                Select dataset type:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {SCHEMAS.map((s) => (
                  <button key={s} onClick={() => setSchema(s)}
                    className={`px-3 py-2 rounded-none text-xs font-mono text-left transition-all ${
                      schema === s
                        ? 'text-emerald-400 bg-emerald-400/10 border border-emerald-400/30'
                        : 'text-white/50 border border-white/5 hover:border-white/10'
                    }`}>
                    {SCHEMA_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className="border-2 border-dashed border-white/10 rounded-none p-8 text-center hover:border-emerald-400/30 transition-colors cursor-pointer"
              onClick={() => document.getElementById('import-file-input')?.click()}
            >
              <Upload size={24} className="mx-auto mb-3 text-white/20" />
              <p className="text-sm text-white/40 font-mono">
                {parsing ? 'Parsing...' : 'Drop CSV, TSV, or JSON file here'}
              </p>
              <p className="text-[10px] text-white/20 font-mono mt-1">or click to browse</p>
              <input id="import-file-input" type="file" accept=".csv,.tsv,.json"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
                className="hidden" />
            </div>

            <div className="border-t border-white/5 pt-4">
              <SampleDataSelector />
            </div>
          </div>
        )}

        {phase === 'map' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono text-white/60">{fileName}</div>
              <button onClick={reset} className="text-[10px] font-mono text-white/40 hover:text-white/60">← Back</button>
            </div>
            <ColumnMapper headers={headers} schema={schema} mapping={mapping} preview={preview}
              onChange={(field, header) => setMapping(m => ({ ...m, [field]: header }))} />
            <div className="flex justify-end gap-2">
              <button onClick={reset}
                className="px-3 py-1.5 text-xs font-mono text-white/40 border border-white/5 hover:border-white/10 transition-colors">
                Cancel
              </button>
              <button onClick={handleImport} disabled={parsing}
                className="px-3 py-1.5 text-xs font-mono text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/10 transition-colors disabled:opacity-30">
                {parsing ? 'Validating...' : 'Validate & Import'}
              </button>
            </div>
          </div>
        )}

        {phase === 'validate' && (
          <div className="space-y-4">
            <ImportValidationErrorTable
              errors={errors}
              totalRows={allRows.length}
              skipSet={skipRows}
              onToggleSkip={(i) => setSkipRows(prev => {
                const next = new Set(prev);
                if (next.has(i)) next.delete(i); else next.add(i);
                return next;
              })}
              onSkipAll={() => setSkipRows(new Set(errors.map(e => e.rowIndex)))}
              onSkipNone={() => setSkipRows(new Set())}
              onAbort={reset}
              onContinue={handleConfirmImport}
            />
          </div>
        )}

        {phase === 'manage' && (
          <div className="space-y-4">
            {datasets.length === 0 ? (
              <p className="text-sm text-white/40 font-mono text-center py-8">No imported datasets yet.</p>
            ) : (
              datasets.map((ds) => (
                <div key={ds.id} className="flex items-center justify-between p-3 border border-white/5 hover:border-white/10 transition-colors">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-white truncate">{ds.name}</div>
                    <div className="text-[10px] font-mono text-white/40">
                      {SCHEMA_LABELS[ds.schema]} · {ds.rowCount} rows · {new Date(ds.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => { setActiveDataset(ds.id); toast.success(`Active: ${ds.name}`); }}
                      className="px-2 py-1 text-[10px] font-mono text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/10 transition-colors">
                      Set Active
                    </button>
                    <button onClick={() => {
                      const blob = new Blob([JSON.stringify(ds, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a'); a.href = url; a.download = `${ds.name}.json`;
                      a.click(); URL.revokeObjectURL(url);
                    }}
                      className="p-1 text-white/30 hover:text-white/60 transition-colors">
                      <Download size={12} />
                    </button>
                    <button onClick={() => { removeDataset(ds.id); toast.success('Deleted'); }}
                      className="p-1 text-white/30 hover:text-rose-400 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
