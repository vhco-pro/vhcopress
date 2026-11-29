// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

/**
 * The one syntax highlighter. Load it through a dynamic import, never the `shiki` package entry:
 * that entry compiles Oniguruma to WebAssembly, which a strict Content Security Policy refuses.
 * This module runs Shiki on its JavaScript regex engine. Languages and themes load on demand.
 */

import { createBundledHighlighter, createSingletonShorthands } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { bundledLanguages } from 'shiki/langs';
import { bundledThemes } from 'shiki/themes';

const shorthands = createSingletonShorthands(
  createBundledHighlighter({
    langs: bundledLanguages,
    themes: bundledThemes,
    // `forgiving`: a grammar pattern the JavaScript engine cannot compile is
    // skipped, costing that one rule's colouring, instead of failing the block.
    engine: () => createJavaScriptRegexEngine({ forgiving: true }),
  }),
);

/**
 * True when highlighting failed only because the language is not one Shiki
 * bundles (`tree`, `env`, a typo in a fence). That is expected input, and the
 * caller falls back to plain text. Anything else is a defect.
 */
export function isUnknownLanguageError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  // Anchored on "Language": Shiki words an unknown theme the same way, and a
  // theme name comes from our code, not from a document, so that one is a defect.
  return /^Language .* is not included in this bundle/.test(message);
}

/**
 * Highlight `code` to an HTML string. Same options as Shiki's own `codeToHtml`.
 *
 * It still rejects on failure, so callers keep their plain-text fallback, but a
 * failure that is not an unknown language is reported first. The callers'
 * fallbacks are what made the original defect invisible.
 */
export const codeToHtml: typeof shorthands.codeToHtml = async (code, options) => {
  try {
    return await shorthands.codeToHtml(code, options);
  } catch (error) {
    if (!isUnknownLanguageError(error)) {
      console.error('Syntax highlighting failed:', error);
    }
    throw error;
  }
};
