/**
 * Unit test configuration for payment-methods-advanced and other feature tests.
 * Separate from the storybook vitest config.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const dirname =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    name: 'unit',
    environment: 'node',
    globals: true,
    include: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
    exclude: ['node_modules/**', '.storybook/**'],
    alias: {
      '@': path.resolve(dirname, '.'),
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(dirname, '.'),
    },
  },
});
