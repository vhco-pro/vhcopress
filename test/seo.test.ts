// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { describe, expect, it } from 'vitest';
import {
  buildDocsRoutes,
  buildLlmsTxt,
  buildRedirectRules,
  buildRobotsTxt,
  buildSitemapXml,
  cleanRouteBase,
  cleanSiteUrl,
  lintDocsSeo,
  pageStructuredData,
  renderNotFoundHead,
  renderPageHead,
  type SeoSiteConfig,
} from '../src/seo/index.ts';
import type { DocsIndex } from '../src/viewer/docsTypes.ts';

const sampleIndex: DocsIndex = {
  generated: '2026-04-01T00:00:00.000Z',
  tree: [
    {
      type: 'directory',
      name: 'guides',
      path: 'guides',
      children: [
        { type: 'file', name: 'README.md', path: 'guides/README.md', title: 'Guides', description: 'How-to guides.', layout: 'overview' },
        { type: 'file', name: 'start.md', path: 'guides/start.md', title: 'Quick start', description: 'Install and run.', published: '2026-03-01', updated: '2026-04-01', author: 'Ada' },
        { type: 'file', name: 'draft.md', path: 'guides/draft.md', title: 'Internal draft', description: 'Not indexed.', noindex: true },
      ],
    },
    {
      type: 'directory',
      name: 'reference',
      path: 'reference',
      children: [
        { type: 'file', name: 'cli.md', path: 'reference/cli.md', title: 'CLI', description: 'Command reference.' },
      ],
    },
  ],
  flat: {
    'README.md': { type: 'file', name: 'README.md', path: 'README.md', title: 'Acme Docs', description: 'Welcome to Acme.' },
    'guides/README.md': { type: 'file', name: 'README.md', path: 'guides/README.md', title: 'Guides', description: 'How-to guides.', layout: 'overview' },
    'guides/start.md': { type: 'file', name: 'start.md', path: 'guides/start.md', title: 'Quick start', description: 'Install and run.', published: '2026-03-01', updated: '2026-04-01', author: 'Ada' },
    'guides/draft.md': { type: 'file', name: 'draft.md', path: 'guides/draft.md', title: 'Internal draft', description: 'Not indexed.', noindex: true },
    'reference/cli.md': { type: 'file', name: 'cli.md', path: 'reference/cli.md', title: 'CLI', description: 'Command reference.' },
  },
};

const baseSeo: SeoSiteConfig = {
  siteName: 'Acme',
  siteUrl: 'https://acme.example',
  indexing: true,
  defaultDescription: 'Documentation for Acme.',
  defaultImage: { url: '/logo.png', width: 1024, height: 1024, alt: 'Acme logo', type: 'image/png' },
  organization: { name: 'Acme Corp', url: 'https://acme.example' },
};

describe('URL validation', () => {
  it('accepts clean HTTPS origins with optional base paths', () => {
    expect(cleanSiteUrl('https://acme.example/')).toEqual({ siteUrl: 'https://acme.example', origin: 'https://acme.example', basePath: '' });
    expect(cleanSiteUrl('https://acme.example/product/')).toEqual({ siteUrl: 'https://acme.example/product', origin: 'https://acme.example', basePath: '/product' });
  });

  it.each(['http://acme.example', 'https://user:pass@acme.example', 'https://acme.example?a=1', 'https://acme.example#h', 'https://acme.example/../x'])(
    'rejects unsafe siteUrl %s',
    url => { expect(() => cleanSiteUrl(url)).toThrow(); },
  );

  it('normalizes clean route base paths', () => {
    expect(cleanRouteBase('/')).toBe('');
    expect(cleanRouteBase('/docs/')).toBe('/docs');
    expect(() => cleanRouteBase('docs')).toThrow();
  });
});

describe('buildDocsRoutes', () => {
  it('builds canonical routes including index-only directories and breadcrumbs', () => {
    const routes = buildDocsRoutes(sampleIndex, { basePath: '/docs', siteName: 'Acme' });
    expect(routes.map(r => r.path)).toEqual([
      '/docs',
      '/docs/guides',
      '/docs/guides/draft',
      '/docs/guides/start',
      '/docs/reference',
      '/docs/reference/cli',
    ]);
    const start = routes.find(r => r.path === '/docs/guides/start');
    expect(start?.breadcrumbs).toEqual([
      { name: 'Acme Documentation', path: '/docs' },
      { name: 'Guides', path: '/docs/guides' },
      { name: 'Quick start', path: '/docs/guides/start' },
    ]);
    expect(start?.published).toBe('2026-03-01');
    expect(start?.updated).toBe('2026-04-01');
    expect(start?.author).toBe('Ada');
  });
});

