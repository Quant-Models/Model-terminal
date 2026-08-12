#!/usr/bin/env node
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * Asserts that target path remains safely inside the repository
 */
function assertSafePath(targetPath) {
  const resolved = path.resolve(targetPath);
  const rootPrefix = REPO_ROOT.endsWith(path.sep) ? REPO_ROOT : REPO_ROOT + path.sep;
  if (resolved !== REPO_ROOT && !resolved.startsWith(rootPrefix)) {
    throw new Error(`Security Violation: Target path is outside repository root:\n  - Target: ${resolved}\n  - Root: ${REPO_ROOT}`);
  }
  return resolved;
}

async function main() {
  console.log('🚀 Validating model registry...');

  const testFile = assertSafePath(path.join(REPO_ROOT, 'src', '__tests__', 'registryIntegrity.test.ts'));
  const vitestBin = assertSafePath(path.join(REPO_ROOT, 'node_modules', 'vitest', 'vitest.mjs'));

  for (const [label, file] of [['registry integrity test', testFile], ['vitest', vitestBin]]) {
    if (!fs.existsSync(file)) {
      throw new Error(`${label} not found at ${path.relative(REPO_ROOT, file)}. Run \`npm install\` from the repo root first.`);
    }
  }

  console.log(`Running: vitest ${path.relative(REPO_ROOT, testFile)}`);
  const result = spawnSync(process.execPath, [vitestBin, 'run', testFile], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    throw new Error(`model registry integrity check failed (exit code ${result.status}).`);
  }
  console.log(`✅ Finished successfully. Model registry is consistent (${path.relative(REPO_ROOT, testFile)}).`);
}

main().catch((err) => {
  console.error(`❌ Script failed: ${err.message}`);
  process.exit(1);
});
