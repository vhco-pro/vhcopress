// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import MiniSearch from 'minisearch';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { build, type BuildConfig } from '../../src/build/index.ts';
import type { DocsIndex } from '../../src/viewer/docsTypes.ts';
import { tree } from './tree.ts';

afterEach(() => { vi.unstubAllGlobals(); });
const run = (root: string, config: Partial<BuildConfig> = {}) => build({ root: 'docs', output: 'public', log: () => undefined, ...config }, root);
const search = (text: string, query: string) => MiniSearch.loadJSON<{ path: string }>(text, { fields: ['title', 'description', 'headings', 'body'], storeFields: ['title', 'path', 'sectionHeadings'] }).search(query);

describe('what a build publishes', () => {
  it('applies the include filter to folders and files everywhere', async () => {
    const t = tree({ 'docs/README.md': '# Docs', 'docs/guide.md': '# Guide\n\nkeepword', 'docs/guide-plan.md': '# Plan\n\nplanword', 'docs/private/a.md': '# Private\n\nprivateword', 'docs/private/a.png': 'x' });
    const seen: string[] = [];
    await run(t.root, { filter: (path, kind) => { seen.push(`${kind}:${path}`); return kind === 'directory' ? path !== 'private' : !path.endsWith('-plan.md'); } });
    expect(Object.keys((t.json('public/docs-index.json') as DocsIndex).flat).sort()).toEqual(['README.md', 'guide.md']);
    expect(readdirSync(join(t.root, 'public/docs')).sort()).toEqual(['README.md', 'guide.md']);
    const index = t.read('public/docs-search-index.json');
    expect(search(index, 'keepword')).toHaveLength(1);
    expect(index).not.toMatch(/planword|privateword/);
    expect(seen).not.toContain('file:private/a.md');
  });

  it('copies a published asset and leaves other data files alone', async () => {
    const t = tree({ 'docs/api/README.md': '# Ref\n', 'docs/api/openapi.json': '{"openapi":"3.0.3"}', 'docs/redirects.json': '{}', 'docs/page.html': '<title>No</title>' });
    await run(t.root, { publishedAssets: ['api/openapi.json'] });
    expect(t.json('public/docs/api/openapi.json')).toEqual({ openapi: '3.0.3' });
    expect(existsSync(join(t.root, 'public/docs/redirects.json'))).toBe(false);
    expect(existsSync(join(t.root, 'public/docs/page.html'))).toBe(false);
    expect(Object.keys((t.json('public/docs-index.json') as DocsIndex).flat)).toEqual(['api/README.md']);
  });

  it('fails on a published asset that does not exist', async () => {
    const t = tree({ 'docs/README.md': '# Docs' });
    await expect(run(t.root, { publishedAssets: ['gone.json'] })).rejects.toThrow(/gone\.json/);
  });

  it('transforms pages before copying, navigation and search', async () => {
    const t = tree({ 'docs/a.md': '---\ntitle: Old\nsecret: x\n---\n# A\n\nREMOVEME kept' });
    await run(t.root, { transform: (content, { path }) => content.replace('secret: x\n', '').replace('title: Old', `title: New ${path}`).replace('REMOVEME ', '') });
    expect(t.read('public/docs/a.md')).toBe('---\ntitle: New a.md\n---\n# A\n\nkept');
    expect((t.json('public/docs-index.json') as DocsIndex).flat['a.md']?.title).toBe('New a.md');
    expect(t.read('public/docs-search-index.json')).not.toContain('REMOVEME');
  });

  it('removes what an earlier build published and keeps the rest of the output', async () => {
    const t = tree({ 'docs/a.md': '# A', 'public/docs/stale.md': 'x', 'public/favicon.ico': 'x' });
    await run(t.root);
    expect(existsSync(join(t.root, 'public/docs/stale.md'))).toBe(false);
    expect(existsSync(join(t.root, 'public/favicon.ico'))).toBe(true);
  });

  it.each([['docs', '.', 'docs'], ['docs/content', '.', 'docs'], ['docs', 'docs', 'sub']])('refuses to publish %s into %s/%s', async (root, output, name) => {
    const t = tree({ 'docs/content/a.md': '# A' });
    await expect(run(t.root, { root, output, name })).rejects.toThrow(/overlap/);
    expect(existsSync(join(t.root, 'docs/content/a.md'))).toBe(true);
  });

  it('never follows a symbolic link out of the content root', async () => {
    const t = tree({ 'docs/a.md': '# A', 'private/secret.md': 'secretword' });
    symlinkSync(join(t.root, 'private'), join(t.root, 'docs/linked'));
    symlinkSync(join(t.root, 'private/secret.md'), join(t.root, 'docs/b.md'));
    await run(t.root);
    expect(readdirSync(join(t.root, 'public/docs'))).toEqual(['a.md']);
    expect(t.read('public/docs-search-index.json')).not.toContain('secretword');
  });

  it('lists saved HTML pages by title without copying them when asked', async () => {
    const t = tree({ 'notes/design/review.html': '<title>Saved\n options</title><script>scriptword</script>', 'notes/untitled.html': '<h1>x</h1>' });
    await run(t.root, { root: 'notes', name: 'notes', htmlPages: true });
    const { flat } = t.json('public/notes-index.json') as DocsIndex;
    expect([flat['design/review.html']?.title, flat['untitled.html']?.title]).toEqual(['Saved options', 'untitled']);
    expect(search(t.read('public/notes-search-index.json'), 'options')).toHaveLength(1);
    expect(t.read('public/notes-search-index.json')).not.toContain('scriptword');
    expect(existsSync(join(t.root, 'public/notes/design/review.html'))).toBe(false);
  });
});

