// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { headingId } from '../shared.ts';
import type { DocsRoute, SeoIssue } from './types.ts';

export interface LintPageInput {
  relativePath: string;
  title: string;
  description: string;
  body: string;
  html?: boolean;
}

function walkOutsideFences(markdown: string, visit: (line: string) => void): void {
  let fence: { char: string; length: number } | null = null;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const match = /^\s{0,3}(`{3,}|~{3,})/.exec(rawLine);
    if (match?.[1]) {
      const char = match[1][0] ?? '`';
      const length = match[1].length;
      if (!fence) {
        fence = { char, length };
        continue;
      }
      if (fence.char === char && length >= fence.length && /^\s{0,3}(?:`{3,}|~{3,})\s*$/.test(rawLine)) {
        fence = null;
        continue;
      }
    }
    if (!fence) visit(rawLine);
  }
}

function headingText(raw: string): string {
  return raw
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1$2')
    .trim();
}

function collectAnchors(markdown: string): Set<string> {
  const anchors = new Set<string>();
  walkOutsideFences(markdown, line => {
    const match = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
    if (match?.[2]) anchors.add(headingId(headingText(match[2])));
    const idRe = /\b(?:id|name)=["']([^"']+)["']/gi;
    let idMatch: RegExpExecArray | null;
    while ((idMatch = idRe.exec(line)) !== null) {
      if (idMatch[1]) anchors.add(idMatch[1].toLowerCase());
    }
  });
  return anchors;
}

function resolveRelativeDoc(fromFile: string, href: string): string | null {
  const dirParts = fromFile.includes('/') ? fromFile.split('/').slice(0, -1) : [];
  const parts = href.split('/');
  const resolved = [...dirParts];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!resolved.length) return null;
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

/**
 * Runs framework-level SEO lint checks across built pages and routes:
 * duplicate titles/descriptions, missing descriptions, missing/multiple H1s,
 * missing image alt text, and broken relative doc links or fragment anchors.
 */
export function lintDocsSeo(pages: readonly LintPageInput[], routes: readonly DocsRoute[]): SeoIssue[] {
  const issues: SeoIssue[] = [];

  // 1. Duplicate titles and descriptions across routes
  const titles = new Map<string, string[]>();
  const descriptions = new Map<string, string[]>();
  for (const route of routes) {
    if (route.noindex) continue;
    const titleKey = route.title.trim().toLowerCase();
    const list = titles.get(titleKey) ?? [];
    list.push(route.path);
    titles.set(titleKey, list);

    const descKey = route.description.trim().toLowerCase();
    if (descKey) {
      const descList = descriptions.get(descKey) ?? [];
      descList.push(route.path);
      descriptions.set(descKey, descList);
    }
  }
  for (const [, paths] of titles) {
    if (paths.length > 1) {
      for (const path of paths) {
        issues.push({
          severity: 'warning',
          code: 'duplicate-title',
          path,
          message: `Duplicate title shared with ${paths.filter(p => p !== path).join(', ')}`,
        });
      }
    }
  }
  for (const [, paths] of descriptions) {
    if (paths.length > 1) {
      for (const path of paths) {
        issues.push({
          severity: 'warning',
          code: 'duplicate-description',
          path,
          message: `Duplicate description shared with ${paths.filter(p => p !== path).join(', ')}`,
        });
      }
    }
  }

  // Build lookup of known markdown files and their heading anchors
  const anchorsByFile = new Map<string, Set<string>>();
  for (const page of pages) {
    if (page.html) continue;
    anchorsByFile.set(page.relativePath, collectAnchors(page.body));
  }

  // 2. Per-page checks (description, H1 count, image alt, internal relative links)
  for (const page of pages) {
    if (page.html) continue;
    if (!page.description.trim()) {
      issues.push({
        severity: 'warning',
        code: 'missing-description',
        path: page.relativePath,
        message: 'Missing frontmatter description',
      });
    }

    let h1Count = 0;
    walkOutsideFences(page.body, line => {
      if (/^#\s+\S/.test(line)) h1Count++;

      // Images with empty alt text: ![](...) or ![   ](...)
      const imageRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
      let imgMatch: RegExpExecArray | null;
      while ((imgMatch = imageRe.exec(line)) !== null) {
        if (!(imgMatch[1] ?? '').trim()) {
          issues.push({
            severity: 'warning',
            code: 'missing-image-alt',
            path: page.relativePath,
            message: `Image "${imgMatch[2] ?? ''}" is missing alt text`,
          });
        }
      }

      // Relative markdown links (excluding images and external/mailto/tel links)
      const linkRe = /(?<!!)\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
      let linkMatch: RegExpExecArray | null;
      while ((linkMatch = linkRe.exec(line)) !== null) {
        const rawHref = linkMatch[1] ?? '';
        if (/^(?:https?:|mailto:|tel:|data:|\/)/i.test(rawHref)) continue;
        const hashIdx = rawHref.indexOf('#');
        const targetPart = hashIdx >= 0 ? rawHref.slice(0, hashIdx) : rawHref;
        const fragment = hashIdx >= 0 ? rawHref.slice(hashIdx + 1) : '';

        if (!targetPart) {
          // Same-page anchor check
          if (fragment && !anchorsByFile.get(page.relativePath)?.has(fragment.toLowerCase())) {
            issues.push({
              severity: 'warning',
              code: 'broken-internal-link',
              path: page.relativePath,
              message: `Broken anchor "#${fragment}"`,
            });
          }
          continue;
        }

        // Only check links targeting markdown docs or extensionless doc paths
        if (/\.(?:png|jpe?g|gif|webp|svg|ico|pdf|json|ya?ml|txt|zip|html)$/i.test(targetPart)) continue;

        const cleanTarget = targetPart.replace(/\/+$/, '');
        const resolved = resolveRelativeDoc(page.relativePath, cleanTarget);
        const candidates = resolved === null
          ? []
          : resolved.endsWith('.md')
            ? [resolved]
            : [`${resolved}.md`, `${resolved}/README.md`, `${resolved}/readme.md`];
        const matchedFile = candidates.find(candidate => anchorsByFile.has(candidate));

        if (!matchedFile) {
          issues.push({
            severity: 'warning',
            code: 'broken-internal-link',
            path: page.relativePath,
            message: `Broken internal link "${rawHref}"`,
          });
        } else if (fragment && !anchorsByFile.get(matchedFile)?.has(fragment.toLowerCase())) {
          issues.push({
            severity: 'warning',
            code: 'broken-internal-link',
            path: page.relativePath,
            message: `Broken anchor "${rawHref}" (heading "#${fragment}" not found in ${matchedFile})`,
          });
        }
      }
    });

    if (h1Count === 0) {
      issues.push({
        severity: 'warning',
        code: 'missing-h1',
        path: page.relativePath,
        message: 'Page has no H1 heading',
      });
    } else if (h1Count > 1) {
      issues.push({
        severity: 'warning',
        code: 'multiple-h1',
        path: page.relativePath,
        message: `Page has ${h1Count} H1 headings (expected 1)`,
      });
    }
  }

  return issues;
}
