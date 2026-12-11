import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rls/**/*.test.ts'],
    globalSetup: ['tests/rls/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 20000,
  },
});
