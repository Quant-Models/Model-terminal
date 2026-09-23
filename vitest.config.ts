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
    statements: 30,
    branches: 30,
    functions: 30,
    lines: 30,
   },
  },
 },
});
