// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
export interface DocFrontmatter {
  title?: string;
  description?: string;
  status?: string;
  status_description?: string;
  author?: string;
  priority?: string;
  created?: string;
  updated?: string;
  issue?: string;
  goal?: string;
  [key: string]: unknown;
}

const FRONTMATTER_RE = /(?:^|\n)---\s*\n([\s\S]*?)\n---\s*\n/;

export function parseFrontmatter(raw: string): { meta: DocFrontmatter; body: string } {
  const match = raw.match(FRONTMATTER_RE);
  if (!match) return { meta: {}, body: raw };

  const block = match[1] ?? '';
  const meta: DocFrontmatter = {};
  for (const line of block.split('\n')) {
    const kv = /^([\w-]+):\s*(.+)$/.exec(line);
    if (kv?.[1] && kv[2]) {
      meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  // Remove the entire frontmatter block (including any preceding copyright comment)
  const body = raw.replace(/^[\s\S]*?---\s*\n[\s\S]*?\n---\s*\n/, '');
  return { meta, body };
}
