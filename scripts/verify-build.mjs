#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
const assetsDir = join(distDir, 'assets');

const GATES = {
  FIRST_LOAD_GZIP_KB: 650,
  ENTRY_GZIP_KB: 350,
  LARGEST_DYNAMIC_GZIP_KB: 300,
  MIN_DYNAMIC_CHUNKS: 60,
};

const kb = (n) => (n / 1024).toFixed(1);

function gzipSize(file) {
  return gzipSync(readFileSync(file)).length;
}

function main() {
  const failures = [];

  if (!statSync(distDir, { throwIfNoParent: false })) {
    console.error(`[verify-build] dist/ not found. Run \`npm run build\` first.`);
    process.exit(1);
  }

  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/href="(\/assets\/[^"]+\.(?:js|css))"|src="(\/assets\/[^"]+\.js)"/g)]
    .map((m) => m[1] || m[2]);

  for (const ref of refs) {
    const p = join(distDir, ref.replace(/^\//, ''));
    if (!statSync(p, { throwIfNoParent: false })) {
      failures.push(`index.html references missing asset: ${ref}`);
    }
  }

  const jsRefs = refs.filter((r) => r.endsWith('.js'));
  const firstLoad = jsRefs
    .map((ref) => {
      const p = join(distDir, ref.replace(/^\//, ''));
      return { ref, raw: statSync(p).size, gzip: gzipSize(p) };
    })
    .sort((a, b) => b.raw - a.raw);

  const entry = firstLoad.find((f) => /\/index-.*\.js$/.test(f.ref)) || firstLoad[0];

  const allJs = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  const firstLoadSet = new Set(firstLoad.map((f) => f.ref.replace(/^\/assets\//, '')));
  const dynamic = allJs
    .filter((f) => !firstLoadSet.has(f))
    .map((f) => {
      const p = join(assetsDir, f);
      return { ref: `/assets/${f}`, raw: statSync(p).size, gzip: gzipSize(p) };
    })
    .sort((a, b) => b.gzip - a.gzip);

  const firstLoadGzip = firstLoad.reduce((s, f) => s + f.gzip, 0);

  console.log('\n── Production build verification ──\n');
  console.log('First-load (entry + static deps referenced by index.html):');
  for (const f of firstLoad) {
    console.log(`  ${f.ref.padEnd(52)} ${kb(f.raw).padStart(8)} kB  gzip ${kb(f.gzip).padStart(8)} kB`);
  }
  console.log(`\n  TOTAL first-load JS: ${kb(firstLoadGzip)} kB gzip`);

  console.log(`\nLargest code-split (lazy) chunks (${dynamic.length} total):`);
  for (const f of dynamic.slice(0, 12)) {
    console.log(`  ${f.ref.padEnd(52)} ${kb(f.raw).padStart(8)} kB  gzip ${kb(f.gzip).padStart(8)} kB`);
  }
  if (dynamic.length > 12) console.log(`  … and ${dynamic.length - 12} more`);

  const largestDynamic = dynamic.length ? dynamic[0].gzip : 0;

  const checks = [
    ['first-load gzip ≤ ' + GATES.FIRST_LOAD_GZIP_KB + ' kB', firstLoadGzip / 1024 <= GATES.FIRST_LOAD_GZIP_KB],
    ['entry chunk gzip ≤ ' + GATES.ENTRY_GZIP_KB + ' kB', entry.gzip / 1024 <= GATES.ENTRY_GZIP_KB],
    ['largest dynamic chunk gzip ≤ ' + GATES.LARGEST_DYNAMIC_GZIP_KB + ' kB', largestDynamic / 1024 <= GATES.LARGEST_DYNAMIC_GZIP_KB],
    [`code-split chunks ≥ ${GATES.MIN_DYNAMIC_CHUNKS}`, dynamic.length >= GATES.MIN_DYNAMIC_CHUNKS],
    ['no missing assets referenced by index.html', failures.length === 0],
  ];

  let ok = true;
  console.log('\nChecks:');
  for (const [name, pass] of checks) {
    console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}`);
    if (!pass) ok = false;
  }
  for (const f of failures) console.log(`  FAIL  ${f}`);

  if (!ok) {
    console.error('\n[verify-build] bundle gates failed.\n');
    process.exit(1);
  }
  console.log('\n[verify-build] bundle gates OK.\n');
}

function previewSmoke() {
  const port = process.env.VERIFY_PORT || '43123';
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [viteBin, 'preview', '--port', port, '--strictPort'], {
    cwd: root,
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

if (process.argv.includes('--smoke')) {
  previewSmoke();
} else {
  main();
}
