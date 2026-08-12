#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeBuild, renderReport, runChecks } from './verify-build.mjs';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..');

async function main() {
  const analysis = analyzeBuild();

  console.log('\n── Bundle analysis report ──');
  renderReport(analysis);

  const { ok } = runChecks(analysis);
  if (!ok) {
    throw new Error('[analyze-bundle] bundle size thresholds breached.');
  }
  console.log('\n[analyze-bundle] bundle size thresholds OK.\n');
  console.log(`✅ Finished. Analyzed: ${path.relative(REPO_ROOT, path.join(REPO_ROOT, 'dist'))}/`);
}

main().catch((err) => {
  console.error(`❌ [analyze-bundle] ${err.message}`);
  process.exit(1);
});
