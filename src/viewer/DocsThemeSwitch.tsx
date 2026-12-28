// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { Moon, Sun } from 'lucide-react';
import type { DocsTheme } from '../renderer/DocsEnvironment.tsx';

/** Controlled pill switch, using the host's existing theme and palette. */
export function DocsThemeSwitch({ theme, onThemeChange }: { theme: DocsTheme; onThemeChange: (theme: DocsTheme) => void }) {
  const dark = theme === 'dark';
  return <button type="button" role="switch" aria-label="Dark mode" aria-checked={dark}
    title={`Switch to ${dark ? 'light' : 'dark'} theme`}
    className="docs-theme-switch" onClick={() => onThemeChange(dark ? 'light' : 'dark')}>
    <span className="docs-theme-switch-check">
      <Sun className="docs-theme-switch-sun" aria-hidden="true" />
      <Moon className="docs-theme-switch-moon" aria-hidden="true" />
    </span>
  </button>;
}
