// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import type { MermaidConfig } from 'mermaid';

export type MermaidThemeMode = 'light' | 'dark';

const FONT_FAMILY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

interface Palette {
  node: string;
  text: string;
  mutedText: string;
  line: string;
  nodeBorder: string;
  softLine: string;
  cluster: string;
  clusterBorder: string;
  clusterText: string;
  labelBackground: string;
  note: string;
  noteBorder: string;
  activation: string;
}

// Light mode gets real light values and dark mode sits beside it: the diagram is
// drawn on a themed surface, so one palette cannot serve both.
const PALETTES: Record<MermaidThemeMode, Palette> = {
  dark: {
    node: '#111e37',
    text: '#e2e8f0',
    mutedText: '#b5c2d4',
    line: '#a6b4c9',
    nodeBorder: '#617ca4',
    softLine: '#6f7e95',
    cluster: 'rgba(56,189,248,0.045)',
    clusterBorder: 'rgba(148,163,184,0.28)',
    clusterText: '#67e8f9',
    labelBackground: '#111e37',
    note: 'rgba(168,85,247,0.14)',
    noteBorder: 'rgba(168,85,247,0.55)',
    activation: '#22d3ee',
  },
  light: {
    node: '#ffffff',
    text: '#0f172a',
    mutedText: '#475569',
    line: '#4d617a',
    nodeBorder: '#8295ad',
    softLine: '#70859f',
    cluster: 'rgba(99,102,241,0.045)',
    clusterBorder: 'rgba(100,116,139,0.35)',
    clusterText: '#4f46e5',
    labelBackground: '#ffffff',
    note: 'rgba(168,85,247,0.10)',
    noteBorder: 'rgba(147,51,234,0.5)',
    activation: '#06b6d4',
  },
};

function themeCss(c: Palette): string {
  return `
    .node rect,rect.actor{rx:10px;ry:10px}
    .cluster rect{rx:14px;ry:14px;stroke-dasharray:5 4;stroke-width:1px!important}
    .cluster-label,.cluster-label span,.cluster text{font-weight:600;letter-spacing:.04em;font-size:12.5px!important;fill:${c.clusterText}!important;color:${c.clusterText}!important}
    .flowchart-link,.messageLine0,.messageLine1{stroke-width:1.5px!important;opacity:.9}
    .edgeLabel,.edgeLabel span,.edgeLabel p{font-size:12.5px!important;color:${c.mutedText}!important;fill:${c.mutedText}!important;background:${c.labelBackground}!important}
    .actor-line{stroke-dasharray:3 4}
    .messageText{font-size:13px!important}
  `;
}

/**
 * Solid nodes and dashed group panels, with a palette for each theme.
 */
export function mermaidConfig(mode: MermaidThemeMode): MermaidConfig {
  const c = PALETTES[mode];
  return {
    startOnLoad: false,
    // 'strict' sanitizes rendered HTML and disallows click-handlers/script in diagram
    // source, closing a stored-XSS vector (diagrams come from Markdown docs that can be
    // contributed via PR). 'loose' would let a crafted diagram inject markup/handlers.
    securityLevel: 'strict',
    // 'base' is the only Mermaid theme that honours themeVariables in full; the named themes
    // override most of them.
    theme: 'base',
    look: 'classic',
    flowchart: { wrappingWidth: 220, padding: 14, nodeSpacing: 44, rankSpacing: 52 },
    themeVariables: {
      darkMode: mode === 'dark',
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      background: 'transparent',
      primaryColor: c.node,
      primaryTextColor: c.text,
      primaryBorderColor: c.nodeBorder,
      lineColor: c.line,
      secondaryColor: c.node,
      tertiaryColor: c.node,
      mainBkg: c.node,
      nodeBorder: c.nodeBorder,
      textColor: c.text,
      clusterBkg: c.cluster,
      clusterBorder: c.clusterBorder,
      titleColor: c.clusterText,
      edgeLabelBackground: c.labelBackground,
      actorBkg: c.node,
      actorBorder: c.nodeBorder,
      actorTextColor: c.text,
      actorLineColor: c.softLine,
      signalColor: c.line,
      signalTextColor: c.text,
      labelBoxBkgColor: c.node,
      labelBoxBorderColor: c.clusterBorder,
      labelTextColor: c.mutedText,
      loopTextColor: c.mutedText,
      noteBkgColor: c.note,
      noteBorderColor: c.noteBorder,
      noteTextColor: c.text,
      activationBkgColor: c.activation,
      activationBorderColor: c.activation,
      sequenceNumberColor: c.node,
    },
    themeCSS: themeCss(c),
  };
}
