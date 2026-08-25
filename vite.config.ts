import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {visualizer} from 'rollup-plugin-visualizer';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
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
      // Performance budget: any single chunk over 300 kB (raw) fails the build warning gate.
      chunkSizeWarningLimit: 300,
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
