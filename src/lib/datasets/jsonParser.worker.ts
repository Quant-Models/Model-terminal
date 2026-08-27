// ============================================================================
// JSON Parser Web Worker
//
// Receives JSON text, parses it, and posts back an array of row objects.
// Used by parse.ts for JSON file imports (keeps main thread free).
// ============================================================================

self.onmessage = (e: MessageEvent<{ text: string }>) => {
  try {
    const data = JSON.parse(e.data.text);
    const rows = Array.isArray(data) ? data : data.data ?? data.rows ?? data.records ?? [data];
    self.postMessage({ ok: true, rows });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err) });
  }
};
