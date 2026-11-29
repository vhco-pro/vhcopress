// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node', include: ['test/*.test.ts', 'test/{build,release}/**/*.test.ts'], globalSetup: ['./test/build-once.ts'], testTimeout: 30_000 } },
      { test: { name: 'dom', include: ['test/{renderer,viewer}/**/*.test.{ts,tsx}'], environment: 'happy-dom', setupFiles: ['./test/setup.ts'] } },
    ],
  },
});