describe('head metadata and structured data', () => {
  it('emits canonical, OG, Twitter, and JSON-LD for an indexable page', () => {
    const routes = buildDocsRoutes(sampleIndex, { basePath: '/docs', siteName: 'Acme' });
    const start = routes.find(r => r.path === '/docs/guides/start')!;
    const head = renderPageHead(start, baseSeo);
    expect(head).toContain('<title>Quick start | Acme</title>');
    expect(head).toContain('<link rel="canonical" href="https://acme.example/docs/guides/start" data-vhcopress-meta>');
    expect(head).toContain('<meta property="og:image" content="https://acme.example/logo.png" data-vhcopress-meta>');
    expect(head).not.toContain('noindex');

    const entities = pageStructuredData(start, baseSeo);
    expect(entities.map(e => e['@type'])).toEqual(['TechArticle', 'BreadcrumbList']);
    expect(entities[0]).toMatchObject({ headline: 'Quick start', datePublished: '2026-03-01', dateModified: '2026-04-01', author: { '@type': 'Person', name: 'Ada' } });
  });

  it('defaults to noindex, nofollow when indexing is false or page is noindex', () => {
    const routes = buildDocsRoutes(sampleIndex, { basePath: '/docs', siteName: 'Acme' });
    const start = routes.find(r => r.path === '/docs/guides/start')!;
    const draft = routes.find(r => r.path === '/docs/guides/draft')!;
    expect(renderPageHead(start, { siteName: 'Acme' })).toContain('<meta name="robots" content="noindex, nofollow" data-vhcopress-meta>');
    expect(renderPageHead(draft, baseSeo)).toContain('<meta name="robots" content="noindex, nofollow" data-vhcopress-meta>');
    expect(renderNotFoundHead({ siteName: 'Acme' })).toContain('noindex, nofollow');
  });

  it('escapes HTML and script-closing sequences in JSON-LD', () => {
    const routes = buildDocsRoutes({
      generated: '',
      tree: [],
      flat: { 'README.md': { type: 'file', name: 'README.md', path: 'README.md', title: 'A </script> & B', description: 'Desc <tag>' } },
    });
    const head = renderPageHead(routes[0]!, { siteName: 'Acme' });
    expect(head).toContain('A &lt;/script&gt; &amp; B | Acme');
    expect(head).not.toContain('</script>"');
    expect(head).toContain('\\u003c/script>');
  });
});

describe('crawler and AI-discovery artifacts', () => {
  const routes = buildDocsRoutes(sampleIndex, { basePath: '/docs', siteName: 'Acme' });

  it('suppresses sitemap.xml unless indexing is explicitly true and skips noindex routes', () => {
    expect(buildSitemapXml(routes, { siteName: 'Acme', siteUrl: 'https://acme.example' })).toBeNull();
    const xml = buildSitemapXml(routes, baseSeo)!;
    expect(xml).toContain('<loc>https://acme.example/docs/guides/start</loc><lastmod>2026-04-01</lastmod>');
    expect(xml).not.toContain('/docs/guides/draft');
  });

  it('emits robots.txt with Sitemap only when indexing is enabled and supports crawler rules', () => {
    expect(buildRobotsTxt({ siteName: 'Acme', siteUrl: 'https://acme.example' })).not.toContain('Sitemap:');
    const robots = buildRobotsTxt({
      ...baseSeo,
      robots: { rules: [{ userAgent: 'GPTBot', disallow: ['/'] }], disallow: ['/internal'] },
    });
    expect(robots).toContain('User-agent: GPTBot\nDisallow: /');
    expect(robots).toContain('User-agent: *\nAllow: /\nDisallow: /internal');
    expect(robots).toContain('Sitemap: https://acme.example/sitemap.xml');
  });

  it('emits llms.txt excluding noindex routes', () => {
    const llms = buildLlmsTxt(routes, baseSeo);
    expect(llms).toContain('# Acme');
    expect(llms).toContain('> Documentation for Acme.');
    expect(llms).toContain('- [Quick start](https://acme.example/docs/guides/start): Install and run.');
    expect(llms).not.toContain('/docs/guides/draft');
  });

  it('emits nginx and cloudflare 308 redirect rules including README aliases', () => {
    const nginx = buildRedirectRules({ 'old-page': 'guides/start' }, routes, { basePath: '/docs', format: 'nginx' });
    expect(nginx).toContain('location = /docs/old-page { return 308 /docs/guides/start$is_args$args; }');
    expect(nginx).toContain('location = /docs/guides/README { return 308 /docs/guides$is_args$args; }');

    const cf = buildRedirectRules({ 'old-page': 'guides/start' }, routes, { basePath: '/docs', format: 'cloudflare' });
    expect(cf).toContain('/docs/old-page /docs/guides/start 308');
  });
});

describe('lintDocsSeo', () => {
  it('flags duplicate titles, missing description, H1 count, missing alt, and broken internal links', () => {
    const pages = [
      { relativePath: 'README.md', title: 'Same', description: 'Unique', body: '# Heading\n\n## Install\n\n<a id="custom-anchor"></a>\n\n![](img.png)\n\n[ok](#custom-anchor)\n[ok2](./other.md#section)\n[bad](./missing.md)\n[bad-anchor](./other.md#nope)\n' },
      { relativePath: 'other.md', title: 'Same', description: '', body: '# One\n\n# Two\n\n## Section\n\n```md\n# Not an H1\n![](ignored.png)\n[ignored](./nope.md)\n```\n' },
    ];
    const index: DocsIndex = {
      generated: '',
      tree: [],
      flat: {
        'README.md': { type: 'file', name: 'README.md', path: 'README.md', title: 'Same', description: 'Unique' },
        'other.md': { type: 'file', name: 'other.md', path: 'other.md', title: 'Same', description: '' },
      },
    };
    const routes = buildDocsRoutes(index);
    const issues = lintDocsSeo(pages, routes);
    const codes = issues.map(i => `${i.code}:${i.path}`);
    expect(codes).toContain('duplicate-title:/docs');
    expect(codes).toContain('duplicate-title:/docs/other');
    expect(codes).toContain('missing-description:other.md');
    expect(codes).toContain('multiple-h1:other.md');
    expect(codes).toContain('missing-image-alt:README.md');
    expect(codes).toContain('broken-internal-link:README.md');
    expect(issues.filter(i => i.code === 'broken-internal-link')).toHaveLength(2);
  });
});
