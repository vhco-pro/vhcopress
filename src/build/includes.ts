// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { codeLanguage, fenced, outsideFences, resolveInside } from './files.ts';

/** Replaces each `<<< ./path#L1-L2` line outside fenced code with that file, or those lines of it, as a code block. */
export function processFileInclusions(content: string, page: string, root: string): string {
  const lines = content.split('\n');
  outsideFences([...lines], (line, index) => {
    const path = /^<<<\s+(\S+)$/.exec(line.trim())?.[1];
    if (!path) return;
    const [, file = path, start, end] = /^(.+)#L(\d+)-L?(\d+)$/.exec(path) ?? [];
    let text: string;
    try { text = readFileSync(resolveInside(root, dirname(page), file), 'utf8'); } catch (error) { throw new Error(`${page}: cannot include ${path}: ${(error as Error).message}`, { cause: error }); }
    const selected = start && end ? text.split('\n').slice(Number(start) - 1, Number(end)).join('\n') : text;
    lines[index] = fenced(codeLanguage(file) ?? '', selected.trimEnd());
  });
  return lines.join('\n');
}
