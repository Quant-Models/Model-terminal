// ============================================================================
// Export Helpers — Client-Side Export Utilities for Model Terminal
//
// All PNG, CSV, JSON, clipboard, and URL-serialization operations
// are pure client-side for zero server load and instant response.
// ============================================================================

import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ExportModelConfig {
  modelId: string;
  modelName: string;
  params: Record<string, number | string>;
  results: Record<string, unknown>;
  chartData?: unknown[];
  formulaLatex?: string;
  timestamp?: string;
}

export interface ShareableState {
  v: number;
  modelId: string;
  params: Record<string, number | string>;
  lockMarketData?: boolean;
}

// ---------------------------------------------------------------------------
// PNG Export — High-Resolution Chart Capture
// ---------------------------------------------------------------------------

export async function exportChartAsPNG(
  containerEl: HTMLElement,
  options: {
    scale?: number;
    background?: 'dark' | 'light' | 'transparent';
    title?: string;
    subtitle?: string;
  } = {}
): Promise<void> {
  const { scale = 3, background = 'dark', title, subtitle } = options;

  const svgEl = containerEl.querySelector('svg');
  const canvasEl = containerEl.querySelector('canvas');

  if (canvasEl) {
    const offscreen = document.createElement('canvas');
    offscreen.width = canvasEl.width;
    offscreen.height = canvasEl.height;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    if (background !== 'transparent') {
      ctx.fillStyle = background === 'dark' ? '#0a0b0d' : '#ffffff';
      ctx.fillRect(0, 0, offscreen.width, offscreen.height);
    }
    ctx.drawImage(canvasEl, 0, 0);

    if (title) {
      const fontSize = Math.max(16, offscreen.width / 40);
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.fillStyle = background === 'dark' ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.8)';
      ctx.fillText(title, 16, fontSize + 12);
      if (subtitle) {
        ctx.font = `${fontSize * 0.7}px monospace`;
        ctx.fillStyle = background === 'dark' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)';
        ctx.fillText(subtitle, 16, fontSize * 2 + 8);
      }
    }

    offscreen.toBlob((blob) => {
      if (blob) triggerDownload(blob, `${sanitizeFilename(title || 'chart')}.png`);
    }, 'image/png');
    return;
  }

  if (svgEl) {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    const bbox = svgEl.getBoundingClientRect();
    clone.setAttribute('width', String(bbox.width * scale));
    clone.setAttribute('height', String(bbox.height * scale));
    clone.setAttribute('viewBox', `0 0 ${bbox.width} ${bbox.height}`);

    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(clone);

    const bgRect = background === 'dark' ? '#0a0b0d' : background === 'light' ? '#ffffff' : 'none';
    if (background !== 'transparent') {
      svgString = svgString.replace(
        /<svg([^>]*)>/,
        `<svg$1><rect width="100%" height="100%" fill="${bgRect}"/>`
      );
    }

    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = bbox.width * scale;
      canvas.height = bbox.height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (background !== 'transparent') {
          ctx.fillStyle = bgRect;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        if (title) {
          const fontSize = Math.max(16, canvas.width / 40);
          ctx.font = `bold ${fontSize}px monospace`;
          ctx.fillStyle = background === 'dark' ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.8)';
          ctx.fillText(title, 16, fontSize + 12);
          if (subtitle) {
            ctx.font = `${fontSize * 0.7}px monospace`;
            ctx.fillStyle = background === 'dark' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)';
            ctx.fillText(subtitle, 16, fontSize * 2 + 8);
          }
        }

        canvas.toBlob((blob) => {
          if (blob) triggerDownload(blob, `${sanitizeFilename(title || 'chart')}.png`);
          URL.revokeObjectURL(url);
        }, 'image/png');
      }
    };
    img.src = url;
  }
}

// ---------------------------------------------------------------------------
// CSV Export — Structured Data with Metadata Header
// ---------------------------------------------------------------------------

