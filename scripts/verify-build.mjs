#!/usr/bin/env node
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = resolve(dirname(__filename), '..');
const distDir = join(REPO_ROOT, 'dist');
const assetsDir = join(distDir, 'assets');

/**
 * Asserts that target path remains safely inside the repository
 */
function assertSafePath(targetPath) {
  const resolved = isAbsolute(targetPath) ? resolve(targetPath) : resolve(REPO_ROOT, targetPath);
  const rootPrefix = REPO_ROOT.endsWith(sep) ? REPO_ROOT : REPO_ROOT + sep;
  if (resolved !== REPO_ROOT && !resolved.startsWith(rootPrefix)) {
    throw new Error(`Security Violation: Target path is outside repository root:\n  - Target: ${resolved}\n  - Root: ${REPO_ROOT}`);
  }
  return resolved;
}

/**
 * Verifies a directory exists inside the repo and returns its path
 */
function requireRepoDir(dir) {
  const resolved = assertSafePath(dir);
  if (!existsSync(resolved)) {
    throw new Error(`Required directory not found inside repository: ${resolve(REPO_ROOT, dir)}`);
  }
  return resolved;
}

export const GATES = {
  // Performance budget (gzip): landing page initial JS < 150 kB — hard gate at
  // the target, no headroom. Breach means real optimization work, not tuning.
  FIRST_LOAD_GZIP_KB: 150,
  ENTRY_GZIP_KB: 120,
  // Dashboard view budget: first-load + Dashboard async chunk < 250 kB — hard
  // gate at the target.
  DASHBOARD_VIEW_GZIP_KB: 250,
  LARGEST_DYNAMIC_GZIP_KB: 300,
  MIN_DYNAMIC_CHUNKS: 60,
};

const kb = (n) => (n / 1024).toFixed(1);

function gzipSize(file) {
  return gzipSync(readFileSync(file)).length;
}

