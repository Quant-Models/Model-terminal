import { defineConfig } from 'vitest/config';

export default defineConfig({
 test: {
  include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  environment: 'node',
  globals: true,
  coverage: {
   provider: 'v8',
   include: ['src/**/*.{ts,tsx}'],
   exclude: ['src/**/*.test.*', 'src/**/types/**'],
   reporter: ['text', 'lcov'],
    thresholds: {
      // floor(measured) - 2, measured 2026-10-09: 66.92 / 44.90 / 56.09 / 68.55.
      // Raise only when measured - threshold >= 3.
      statements: 64,
      branches: 42,
      functions: 54,
      lines: 66,
    },
  },
 },
});
