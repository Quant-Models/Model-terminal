// ============================================================================
// File Parsing — CSV/TSV (PapaParse worker) + JSON (Web Worker)
//
// Detects delimiter, returns preview rows for the mapper UI, and provides
// a full-parse path that yields validated row objects.
// ============================================================================

import Papa from 'papaparse';

export type FileType = 'csv' | 'tsv' | 'json' | 'unknown';

export interface ParsePreview {
  headers: string[];
  rows: Record<string, unknown>[];
  delimiter: string;
  fileType: FileType;
}

// ── Format detection ───────────────────────────────────────────────────────

export function detectFileType(name: string): FileType {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'json') return 'json';
  if (ext === 'tsv') return 'tsv';
  if (ext === 'csv') return 'csv';
  return 'unknown';
}

function detectDelimiter(text: string): string {
  const firstLines = text.slice(0, 2000);
  const commas = (firstLines.match(/,/g) || []).length;
  const tabs = (firstLines.match(/\t/g) || []).length;
  return tabs > commas ? '\t' : ',';
}

// ── CSV/TSV parsing ────────────────────────────────────────────────────────

function parseCSVWorker(
  file: File,
  delimiter: string,
): Promise<Papa.ParseResult<Record<string, unknown>>> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      delimiter,
      worker: true,
      complete: (result) => resolve(result as Papa.ParseResult<Record<string, unknown>>),
      error: (err) => reject(err),
    });
  });
}

function parseCSVSync(text: string, delimiter: string): Papa.ParseResult<Record<string, unknown>> {
  return Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    delimiter,
  });
}

// ── JSON parsing in web worker ─────────────────────────────────────────────

function parseJSONWorker(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('./jsonParser.worker.ts', import.meta.url),
      { type: 'module' },
    );
    const timeout = setTimeout(() => {
      worker.terminate();
      reject(new Error('JSON parse timed out'));
    }, 30_000);

    worker.onmessage = (e: MessageEvent<{ ok: boolean; rows?: Record<string, unknown>[]; error?: string }>) => {
      clearTimeout(timeout);
      worker.terminate();
      if (e.data.ok) resolve(e.data.rows ?? []);
      else reject(new Error(e.data.error ?? 'JSON parse failed'));
    };
    worker.onerror = (err) => {
      clearTimeout(timeout);
      worker.terminate();
      reject(err);
    };

    file.text().then((text) => {
      worker.postMessage({ text });
    }).catch(reject);
  });
}

function parseJSONSync(text: string): Record<string, unknown>[] {
  const data = JSON.parse(text);
  return Array.isArray(data) ? data : data.data ?? data.rows ?? data.records ?? [data];
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function parsePreview(
  file: File,
  useWorker = true,
): Promise<ParsePreview> {
  const ft = detectFileType(file.name);

  if (ft === 'json') {
    const rows = useWorker
      ? await parseJSONWorker(file)
      : parseJSONSync(await file.text());
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return { headers, rows: rows.slice(0, 20), delimiter: '', fileType: ft };
  }

  const text = await file.text();
  const delimiter = ft === 'tsv' ? '\t' : detectDelimiter(text);

  if (useWorker) {
    const result = await parseCSVWorker(file, delimiter);
    return {
      headers: result.meta.fields ?? [],
      rows: (result.data as Record<string, unknown>[]).slice(0, 20),
      delimiter: delimiter === '\t' ? 'TAB' : delimiter,
      fileType: ft === 'unknown' ? 'csv' : ft,
    };
  }

  const result = parseCSVSync(text, delimiter);
  return {
    headers: result.meta.fields ?? [],
    rows: (result.data as Record<string, unknown>[]).slice(0, 20),
    delimiter: delimiter === '\t' ? 'TAB' : delimiter,
    fileType: ft === 'unknown' ? 'csv' : ft,
  };
}

export async function parseFull(
  file: File,
  useWorker = true,
): Promise<{ headers: string[]; rows: Record<string, unknown>[] }> {
  const ft = detectFileType(file.name);

  if (ft === 'json') {
    const rows = useWorker
      ? await parseJSONWorker(file)
      : parseJSONSync(await file.text());
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }

  const text = await file.text();
  const delimiter = ft === 'tsv' ? '\t' : detectDelimiter(text);

  if (useWorker) {
    const result = await parseCSVWorker(file, delimiter);
    return {
      headers: result.meta.fields ?? [],
      rows: result.data as Record<string, unknown>[],
    };
  }

  const result = parseCSVSync(text, delimiter);
  return {
    headers: result.meta.fields ?? [],
    rows: result.data as Record<string, unknown>[],
  };
}