export function analyzeBuild() {
  const distPath = requireRepoDir(distDir);
  if (!existsSync(join(distPath, 'index.html'))) {
    throw new Error('dist/index.html not found. Run `npm run build` first.');
  }

  const html = readFileSync(join(distPath, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/href="(\/assets\/[^"]+\.(?:js|css))"|src="(\/assets\/[^"]+\.js)"/g)]
    .map((m) => m[1] || m[2]);

  const failures = [];
  for (const ref of refs) {
    const p = assertSafePath(join(distPath, ref.replace(/^\//, '')));
    if (!existsSync(p)) {
      failures.push(`index.html references missing asset: ${ref}`);
    }
  }

  const jsRefs = refs.filter((r) => r.endsWith('.js'));
  const firstLoad = jsRefs
    .map((ref) => {
      const p = assertSafePath(join(distPath, ref.replace(/^\//, '')));
      return { ref, raw: statSync(p).size, gzip: gzipSize(p) };
    })
    .sort((a, b) => b.raw - a.raw);

  const entry = firstLoad.find((f) => /\/index-.*\.js$/.test(f.ref)) || firstLoad[0];

  const assetsPath = requireRepoDir(assetsDir);
  const allJs = readdirSync(assetsPath).filter((f) => f.endsWith('.js'));
  const firstLoadSet = new Set(firstLoad.map((f) => f.ref.replace(/^\/assets\//, '')));
  const dynamic = allJs
    .filter((f) => !firstLoadSet.has(f))
    .map((f) => {
      const p = assertSafePath(join(assetsPath, f));
      return { ref: `/assets/${f}`, raw: statSync(p).size, gzip: gzipSize(p) };
    })
    .sort((a, b) => b.gzip - a.gzip);

  const firstLoadGzip = firstLoad.reduce((s, f) => s + f.gzip, 0);
  const largestDynamic = dynamic.length ? dynamic[0].gzip : 0;
  const totalRaw = firstLoad.reduce((s, f) => s + f.raw, 0) + dynamic.reduce((s, f) => s + f.raw, 0);

  // Dashboard view = everything fetched when navigating landing -> dashboard:
  // the first-load set plus the Dashboard async chunk itself.
  const dashboardChunk = dynamic.find((f) => /\/Dashboard-[^/]*\.js$/.test(f.ref));
  const dashboardViewGzip = firstLoadGzip + (dashboardChunk ? dashboardChunk.gzip : 0);

  return {
    html,
    refs,
    failures,
    firstLoad,
    dynamic,
    firstLoadGzip,
    entry,
    largestDynamic,
    totalRaw,
    dashboardChunk,
    dashboardViewGzip,
  };
}

export function renderReport(a) {
  console.log('\n── Production build verification ──\n');
  console.log('First-load (entry + static deps referenced by index.html):');
  for (const f of a.firstLoad) {
    console.log(`  ${f.ref.padEnd(52)} ${kb(f.raw).padStart(8)} kB  gzip ${kb(f.gzip).padStart(8)} kB`);
  }
  console.log(`\n  TOTAL first-load JS: ${kb(a.firstLoadGzip)} kB gzip`);
  if (a.dashboardChunk) {
    console.log(`  TOTAL dashboard-view JS (first-load + ${a.dashboardChunk.ref.split('/').pop()}): ${kb(a.dashboardViewGzip)} kB gzip`);
  }
  console.log(`  TOTAL bundled JS (all chunks): ${kb(a.totalRaw)} kB raw`);

  console.log(`\nLargest code-split (lazy) chunks (${a.dynamic.length} total):`);
  for (const f of a.dynamic.slice(0, 12)) {
    console.log(`  ${f.ref.padEnd(52)} ${kb(f.raw).padStart(8)} kB  gzip ${kb(f.gzip).padStart(8)} kB`);
  }
  if (a.dynamic.length > 12) console.log(`  … and ${a.dynamic.length - 12} more`);
}

export function runChecks(a) {
  const checks = [
    ['first-load gzip ≤ ' + GATES.FIRST_LOAD_GZIP_KB + ' kB', a.firstLoadGzip / 1024 <= GATES.FIRST_LOAD_GZIP_KB],
    ['entry chunk gzip ≤ ' + GATES.ENTRY_GZIP_KB + ' kB', a.entry.gzip / 1024 <= GATES.ENTRY_GZIP_KB],
    ['dashboard view gzip ≤ ' + GATES.DASHBOARD_VIEW_GZIP_KB + ' kB', a.dashboardViewGzip / 1024 <= GATES.DASHBOARD_VIEW_GZIP_KB],
    ['largest dynamic chunk gzip ≤ ' + GATES.LARGEST_DYNAMIC_GZIP_KB + ' kB', a.largestDynamic / 1024 <= GATES.LARGEST_DYNAMIC_GZIP_KB],
    [`code-split chunks ≥ ${GATES.MIN_DYNAMIC_CHUNKS}`, a.dynamic.length >= GATES.MIN_DYNAMIC_CHUNKS],
    ['no missing assets referenced by index.html', a.failures.length === 0],
  ];

  let ok = true;
  console.log('\nChecks:');
  for (const [name, pass] of checks) {
    console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}`);
    if (!pass) ok = false;
  }
  for (const f of a.failures) console.log(`  FAIL  ${f}`);
  return { checks, ok };
}

function main() {
  const analysis = analyzeBuild();
  renderReport(analysis);
  const { ok } = runChecks(analysis);
  if (!ok) {
    throw new Error('[verify-build] bundle gates failed.');
  }
  console.log('\n[verify-build] bundle gates OK.\n');
}

function previewSmoke() {
  const port = process.env.VERIFY_PORT || '43123';
  const viteBin = assertSafePath(join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js'));
  const child = spawn(process.execPath, [viteBin, 'preview', '--port', port, '--strictPort'], {
    cwd: REPO_ROOT,
    stdio: 'ignore',
  });

  const url = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + 60_000;

  const poll = async () => {
    try {
      const res = await fetch(url);
      if (res.status !== 200) {
        console.error(`[verify-build] preview smoke: expected 200, got ${res.status}`);
        child.kill();
        process.exit(1);
      }
      const body = await res.text();
      if (!body.includes('<div id="root">')) {
        console.error('[verify-build] preview smoke: index.html does not contain #root');
        child.kill();
        process.exit(1);
      }
      console.log(`[verify-build] preview smoke: ${url} -> 200, #root present`);
      child.kill();
      process.exit(0);
    } catch {
      if (Date.now() > deadline) {
        console.error('[verify-build] preview smoke: server did not become ready in time');
        child.kill();
        process.exit(1);
      }
      setTimeout(poll, 250);
    }
  };

  child.on('error', (err) => {
    console.error(`[verify-build] failed to start preview: ${err.message}`);
    process.exit(1);
  });
  poll();
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();

if (isMain) {
  try {
    if (process.argv.includes('--smoke')) {
      previewSmoke();
    } else {
      main();
    }
  } catch (err) {
    console.error(`❌ [verify-build] ${err.message}`);
    process.exit(1);
  }
}