describe('redirects', () => {
  it('writes the map, or an empty one without a source', async () => {
    const t = tree({ 'docs/a.md': '# A', 'docs/redirects.json': '{"_comment":"x","redirects":{"old":"a"}}' });
    await run(t.root, { redirects: 'docs/redirects.json' });
    expect(t.json('public/docs-redirects.json')).toEqual({ old: 'a' });
    await run(t.root);
    expect(t.json('public/docs-redirects.json')).toEqual({});
  });
  it.each(['not json', '{"redirects":{"old":1}}', '{"redirects":[]}'])('fails on %s', async body => {
    const t = tree({ 'docs/a.md': '# A', 'r.json': body });
    await expect(run(t.root, { redirects: 'r.json' })).rejects.toThrow(/r\.json/);
  });
});

describe('search', () => {
  it('links sections by the id the renderer gives them and skips code comments', async () => {
    const t = tree({ 'docs/a.md': '# A\n\n## Plan & apply `run_id`\n\nText one\n\n---\n\nmiddleword\n\n---\n\n```sh\n## not a heading\n```\n' });
    await run(t.root);
    const [hit] = search(t.read('public/docs-search-index.json'), 'middleword');
    expect(JSON.parse(hit?.sectionHeadings as string)).toEqual([{ text: 'Plan & apply run_id', anchor: 'plan--apply-run_id', level: 2 }]);
  });
});

