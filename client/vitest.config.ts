import { defineConfig } from 'vitest/config';

/**
 * Unit tests for the client's framework-agnostic logic (pure utilities, pipe
 * transforms, query/aggregation helpers). Angular component/template testing is
 * intentionally out of scope here — these specs run fast with no TestBed and no
 * browser, and guard the shared logic the whole app relies on (e.g. the
 * client-side `applyListQuery` drill engine that mirrors the server).
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    passWithNoTests: false,
  },
});
