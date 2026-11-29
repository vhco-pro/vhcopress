// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { parse } from 'yaml';
import { FRONTMATTER } from '../shared.ts';
import type { SourceFile } from './scan.ts';

export type Transform = (content: string, file: { path: string }) => string | Promise<string>;
export interface Page extends SourceFile {
  /** Markdown as it is published; empty for a saved HTML page. */
  content: string;
  /** Markdown without frontmatter. */
  body: string;
  html: boolean;
  title: string;
  description: string;
  metadata: Record<string, unknown>;
}

/** Reads pages once, so copying, navigation and search all see the same transformed content. */
export function readPages(files: SourceFile[], transform: Transform = content => content): Promise<Page[]> {
  return Promise.all(files.map(async file => {
    const source = readFileSync(file.fullPath, 'utf8');
    const name = basename(file.relativePath, extname(file.relativePath));
    if (/\.html$/i.test(file.relativePath)) {
      const title = /<title\b[^>]*>([^<]*)<\/title>/i.exec(source)?.[1]?.replace(/\s+/g, ' ').trim();
      return { ...file, content: '', body: '', html: true, title: title || name, description: '', metadata: {} };
    }
    const content = await transform(source, { path: file.relativePath });
    const match = FRONTMATTER.exec(content);
    const metadata = match ? frontmatter(match[1] ?? '', file.relativePath) : {};
    const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
    return { ...file, content, body: match ? content.slice(match[0].length) : content, html: false, title: text(metadata.title) || name.replace(/[-_]/g, ' '), description: text(metadata.description), metadata };
  }));
}

function frontmatter(source: string, path: string): Record<string, unknown> {
  let data: unknown;
  try { data = parse(source); } catch (error) { throw new Error(`${path}: invalid frontmatter: ${(error as Error).message}`, { cause: error }); }
  if (data === null || data === undefined) return {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error(`${path}: frontmatter must be a mapping`);
  return data as Record<string, unknown>;
}
