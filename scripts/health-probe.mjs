#!/usr/bin/env node
// Standalone backend health probe for Model Terminal.
//
//   node scripts/health-probe.mjs [url...]         probe once (exit 1 if down)
//   node scripts/health-probe.mjs --wait           poll up to 60s until healthy
//   node scripts/health-probe.mjs --spawn          probe; if down, start the
//                                                  backends, wait, probe again,
//                                                  then stop what it started
//
// Default targets: ${VITE_API_URL||http://127.0.0.1:3001}/health
//                  ${VITE_FASTAPI_URL}/api/health   (only when VITE_FASTAPI_URL is set)
// Deployed usage:  node scripts/health-probe.mjs <deployed-health-url>

import { spawn } from 'node:child_process';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const parent = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(parent);

/** Refuse to resolve anything outside the repository root. */
function assertSafePath(target) {
  const resolved = resolve(ROOT, target);
  if (resolved !== ROOT && !resolved.startsWith(ROOT + sep)) {
    throw new Error(`path escapes repository root: ${target}`);
  }
  return resolved;
}

const argv = process.argv.slice(2);
const spawnMode = argv.includes('--spawn');
const waitMode = argv.includes('--wait');
const urls = argv.filter((a) => !a.startsWith('--'));

const targets = urls.length
  ? urls
  : [
      `${process.env.VITE_API_URL || 'http://127.0.0.1:3001'}/health`,
      // Same rule as the in-app gate (#28): FastAPI is optional unless
      // VITE_FASTAPI_URL is configured.
      ...(process.env.VITE_FASTAPI_URL
        ? [`${process.env.VITE_FASTAPI_URL}/api/health`]
        : []),
    ];

const WAIT_MS = 60_000;
const POLL_MS = 2_000;
const PROBE_TIMEOUT_MS = 5_000;

async function probe(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return `${url} → HTTP ${res.status}`;
    const body = await res.json();
    const healthy = url.includes('/api/health')
      ? body?.status === 'ok'
      : body?.ok === true;
    if (!healthy) return `${url} → unhealthy response`;
    return null;
  } catch {
    return `${url} → unreachable`;
  } finally {
    clearTimeout(timer);
  }
}

async function probeAll() {
  const failures = await Promise.all(targets.map(probe));
  return failures.filter(Boolean);
}

function logResults(failures) {
  for (const url of targets) {
    const failure = failures.find((f) => f.startsWith(url));
    console.log(`${failure ? 'DOWN' : ' OK '}  ${url}${failure ? `  (${failure.split('→ ')[1]})` : ''}`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealthy(ms) {
  const deadline = Date.now() + ms;
  let failures = await probeAll();
  while (failures.length && Date.now() < deadline) {
    await sleep(POLL_MS);
    failures = await probeAll();
  }
  return failures;
}

// ── --spawn mode ────────────────────────────────────────────────────────
const children = [];

function startBackend(cmd, args) {
  // detached + shell: new process group on both platforms so the whole tree
  // (npm → tsx → node, npm → python → uvicorn) dies with it.
  // ponytail: platform process-tree kill — drop --spawn and probe a live URL
  // directly if this ever gets flaky.
  const child = spawn(cmd, args, {
    cwd: assertSafePath('.'),
    detached: true,
    stdio: 'ignore',
    shell: true,
  });
  child.unref();
  children.push(child);
  return child;
}

function killChildren() {
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        process.kill(-child.pid, 'SIGTERM');
      }
    } catch {
      /* already gone */
    }
  }
}

async function main() {
  let failures = await probeAll();

  if (failures.length && spawnMode) {
    console.log('backends down — starting them…');
    startBackend('npm', ['run', 'server']);
    if (targets.some((u) => u.includes('/api/health'))) {
      startBackend('npm', ['run', 'backend']);
    }
    failures = await waitForHealthy(WAIT_MS);
  } else if (failures.length && waitMode) {
    failures = await waitForHealthy(WAIT_MS);
  }

  logResults(failures);
  const ok = failures.length === 0;
  console.log(ok ? 'health probe: PASS' : 'health probe: FAIL');
  process.exitCode = ok ? 0 : 1;
}

try {
  await main();
} finally {
  killChildren();
}
