import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';
import {visualizer} from 'rollup-plugin-visualizer';

// Vendor buckets that are intentionally large but always fetched lazily.
// They are exempt from the raw-size warning because the real budget is
// gzip-enforced by scripts/verify-build.mjs (largest dynamic ≤ 300 kB gz).
const SANCTIONED_LARGE_VENDORS = ['vendor-echarts', 'vendor-recharts'];
const PERF_BUDGET_RAW_KB = 300;

/**
 * Raw-size budget gate: warns for any chunk over PERF_BUDGET_RAW_KB unless it
 * is an explicitly sanctioned lazy vendor bucket. Replaces Rollup's built-in
 * chunkSizeWarningLimit so sanctioned vendors cannot normalize oversized
 * *application* chunks — those still (and only they) trigger a warning.
 */
function perfBudget(): Plugin {
  return {
    name: 'perf-budget',
    apply: 'build',
    generateBundle(_, bundle) {
      const offenders: string[] = [];
      const sanctioned: string[] = [];
      for (const [file, chunk] of Object.entries(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const kb = chunk.code.length / 1024;
        if (kb <= PERF_BUDGET_RAW_KB) continue;
        const bucket = SANCTIONED_LARGE_VENDORS.find((v) => file.includes(v));
        if (bucket) sanctioned.push(`${bucket} (${kb.toFixed(0)} kB)`);
        else offenders.push(`${file} (${kb.toFixed(0)} kB)`);
      }
      if (sanctioned.length) {
        console.log(`[perf-budget] sanctioned lazy vendor chunks > ${PERF_BUDGET_RAW_KB} kB raw: ${sanctioned.join(', ')}`);
      }
      if (offenders.length) {
        this.warn(
          `[perf-budget] chunk(s) over ${PERF_BUDGET_RAW_KB} kB raw — code-split them or extend SANCTIONED_LARGE_VENDORS deliberately:\n  `
          + offenders.join('\n  '),
        );
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      perfBudget(),
      // Interactive bundle report: run with ANALYZE=1 (`npm run analyze`).
      ...(process.env.ANALYZE
        ? [
            visualizer({
              open: false,
              template: 'treemap',
              gzipSize: true,
              brotliSize: true,
              filename: 'dist/report.html',
            }),
            // Machine-readable companion for scripted budget forensics.
            visualizer({
              open: false,
              template: 'raw-data',
              gzipSize: true,
              brotliSize: true,
              filename: 'dist/report-stats.json',
            }),
          ]
        : []),
    ],
    server: {
      port: 4173,
      host: '0.0.0.0',
    },
    build: {
      // Built-in warning disabled in favour of the perf-budget plugin above,
      // which applies the same 300 kB raw limit but exempts sanctioned lazy
      // vendor buckets instead of spamming every build.
      chunkSizeWarningLimit: 100_000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              // Pin the heavy shared model datasets into one cacheable async chunk
              // so first-load budget accounting stays clean.
              const norm = id.replace(/\\/g, '/');
              // MUST precede the modelMetadata/grading rule: gradeMeta is the
              // tiny dependency-free core imported by entry-level UI. Without
              // its own bucket it gets absorbed into data-model-metadata and
              // drags the full ~41 KB gz corpus back into first load.
              if (/\/src\/shared\/gradeMeta\.ts$/.test(norm)) return 'data-grade-meta';
              if (/\/src\/shared\/(modelMetadata|grading)\.ts$/.test(norm)) return 'data-model-metadata';
              return;
            }
            const rel = id.split('node_modules')[1].replace(/^[\\/]/, '');
            const pkg = rel.startsWith('@') ? rel.split(/[\\/]/).slice(0, 2).join('/') : rel.split(/[\\/]/)[0];
            if (['react', 'react-dom', 'scheduler', 'react-is', 'object-assign'].includes(pkg)) return 'vendor-react';
            // vendor-three is a forward-compatibility bucket: three.js / R3F are
            // not currently installed. If they ever are, they land in their own
            // cacheable async chunk instead of bloating first load.
            if (['three', '@react-three/fiber', '@react-three/drei'].includes(pkg)) return 'vendor-three';
            if (
              ['recharts', 'victory-vendor'].includes(pkg) ||
              pkg.startsWith('d3-') ||
              // recharts' internal state layer — keep it out of first load.
              ['@reduxjs/toolkit', 'redux', 'reselect', 'immer'].includes(pkg)
            ) return 'vendor-recharts';
            if (pkg === 'zrender') return 'vendor-echarts';
            if (pkg === 'echarts' || pkg.startsWith('echarts/')) return 'vendor-echarts';
            if (pkg === 'katex' || pkg.startsWith('react-katex')) return 'vendor-katex';
            if (['motion', 'framer-motion', 'motion-dom', 'motion-utils'].includes(pkg)) return 'vendor-motion';
            // NO catch-all: lumping every remaining package into one `vendor`
            // chunk let entry-needed modules (lucide, lz-string, toast) drag
            // async-only libraries into first load. Rollup now splits them
            // naturally along dynamic-import boundaries.
            return;
          },
        },
      },
    },
  };
});
