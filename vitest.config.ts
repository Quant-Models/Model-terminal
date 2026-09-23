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
     statements: 50,
     branches: 35,
     functions: 45,
     lines: 50,
    },
  },
 },
});
