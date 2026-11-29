// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { existsSync, realpathSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

export const IMAGE = /\.(?:png|jpe?g|gif|svg|webp|avif)$/i;

const LANGUAGES: Record<string, string> = {
  '.tf': 'hcl', '.tfvars': 'hcl', '.yaml': 'yaml', '.yml': 'yaml', '.sh': 'bash', '.bash': 'bash', '.json': 'json', '.jsonc': 'jsonc', '.toml': 'toml', '.conf': 'nginx',
  '.go': 'go', '.ts': 'typescript', '.tsx': 'typescript', '.js': 'javascript', '.py': 'python', '.md': 'markdown', '.sql': 'sql', '.env': 'bash', '.example': 'bash',
};
/** The language of a file, or undefined for one that does not show as code. */
export const codeLanguage = (file: string): string | undefined => LANGUAGES[extname(file).toLowerCase()];

/** A path with forward slashes. */
export const posix = (path: string): string => path.split(sep).join('/');

export function isInside(root: string, target: string): boolean {
  const path = relative(root, target);
  return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}

/** Resolves a path written in a page. Throws when it, or what a link in it leads to, is outside the root. */
export function resolveInside(root: string, from: string, path: string): string {
  const target = resolve(from, path);
  if (!isInside(root, target) || (existsSync(target) && !isInside(realpathSync(root), realpathSync(target)))) throw new Error(`${path} is outside the content root`);
  return target;
}

/** Calls `visit` for each line outside fenced code. */
export function outsideFences(lines: string[], visit: (line: string, index: number) => void): void {
  let open: string | undefined;
  lines.forEach((line, index) => {
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!open) open = marker;
      else if (marker[0] === open[0] && marker.length >= open.length && line.trim() === marker) open = undefined;
    } else if (!open) visit(line, index);
  });
}

/** Wraps code in a fence that nothing inside it can close. */
export function fenced(language: string, code: string): string {
  const longest = Math.max(2, ...[...code.matchAll(/`{3,}/g)].map(match => match[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${code}\n${fence}`;
}
