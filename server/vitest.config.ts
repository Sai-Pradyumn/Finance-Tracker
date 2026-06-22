import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    // First integration run downloads an in-memory MongoDB binary — allow time.
    hookTimeout: 120000,
    // Required env so config/environment.ts passes validation when modules import it.
    env: {
      NODE_ENV: 'testing',
      MONGO_URI: 'mongodb://localhost:27017/finance_tracker_test',
      JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-characters-long',
      JWT_REFRESH_SECRET: 'test-refresh-secret-that-is-at-least-32-characters-long',
    },
  },
});
