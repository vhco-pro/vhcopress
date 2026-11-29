// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { codeToHtml as highlight } from './highlighter.ts';

/** Highlights code to HTML. Shiki loads on the first call, so importing the renderer does not pull it in. */
export const codeToHtml: typeof highlight = async (code, options) => (await import('./highlighter.ts')).codeToHtml(code, options);
