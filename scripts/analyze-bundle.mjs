#!/usr/bin/env node
import { analyzeBuild, renderReport, runChecks } from './verify-build.mjs';

let analysis;
try {
  analysis = analyzeBuild();
} catch (err) {
  console.error(`[analyze-bundle] ${err.message}`);
  process.exit(1);
}

console.log('\n── Bundle analysis report ──');
renderReport(analysis);

const { ok } = runChecks(analysis);
if (!ok) {
  console.error('\n[analyze-bundle] bundle size thresholds breached.\n');
  process.exit(1);
}
console.log('\n[analyze-bundle] bundle size thresholds OK.\n');
