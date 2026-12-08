/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'dist', '.idea', '.git', '.cache'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'json-summary', 'html'],
      exclude: ['node_modules/', 'src/setupTests.ts', '**/*.d.ts', '**/*.stories.tsx', '**/index.ts'],
      // Medido em 07/12/2026 com `vitest run --coverage` (statements 74.93 /
      // branches 66.38 / functions 69.29 / lines 78.14). O baseline anterior
      // (28/07/2026) já estava abaixo do piso abaixo, ou seja, não descrevia
      // nada: os `thresholds` são o piso real e a regra é ratchet — só sobem,
      // nunca descem. O medido está ~6 pontos (lines/statements) e ~12 pontos
      // (functions) acima do piso: dá para subir num passo próprio, com o dono.
      thresholds: {
        lines: 72,
        functions: 57,
        branches: 61,
        statements: 68,
      },
    },
    testTimeout: 10000,
    hookTimeout: 10000,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
