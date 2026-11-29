// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import MiniSearch from 'minisearch';
import { headingId } from '../shared.ts';
import { outsideFences } from './files.ts';
import type { Page } from './pages.ts';

const BODY_LIMIT = 10_000;

/** Plain text for the index. Each pattern repeats until nothing changes, so removing one tag cannot reveal another. */
function plainText(markdown: string): string {
  let text = markdown, previous: string;
  do {
    previous = text;
    text = text
      .replace(/^:::.*$/gm, '')
      .replace(/^\s{0,3}(?:`{3,}|~{3,}).*$/gm, '')
      .replace(/<[^<>]*>/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/(\*{1,3}|~~)(.*?)\1/g, '$2')
      .replace(/^[-*_]{3,}\s*$/gm, '')
      .replace(/^>\s?/gm, '');
  } while (text !== previous);
  return text.replace(/\|/g, ' ').replace(/^[-: ]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

function sectionHeadings(markdown: string): { text: string; anchor: string; level: number }[] {
  const headings: { text: string; anchor: string; level: number }[] = [];
  outsideFences(markdown.split('\n'), line => {
    const match = /^(#{2,3})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
    if (!match?.[1] || !match[2]) return;
    const text = match[2].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1$2').trim();
    headings.push({ text, anchor: headingId(text), level: match[1].length });
  });
  return headings;
}

/** The serialised search index the viewer loads. */
export function buildSearchIndex(pages: Page[]): string {
  const index = new MiniSearch({
    fields: ['title', 'description', 'headings', 'body'],
    storeFields: ['title', 'description', 'path', 'sectionHeadings'],
  });
  for (const page of pages) {
    const headings = sectionHeadings(page.body);
    index.add({
      id: page.relativePath, path: page.relativePath, title: page.title, description: page.description,
      headings: headings.map(heading => heading.text).join(' '), sectionHeadings: JSON.stringify(headings), body: plainText(page.body).slice(0, BODY_LIMIT),
    });
  }
  return JSON.stringify(index);
}
