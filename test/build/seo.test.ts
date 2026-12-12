// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { build, type BuildConfig } from '../../src/build/index.ts';
import type { DocsRoute } from '../../src/seo/index.ts';
import type { DocsIndex } from '../../src/viewer/docsTypes.ts';
import { tree } from './tree.ts';

const run = (root: string, config: Partial<BuildConfig> = {}) =>
  build({ root: 'docs', output: 'public', log: () => undefined, ...config }, root);

describe('build SEO preset', () => {
  it('preserves published, updated, author and noindex frontmatter in docs-index.json', async () => {
    const t = tree({
      'docs/README.md': '---\ntitle: Docs\ndescription: Home.\npublished: 2026-01-10\nupdated: 2026-04-01\nauthor: Ada\n---\n# Docs\n',
      'docs/hidden.md': '---\ntitle: Hidden\ndescription: Private.\nnoindex: true\n---\n# Hidden\n',
    });
    await run(t.root);
    const index = t.json('public/docs-index.json') as DocsIndex;
    expect(index.flat['README.md']).toMatchObject({ published: '2026-01-10', updated: '2026-04-01', author: 'Ada' });
    expect(index.flat['hidden.md']?.noindex).toBe(true);
  });

  it('defaults safely to no sitemap when indexing is false, and emits full artifacts when indexing is true', async () => {
    const t = tree({
      'docs/README.md': '---\ntitle: Home\ndescription: Root docs.\nupdated: 2026-04-01\n---\n# Home\n',
      'docs/guide.md': '---\ntitle: Guide\ndescription: Step by step.\n---\n# Guide\n',
    });

    await run(t.root, { seo: { siteName: 'Acme', siteUrl: 'https://acme.example' } });
    expect(existsSync(join(t.root, 'public/sitemap.xml'))).toBe(false);
    expect(t.read('public/robots.txt')).not.toContain('Sitemap:');
    expect(existsSync(join(t.root, 'public/llms.txt'))).toBe(true);
    expect((t.json('public/docs-routes.json') as DocsRoute[]).map(r => r.path)).toEqual(['/docs', '/docs/guide']);

    await run(t.root, { seo: { siteName: 'Acme', siteUrl: 'https://acme.example', indexing: true } });
    expect(t.read('public/sitemap.xml')).toContain('<loc>https://acme.example/docs/guide</loc>');
    expect(t.read('public/robots.txt')).toContain('Sitemap: https://acme.example/sitemap.xml');
  });

  it('rejects indexing without an explicit HTTPS siteUrl', async () => {
    const t = tree({ 'docs/README.md': '# Docs\n' });
    await expect(run(t.root, { seo: { siteName: 'Acme', indexing: true } })).rejects.toThrow(/siteUrl/);
    await expect(run(t.root, { seo: { siteName: 'Acme', siteUrl: 'http://acme.example', indexing: true } })).rejects.toThrow(/HTTPS/);
  });

  it('fails the build in strict mode when SEO lint finds issues', async () => {
    const t = tree({ 'docs/README.md': '# Docs\n\n![](pic.png)\n' });
    await expect(run(t.root, { seo: { siteName: 'Acme', strict: true } })).rejects.toThrow(/SEO check failed/);
  });

  it('skips site-wide crawler files when emitFiles is false so a multi-section host owns them', async () => {
    const t = tree({ 'docs/README.md': '---\ntitle: Home\ndescription: Root.\n---\n# Home\n' });
    await run(t.root, { seo: { siteName: 'Acme', siteUrl: 'https://acme.example', indexing: true, emitFiles: false } });
    expect(existsSync(join(t.root, 'public/docs-routes.json'))).toBe(true);
    expect(existsSync(join(t.root, 'public/robots.txt'))).toBe(false);
    expect(existsSync(join(t.root, 'public/sitemap.xml'))).toBe(false);
    expect(existsSync(join(t.root, 'public/llms.txt'))).toBe(false);
  });
});
