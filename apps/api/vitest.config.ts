import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },

  test: {
    globals: true,
    root: './',

    include: ['src/**/*.spec.ts'],

    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'test/**',
      '**/*.e2e-spec.ts',
      '**/*.integration.spec.ts',
    ],

    coverage: {
      provider: 'v8',
      exclude: ['**/node_modules/**', '**/dist/**', 'src/auth/dto/**'],
    },
  },
});
