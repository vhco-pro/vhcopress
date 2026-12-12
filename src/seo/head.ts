// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { cleanSiteUrl } from './routes.ts';
import type { DocsRoute, SeoImage, SeoSiteConfig } from './types.ts';

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => HTML_ENTITIES[char] ?? char);
}

function resolveUrl(url: string, siteUrl?: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (!siteUrl) return url;
  const clean = cleanSiteUrl(siteUrl).siteUrl;
  return url.startsWith('/') ? `${clean}${url}` : `${clean}/${url}`;
}

function resolveImageMeta(image: SeoImage, siteUrl?: string): Record<string, string> {
  const imageUrl = resolveUrl(image.url, siteUrl);
  const meta: Record<string, string> = {
    'og:image': imageUrl,
    'twitter:image': imageUrl,
  };
  if (image.type) meta['og:image:type'] = image.type;
  if (image.width !== undefined) meta['og:image:width'] = String(image.width);
  if (image.height !== undefined) meta['og:image:height'] = String(image.height);
  if (image.alt) {
    meta['og:image:alt'] = image.alt;
    meta['twitter:image:alt'] = image.alt;
  }
  return meta;
}

/** Builds Schema.org JSON-LD blocks (TechArticle / CollectionPage and BreadcrumbList) for a route. */
export function pageStructuredData(route: DocsRoute, config: SeoSiteConfig): Record<string, unknown>[] {
  const clean = config.siteUrl ? cleanSiteUrl(config.siteUrl).siteUrl : undefined;
  const canonicalUrl = clean ? `${clean}${route.path}` : undefined;
  const entities: Record<string, unknown>[] = [];

  const main: Record<string, unknown> = route.kind === 'docs-index'
    ? {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: route.title,
      description: route.description,
    }
    : {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: route.title,
      description: route.description,
    };

  if (canonicalUrl) main.url = canonicalUrl;
  if (route.published) main.datePublished = route.published;
  if (route.updated) main.dateModified = route.updated;
  if (route.author) main.author = { '@type': 'Person', name: route.author };
  if (config.organization) {
    const publisher: Record<string, unknown> = { '@type': 'Organization', name: config.organization.name };
    if (config.organization.url) publisher.url = config.organization.url;
    if (config.organization.logo) publisher.logo = resolveUrl(config.organization.logo, config.siteUrl);
    main.publisher = publisher;
  }
  entities.push(main);

  if (canonicalUrl && clean && route.breadcrumbs.length > 1) {
    entities.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: route.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: `${clean}${crumb.path}`,
      })),
    });
  }

  return entities;
}

/** Formats the full `<title>` for a route. */
export function formatPageTitle(title: string, siteName: string): string {
  const cleanTitle = title.trim();
  const cleanSite = siteName.trim();
  if (!cleanSite || cleanTitle.toLowerCase().includes(cleanSite.toLowerCase())) return cleanTitle;
  return `${cleanTitle} | ${cleanSite}`;
}

/** Renders complete `<head>` metadata tags (title, description, canonical, robots, OG, Twitter, JSON-LD). */
export function renderPageHead(route: DocsRoute, config: SeoSiteConfig): string {
  const fullTitle = formatPageTitle(route.title, config.siteName);
  const title = escapeHtml(fullTitle);
  const description = escapeHtml(route.description);
  const clean = config.siteUrl ? cleanSiteUrl(config.siteUrl).siteUrl : undefined;
  const canonicalUrl = clean ? `${clean}${route.path}` : undefined;
  const noindex = !config.indexing || route.noindex === true;

  const lines: string[] = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" data-vhcopress-meta>`,
  ];

  if (noindex) {
    lines.push('<meta name="robots" content="noindex, nofollow" data-vhcopress-meta>');
  }

  if (canonicalUrl) {
    lines.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" data-vhcopress-meta>`);
  }

  if (config.verification?.google) {
    lines.push(`<meta name="google-site-verification" content="${escapeHtml(config.verification.google)}" data-vhcopress-meta>`);
  }
  if (config.verification?.bing) {
    lines.push(`<meta name="msvalidate.01" content="${escapeHtml(config.verification.bing)}" data-vhcopress-meta>`);
  }
  if (config.verification?.yandex) {
    lines.push(`<meta name="yandex-verification" content="${escapeHtml(config.verification.yandex)}" data-vhcopress-meta>`);
  }

  lines.push(
    `<meta property="og:title" content="${title}" data-vhcopress-meta>`,
    `<meta property="og:description" content="${description}" data-vhcopress-meta>`,
    `<meta property="og:type" content="${route.kind === 'docs' ? 'article' : 'website'}" data-vhcopress-meta>`,
    `<meta property="og:site_name" content="${escapeHtml(config.siteName)}" data-vhcopress-meta>`,
  );
  if (canonicalUrl) {
    lines.push(`<meta property="og:url" content="${escapeHtml(canonicalUrl)}" data-vhcopress-meta>`);
  }

  lines.push(`<meta name="twitter:card" content="${escapeHtml(config.twitterCard ?? 'summary')}" data-vhcopress-meta>`);

  if (config.defaultImage) {
    for (const [key, value] of Object.entries(resolveImageMeta(config.defaultImage, config.siteUrl))) {
      const attr = key.startsWith('og:') ? 'property' : 'name';
      lines.push(`<meta ${attr}="${key}" content="${escapeHtml(value)}" data-vhcopress-meta>`);
    }
  }

  for (const entity of pageStructuredData(route, config)) {
    const json = JSON.stringify(entity).replace(/</g, '\\u003c');
    lines.push(`<script type="application/ld+json" data-vhcopress-meta>${json}</script>`);
  }

  return lines.join('\n');
}

/** Renders `<head>` tags for a true 404 page, always marked `noindex, nofollow`. */
export function renderNotFoundHead(config: Pick<SeoSiteConfig, 'siteName'>): string {
  const title = escapeHtml(formatPageTitle('Page not found', config.siteName));
  return `<title>${title}</title>\n<meta name="robots" content="noindex, nofollow" data-vhcopress-meta>`;
}
