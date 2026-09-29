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
      // floor(measured) - 2, measured 2026-09-29: 66.45 / 44.19 / 55.72 / 67.92.
      // Raise only when measured - threshold >= 3 (see CONCERNS.md 5.3).
      statements: 64,
      branches: 42,
      functions: 53,
      lines: 65,
    },
  },
 },
});