describe('code explorers and snippets', () => {
  it('keeps every file of a local example, the environment examples included, but no environment file itself', async () => {
    const files = { 'docker-compose.yml': 'services: {}\n', 'proxy.conf': 'location / {}\n', '.env.example': 'A=b\n', '.hidden': 'x', '.env': 'SECRET=1', 'oidc.env': 'SECRET=1', '.env.local': 'SECRET=1' };
    const t = tree({ 'docs/README.md': '# Install\n\n::: code-explorer ./example\n:::\n', ...Object.fromEntries(Object.entries(files).map(([name, body]) => [`docs/example/${name}`, body])) });
    await run(t.root);
    const manifest = t.json('public/docs/example.explorer.json') as { files: { path: string; lang: string }[] };
    expect(manifest.files.map(file => file.path).sort()).toEqual(['.env.example', 'docker-compose.yml', 'proxy.conf']);
    expect(manifest.files.find(file => file.path === 'proxy.conf')?.lang).toBe('nginx');
    expect(t.read('public/docs/example/proxy.conf')).toBe(files['proxy.conf']);
  });
  it.each(['./missing', '../private'])('fails on a local explorer at %s', async path => {
    const t = tree({ 'docs/README.md': `::: code-explorer ${path}\n:::\n`, 'private/a.tf': 'x' });
    await expect(run(t.root)).rejects.toThrow(/code-explorer/);
    expect(existsSync(join(t.root, 'public/private'))).toBe(false);
  });
  it('writes a snippet and a GitHub explorer, and sends the token only to GitHub', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'token-value');
    const calls: [string, string | null][] = [];
    vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
      calls.push([input, new Headers(init?.headers).get('authorization')]);
      if (input.includes('/contents/')) return Promise.resolve(Response.json([{ type: 'file', name: 'main.tf', download_url: 'https://elsewhere.example/main.tf' }, { type: 'file', name: '../escape.tf', download_url: 'https://raw.githubusercontent.com/x' }]));
      return Promise.resolve(new Response('one\ntwo\nthree'));
    });
    const t = tree({ 'docs/README.md': '::: code-snippet https://github.com/acme/app/blob/main/a.ts#L2-L3\n:::\n\n::: code-explorer github:acme/app/dir@v1\n:::\n' });
    await run(t.root);
    vi.unstubAllEnvs();
    const [snippet] = readdirSync(join(t.root, 'public/docs/_snippets'));
    expect(t.json(`public/docs/_snippets/${snippet}`)).toMatchObject({ content: 'two\nthree', startLine: 2, endLine: 3, lang: 'typescript' });
    expect((t.json('public/docs/_github/acme/app/v1/dir.explorer.json') as { files: { path: string }[] }).files.map(file => file.path)).toEqual(['main.tf']);
    expect(calls.find(([url]) => url.startsWith('https://raw.githubusercontent.com/acme'))?.[1]).toBe('Bearer token-value');
    expect(calls.find(([url]) => url.startsWith('https://elsewhere'))?.[1]).toBeNull();
    expect(existsSync(join(t.root, 'public/docs/_github/acme/app/v1/escape.tf'))).toBe(false);
  });
  it('fails on a GitHub explorer that would leave the output and warns about a failed fetch', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('no', { status: 500 })));
    const t = tree({ 'docs/README.md': '::: code-explorer github:acme/app/../../../../x@v1\n:::\n' });
    await expect(run(t.root)).rejects.toThrow(/code-explorer/);
    t.write('docs/README.md', '::: code-snippet https://github.com/acme/app/blob/main/a.ts\n:::\n');
    const log = vi.fn<(message: string) => void>();
    await run(t.root, { log });
    expect(log.mock.calls.join()).toMatch(/README\.md: code-snippet .*500/);
  });
});

describe('the vhcopress command', () => {
  const bin = resolve('bin/vhcopress.js');
  beforeAll(() => { execFileSync('npm', ['run', '-s', 'build']); }, 120_000);
  const cli = (cwd: string, ...args: string[]) => execFileSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' });

  it('builds from a config file whose paths are relative to it', () => {
    const t = tree({ 'site/vhcopress.config.mjs': "export default { root: '../docs', output: 'public', filter: './filter.cjs', redirects: '../docs/redirects.json' };", 'site/filter.cjs': "module.exports.include = path => !path.endsWith('-plan.md');", 'docs/a.md': '# A', 'docs/a-plan.md': '# Plan', 'docs/redirects.json': '{"redirects":{"old":"a"}}' });
    cli(t.root, 'build', '--config', 'site/vhcopress.config.mjs');
    expect(readdirSync(join(t.root, 'site/public/docs'))).toEqual(['a.md']);
    expect(t.json('site/public/docs-redirects.json')).toEqual({ old: 'a' });
  });
  it('builds every collection of a list and uses the config in the working directory', () => {
    const t = tree({ 'vhcopress.config.mjs': "export default [{ root: 'docs', output: 'public' }, { root: 'notes', output: 'public', name: 'notes' }];", 'docs/a.md': '# A', 'notes/b.md': '# B' });
    cli(t.root, 'build');
    expect(readdirSync(join(t.root, 'public')).sort()).toEqual(['docs', 'docs-index.json', 'docs-redirects.json', 'docs-search-index.json', 'notes', 'notes-index.json', 'notes-redirects.json', 'notes-search-index.json']);
  });
  it.each([[['build', '--config', 'missing.mjs']], [['serve']], [['build', '--nope']], [[]]])('exits with an error for %j', args => {
    const t = tree();
    let status: unknown = 0;
    try { cli(t.root, ...args); } catch (error) { ({ status } = error as { status: number }); }
    expect(status).toBe(1);
  });
  it('rejects a config with an unknown or missing setting', () => {
    const t = tree({ 'vhcopress.config.mjs': "export default { root: 'docs', output: 'public', fliter: 1 };", 'docs/a.md': '# A' });
    expect(() => cli(t.root, 'build')).toThrow(/fliter/);
    t.write('vhcopress.config.mjs', "export default { root: 'docs' };");
    expect(() => cli(t.root, 'build')).toThrow(/output/);
  });
});