export function exportCSV(config: ExportModelConfig): void {
  const { modelId, modelName, params, results, chartData, timestamp } = config;
  const ts = timestamp || new Date().toISOString();
  const decimalPlaces = 6;

  const lines: string[] = [];

  lines.push(`# Metadata:`);
  lines.push(`# Model: ${modelName} (${modelId})`);
  lines.push(`# Timestamp: ${ts}`);
  lines.push(`# Parameters:`);
  for (const [k, v] of Object.entries(params)) {
    lines.push(`#   ${k} = ${v}`);
  }
  lines.push(`#`);

  const flatResults = flattenObject(results);
  if (Object.keys(flatResults).length > 0) {
    lines.push(`# Results:`);
    for (const [k, v] of Object.entries(flatResults)) {
      if (typeof v === 'number') {
        lines.push(`#   ${k} = ${v.toFixed(decimalPlaces)}`);
      } else {
        lines.push(`#   ${k} = ${v}`);
      }
    }
    lines.push(`#`);
  }

  if (chartData && chartData.length > 0) {
    const sample = chartData[0] as Record<string, unknown>;
    const headers = Object.keys(sample);

    lines.push(headers.join(','));

    for (const row of chartData) {
      const r = row as Record<string, unknown>;
      const values = headers.map(h => {
        const val = r[h];
        if (typeof val === 'number') return val.toFixed(decimalPlaces);
        if (typeof val === 'string') return `"${val.replace(/"/g, '""')}"`;
        return String(val ?? '');
      });
      lines.push(values.join(','));
    }
  }

  const csvContent = lines.join('\r\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(modelName)}_${Date.now()}.csv`);
}

// ---------------------------------------------------------------------------
// JSON Export — Full State Snapshot
// ---------------------------------------------------------------------------

export function exportJSON(config: ExportModelConfig): string {
  const snapshot = {
    $schema: 'https://model-terminal.quant-models.com/v1/model-state.json',
    modelId: config.modelId,
    modelName: config.modelName,
    timestamp: config.timestamp || new Date().toISOString(),
    parameters: config.params,
    results: sanitizeForJSON(config.results),
    chartData: config.chartData ? sanitizeForJSON(config.chartData) : undefined,
  };

  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  triggerDownload(blob, `${sanitizeFilename(config.modelName)}_snapshot_${Date.now()}.json`);
  return json;
}

export function importJSON(file: File): Promise<ExportModelConfig> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        resolve({
          modelId: data.modelId || '',
          modelName: data.modelName || '',
          params: data.parameters || {},
          results: data.results || {},
          chartData: data.chartData,
          timestamp: data.timestamp,
        });
      } catch (e) {
        reject(new Error('Invalid JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// ---------------------------------------------------------------------------
// URL State Serialization — Shareable Deep Links
// ---------------------------------------------------------------------------

export function encodeShareableURL(state: ShareableState): string {
  const compressed = compressToEncodedURIComponent(JSON.stringify(state));
  const base = window.location.origin + window.location.pathname;
  return `${base}#state=${compressed}`;
}

export function decodeShareableURL(url: string): ShareableState | null {
  try {
    const hash = new URL(url).hash;
    const match = hash.match(/state=([^&]+)/);
    if (!match) return null;
    const json = decompressFromEncodedURIComponent(match[1]);
    if (!json) return null;
    return JSON.parse(json) as ShareableState;
  } catch {
    return null;
  }
}

export function decodeShareableHash(): ShareableState | null {
  try {
    const hash = window.location.hash;
    const match = hash.match(/state=([^&]+)/);
    if (!match) return null;
    const json = decompressFromEncodedURIComponent(match[1]);
    if (!json) return null;
    return JSON.parse(json) as ShareableState;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Clipboard Utilities
// ---------------------------------------------------------------------------

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  }
}

export function buildResultSummary(config: ExportModelConfig): string {
  const { modelName, params, results, timestamp } = config;
  const ts = timestamp || new Date().toISOString();
  const flat = flattenObject(results);
  const paramStr = Object.entries(params)
    .map(([k, v]) => `**${k}:** ${typeof v === 'number' ? v.toFixed(4) : v}`)
    .join(' | ');

  const resultLines = Object.entries(flat)
    .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
    .slice(0, 10)
    .map(([k, v]) => {
      const val = typeof v === 'number' ? v.toFixed(6) : String(v);
      return `  \u2022 **${k}:** ${val}`;
    })
    .join('\n');

  return [
    `**Model Output Summary: ${modelName}**`,
    ``,
    `\u2022 **Inputs:** ${paramStr}`,
    ``,
    `**Key Outputs:**`,
    resultLines,
    ``,
    `\u2022 *Execution Timestamp: ${ts}*`,
  ].join('\n');
}

export function buildFormulaCopy(
  latex: string,
  modelId: string
): { latex: string; python: string; excel: string } {
  const pyFuncName = modelId.toLowerCase().replace(/[^a-z0-9]/g, '_');

  return {
    latex: latex,
    python: [
      `import numpy as np`,
      `from scipy.stats import norm`,
      ``,
      `def ${pyFuncName}(${extractParamsFromLatex(latex).join(', ')}):`,
      `    """${modelId} model implementation"""`,
      `    # TODO: implement formula from LaTeX`,
      `    # ${latex}`,
      `    pass`,
    ].join('\n'),
    excel: `= ${latex.replace(/\\/g, '').replace(/\{|\}/g, '').replace(/cdot/g, '*').replace(/frac{(.+?)}{(.+?)}/g, '($1)/($2)')}`,
  };
}

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

function flattenObject(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (key.startsWith('_') || key === 'narrative' || key === 'modelType') continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value as Record<string, unknown>, fullKey));
    } else if (typeof value !== 'function' && typeof value !== 'undefined') {
      result[fullKey] = value;
    }
  }
  return result;
}

function sanitizeForJSON(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'number') return Number.isFinite(obj) ? obj : null;
  if (typeof obj === 'string' || typeof obj === 'boolean') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForJSON);
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof v !== 'function') out[k] = sanitizeForJSON(v);
    }
    return out;
  }
  return String(obj);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toLowerCase();
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

function extractParamsFromLatex(latex: string): string[] {
  const paramPatterns: Record<string, string> = {
    S: 'spot_price', K: 'strike_price', T: 'time_to_maturity',
    r: 'risk_free_rate', sigma: 'volatility', v0: 'initial_variance',
    kappa: 'mean_reversion_speed', theta: 'long_term_variance',
    rho: 'correlation', beta: 'beta', erm: 'market_return',
    rf: 'risk_free_rate',
  };
  const found = new Set<string>();
  for (const sym of Object.keys(paramPatterns)) {
    if (latex.includes(sym)) found.add(paramPatterns[sym]);
  }
  return [...found];
}
