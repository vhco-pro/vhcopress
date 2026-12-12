// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { DocsIndex, DocTreeNode } from '../viewer/docsTypes.ts';
import type { BreadcrumbItem, DocsRoute } from './types.ts';

/** Normalizes a route base path such as `/docs/` to `/docs` (or `''` for root). */
export function cleanRouteBase(value = ''): string {
  if (value === '' || value === '/') return '';
  const normalized = value.replace(/\/+$/, '');
  if (!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+$/.test(normalized)) {
    throw new Error(`Invalid route base path: ${value}`);
  }
  return normalized;
}

/**
 * Validates an explicit operator-owned HTTPS site URL (never derived from Host headers).
 * Returns the normalized origin, base path, and combined siteUrl without trailing slash.
 */
export function cleanSiteUrl(url: string): { siteUrl: string; origin: string; basePath: string } {
  if (!url || /[\\\s"'<>$;#%]/.test(url) || url.includes('/../') || url.includes('/./')) {
    throw new Error(`Invalid public site URL: ${url}`);
  }
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Public site URL must be an HTTPS origin with an optional clean base path');
  }
  const basePath = cleanRouteBase(parsed.pathname);
  return { siteUrl: parsed.origin + basePath, origin: parsed.origin, basePath };
}

function segmentLabel(segment: string): string {
  return segment
    .replace(/\.md$/i, '')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(/\bApi\b/g, 'API');
}

function breadcrumbsFor(
  base: string,
  segments: readonly string[],
  flat: Record<string, DocTreeNode>,
  rootLabel: string,
  isFile: boolean,
): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [{ name: rootLabel, path: base || '/' }];
  for (let i = 0; i < segments.length; i++) {
    const partial = segments.slice(0, i + 1).join('/');
    const last = i === segments.length - 1;
    const node = last && isFile
      ? flat[`${partial}.md`]
      : flat[`${partial}/README.md`] ?? flat[`${partial}/readme.md`];
    const name = node?.title && node.title !== 'README' ? node.title : segmentLabel(segments[i] ?? '');
    items.push({ name, path: `${base}/${partial}` });
  }
  return items;
}

export interface BuildDocsRoutesOptions {
  /** Route prefix for the collection; defaults to `/docs`. */
  basePath?: string;
  /** Site or collection name used in fallback descriptions and root breadcrumb. */
  siteName?: string;
  /** Fallback description for the collection root when README has none. */
  defaultDescription?: string;
}

/** Builds a deterministic, canonical route inventory from a built `DocsIndex`. */
export function buildDocsRoutes(index: DocsIndex, options: BuildDocsRoutesOptions = {}): DocsRoute[] {
  const base = cleanRouteBase(options.basePath ?? '/docs');
  const rootLabel = options.siteName ? `${options.siteName} Documentation` : 'Documentation';
  const suffix = options.siteName ? ` for ${options.siteName}` : '';
  const routes = new Map<string, DocsRoute>();

  function visitDirectories(nodes: readonly DocTreeNode[]): void {
    for (const node of nodes) {
      if (node.type !== 'directory') continue;
      const segments = node.path.split('/').filter(Boolean);
      const title = segmentLabel(segments.at(-1) ?? node.name);
      const path = `${base}/${node.path}`;
      routes.set(path, {
        path,
        kind: 'docs-index',
        folder: node.path,
        title,
        description: `Browse ${title.toLowerCase()} documentation${suffix}.`,
        breadcrumbs: breadcrumbsFor(base, segments, index.flat, rootLabel, false),
      });
      visitDirectories(node.children ?? []);
    }
  }

  visitDirectories(index.tree);

  for (const [source, node] of Object.entries(index.flat)) {
    if (!source.endsWith('.md')) continue;
    if (source.includes('..') || source.startsWith('/') || source.includes('\\')) {
      throw new Error(`Invalid public document source: ${source}`);
    }
    const isRootReadme = /^README\.md$/i.test(source);
    const isFolderReadme = !isRootReadme && /\/README\.md$/i.test(source);
    const folder = isRootReadme ? '' : isFolderReadme ? source.replace(/\/README\.md$/i, '') : undefined;
    const relPath = folder !== undefined ? folder : source.slice(0, -3);
    const path = relPath ? `${base}/${relPath}` : (base || '/');
    const segments = relPath ? relPath.split('/').filter(Boolean) : [];
    const fallbackTitle = isRootReadme
      ? rootLabel
      : folder
        ? segmentLabel(folder.split('/').at(-1) ?? folder)
        : segmentLabel(relPath.split('/').at(-1) ?? relPath);
    const title = node.title && !/^readme$/i.test(node.title) ? node.title : fallbackTitle;
    const description = node.description?.trim()
      || (isRootReadme && options.defaultDescription?.trim())
      || `${title}: documentation${suffix}.`;

    routes.set(path, {
      path,
      kind: folder !== undefined && (node.layout === 'overview' || isRootReadme) ? 'docs-index' : 'docs',
      source,
      ...(folder !== undefined ? { folder } : {}),
      title,
      description,
      breadcrumbs: breadcrumbsFor(base, segments, index.flat, rootLabel, folder === undefined),
      ...(node.published ? { published: node.published } : {}),
      ...(node.updated ? { updated: node.updated } : {}),
      ...(node.author ? { author: node.author } : {}),
      ...(node.noindex ? { noindex: true } : {}),
    });
  }

  const seen = new Set<string>();
  for (const route of routes.values()) {
    if (seen.has(route.path)) throw new Error(`Duplicate route: ${route.path}`);
    seen.add(route.path);
    if (!route.title.trim() || !route.description.trim() || !/^\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]*$/.test(route.path)) {
      throw new Error(`Invalid route metadata: ${route.path}`);
    }
  }

  return [...routes.values()].sort((a, b) => a.path.localeCompare(b.path));
}
