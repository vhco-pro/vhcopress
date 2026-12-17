// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { describe, expect, it } from 'vitest';
import { mermaidConfig } from '../../src/renderer/mermaidTheme.ts';

describe('mermaidConfig', () => {
  it('draws the nodes with solid fills and borders in both modes', () => {
    for (const mode of ['light', 'dark'] as const) {
      const config = mermaidConfig(mode);
      const variables = config.themeVariables as Record<string, unknown> | undefined;
      expect(variables?.primaryColor).toMatch(/^#[0-9a-f]{6}$/);
      expect(variables?.primaryBorderColor).toMatch(/^#[0-9a-f]{6}$/);
      expect(config.themeCSS).not.toContain('stroke:url(');
    }
  });

  it('keeps strict sanitization in both modes', () => {
    expect(mermaidConfig('dark').securityLevel).toBe('strict');
    expect(mermaidConfig('light').securityLevel).toBe('strict');
  });

  it('uses the base theme so the house palette is honoured', () => {
    expect(mermaidConfig('dark').theme).toBe('base');
  });

  it('pairs light and dark with different surfaces and text', () => {
    const dark = mermaidConfig('dark').themeVariables as Record<string, unknown> | undefined;
    const light = mermaidConfig('light').themeVariables as Record<string, unknown> | undefined;
    expect(dark?.darkMode).toBe(true);
    expect(light?.darkMode).toBe(false);
    expect(dark?.primaryColor).not.toBe(light?.primaryColor);
    expect(dark?.primaryTextColor).not.toBe(light?.primaryTextColor);
  });
});
