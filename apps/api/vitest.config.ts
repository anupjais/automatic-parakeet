import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },

  test: {
    globals: true,
    root: './',

    // Unit tests only
    include: ['src/**/*.spec.ts'],

    // Explicitly exclude other test suites
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'test/**',
      '**/*.e2e-spec.ts',
      '**/*.integration.spec.ts',
    ],
  },
});
