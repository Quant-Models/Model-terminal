/**
 * Global recovery for stale or failed dynamic-chunk fetches.
 *
 * After a redeploy, hashes of async chunks change; tabs running an old
 * `index.html` will fail their next `import()`. Vite emits a
 * `vite:preloadError` window event for these. We respond by reloading once
 * per session so the app boots against fresh assets instead of crashing.
 */

const RELOAD_FLAG = 'mt:chunk-recovery-reloaded-at';

export function installChunkRecovery(): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      if (sessionStorage.getItem(RELOAD_FLAG)) {
        // Already retried once — avoid a reload loop on persistent failures.
        console.error('[chunk-recovery] chunk failed again after reload; giving up.');
        return;
      }
      sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
      window.location.reload();
    } catch {
      // sessionStorage unavailable (privacy mode) — still attempt one reload.
      window.location.reload();
    }
  });
}
