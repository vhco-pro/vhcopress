// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { escapeHtml } from './head.ts';
import { cleanRouteBase, cleanSiteUrl } from './routes.ts';
import type { DocsRoute, SeoSiteConfig } from './types.ts';

/**
 * Generates `sitemap.xml` from canonical routes.
 * Returns `null` when `indexing` is not explicitly enabled or `siteUrl` is absent.
 */
export function buildSitemapXml(routes: readonly DocsRoute[], config: SeoSiteConfig): string | null {
  if (!config.indexing || !config.siteUrl) return null;
  const { siteUrl } = cleanSiteUrl(config.siteUrl);
  const indexable = routes.filter(route => !route.noindex);
  const entries = indexable.map(route => {
    const loc = `<loc>${escapeHtml(siteUrl + route.path)}</loc>`;
    const lastmod = route.updated ? `<lastmod>${escapeHtml(route.updated)}</lastmod>` : '';
    return `<url>${loc}${lastmod}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Generates `robots.txt`.
 * Declares `Sitemap:` only when `indexing` is enabled and `siteUrl` is configured.
 */
export function buildRobotsTxt(config: SeoSiteConfig): string {
  const blocks: string[] = [];

  if (config.robots?.rules?.length) {
    for (const rule of config.robots.rules) {
      const lines = [`User-agent: ${rule.userAgent}`];
      for (const path of rule.allow ?? []) lines.push(`Allow: ${path}`);
      for (const path of rule.disallow ?? []) lines.push(`Disallow: ${path}`);
      blocks.push(lines.join('\n'));
    }
  }

  const defaultLines = ['User-agent: *', 'Allow: /'];
  for (const path of config.robots?.disallow ?? []) defaultLines.push(`Disallow: ${path}`);
  blocks.push(defaultLines.join('\n'));

  if (config.indexing && config.siteUrl) {
    const { siteUrl } = cleanSiteUrl(config.siteUrl);
    blocks.push(`Sitemap: ${siteUrl}/sitemap.xml`);
  }

  return `${blocks.join('\n\n')}\n`;
}

/** Generates `llms.txt` — a concise Markdown index of public documentation for LLM/AI search fetchers. */
export function buildLlmsTxt(routes: readonly DocsRoute[], config: SeoSiteConfig): string {
  const base = config.siteUrl ? cleanSiteUrl(config.siteUrl).siteUrl : '';
  const indexable = routes.filter(route => !route.noindex);
  const lines: string[] = [`# ${config.siteName}`];

  if (config.defaultDescription?.trim()) {
    lines.push('', `> ${config.defaultDescription.trim()}`);
  }

  const sections = new Map<string, DocsRoute[]>();
  const collectionBase = cleanRouteBase(config.basePath ?? '/docs');

  for (const route of indexable) {
    const rel = route.path.startsWith(`${collectionBase}/`)
      ? route.path.slice(collectionBase.length + 1)
      : '';
    const section = rel.includes('/') ? (rel.split('/')[0] ?? 'Documentation') : 'Documentation';
    const label = section === 'Documentation'
      ? section
      : section.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const list = sections.get(label) ?? [];
    list.push(route);
    sections.set(label, list);
  }

  for (const [section, items] of sections) {
    lines.push('', `## ${section}`, '');
    for (const route of items) {
      const url = `${base}${route.path}`;
      lines.push(`- [${route.title}](${url}): ${route.description}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

export interface RedirectRulesOptions {
  /** Route prefix for the collection; defaults to `/docs`. */
  basePath?: string;
  /** Target server format; defaults to `nginx`. */
  format?: 'nginx' | 'cloudflare';
}

/**
 * Generates HTTP `308` redirect rules from explicit redirects plus `/README` canonical aliases.
 */
export function buildRedirectRules(
  redirects: Record<string, string>,
  routes: readonly DocsRoute[],
  options: RedirectRulesOptions = {},
): string {
  const base = cleanRouteBase(options.basePath ?? '/docs');
  const format = options.format ?? 'nginx';
  const aliases = new Map<string, string>();

  for (const [from, to] of Object.entries(redirects)) {
    const cleanFrom = from.replace(/^\/+|\/+$/g, '');
    const cleanTo = to.replace(/^\/+|\/+$/g, '');
    if (!cleanFrom) continue;
    aliases.set(`${base}/${cleanFrom}`, cleanTo ? `${base}/${cleanTo}` : (base || '/'));
  }

  for (const route of routes) {
    if (!route.source || !/(?:^|\/)readme\.md$/i.test(route.source)) continue;
    const withoutExt = route.source.slice(0, -3);
    const aliasPath = `${base}/${withoutExt}`;
    if (aliasPath !== route.path) aliases.set(aliasPath, route.path);
  }

  const sorted = [...aliases.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (format === 'cloudflare') {
    return sorted.map(([from, to]) => `${from} ${to} 308`).join('\n') + (sorted.length ? '\n' : '');
  }
  return sorted.map(([from, to]) => `location = ${from} { return 308 ${to}$is_args$args; }`).join('\n') + (sorted.length ? '\n' : '');
}
