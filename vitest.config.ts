/// <reference types="vitest" />
import { mergeConfig } from 'vitest/config';
import { creerViteConfig } from './vite.config';

export default mergeConfig(creerViteConfig('test'), {
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.spec.ts'],
    exclude: ['tests/e2e/*.spec.ts'],
    sequence: { shuffle: true },
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
