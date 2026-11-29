// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4179', trace: 'off' },
  webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4179 --strictPort', cwd: 'example/.site', url: 'http://127.0.0.1:4179', reuseExistingServer: false },
});
