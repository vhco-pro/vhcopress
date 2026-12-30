// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocsEnvironment } from '../../src/renderer/DocsEnvironment.tsx';
import { useDocsEnvironment } from '../../src/renderer/DocsEnvironment.tsx';
import type { DocsCollection } from '../../src/viewer/docsCollection.ts';
import { DocsViewer } from '../../src/viewer/DocsViewer.tsx';
import { publicDocs } from '../fixtures.ts';
import { Host } from '../host.tsx';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));
const replies: Record<string, string> = {};
const fetchMock = vi.fn<typeof fetch>(input => {
  const body = replies[input as string];
  return Promise.resolve(new Response(body ?? 'Missing', { status: body === undefined ? 404 : 200 }));
});
const index = { generated: '', tree: [{ type: 'file', name: 'start.md', path: 'start.md', title: 'Start' }], flat: { 'start.md': { type: 'file', name: 'start.md', path: 'start.md' } } };
beforeEach(() => {
  for (const key of Object.keys(replies)) Reflect.deleteProperty(replies, key);
  Object.assign(replies, { '/docs-index.json': JSON.stringify(index), '/docs-redirects.json': '{}', '/docs/start.md': '# Start' });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('scrollTo', vi.fn());
  localStorage.clear();
});

const Where = () => <output>{useDocsEnvironment().location.pathname}</output>;
function open(at: string, collection: Partial<DocsCollection> = {}, environment: Partial<DocsEnvironment> = {}, renderPath?: (path: string) => ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><Host at={at} {...environment}><Where /><DocsViewer collection={{ ...publicDocs, ...collection }} renderPath={renderPath} /></Host></QueryClientProvider>);
}

describe('the documentation page', () => {
  it('uses the integrated documentation header by default', async () => {
    open('/docs/start');
    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();

    const header = screen.getByRole('banner', { name: 'Documentation' });
    expect(within(header).getByRole('link', { name: publicDocs.title })).toHaveAttribute('href', publicDocs.docsBase);
    expect(within(header).getAllByRole('button').map(button => button.getAttribute('aria-label')))
      .toEqual(['Navigation', 'On this page']);
  });

  it('shows the host header and footer around the layout', async () => {
    open('/docs/start', {}, { header: <p>Host header</p>, footer: <p>Host footer</p> });
    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();
    expect(screen.getByText('Host header')).toBeInTheDocument();
    expect(screen.getByText('Host footer')).toBeInTheDocument();
    expect(screen.queryByRole('banner', { name: 'Documentation' })).not.toBeInTheDocument();
  });

  it('keeps a host header in the page flow and adds no second header offset', async () => {
    const { container } = open('/docs/start', {}, { header: <p>Host header</p> });
    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();
    const slot = screen.getByText('Host header').parentElement!;
    expect(slot).toHaveClass('docs-layout-header', 'sticky', 'top-0');
    const columns = container.querySelector('main.docs-main')!.parentElement!;
    expect(columns.className).not.toContain('--docs-header-height');
  });

  it('reserves host pane controls before the host mount points exist', async () => {
    const { container } = open('/docs/start', {}, { headerPaneSlots: { navigation: null, contents: null } });

    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();
    expect(container.querySelector('[data-docs-host-panes]')).toBeInTheDocument();
    expect(screen.queryByRole('banner', { name: 'Documentation' })).not.toBeInTheDocument();
  });

  it('clears an external fixed header when the integrated header is disabled', async () => {
    const { container } = open('/docs/start', {}, { scrollHeader: false });
    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();
    expect(container.querySelector('.docs-layout-header')).toBeNull();
    const columns = container.querySelector('main.docs-main')!.parentElement!;
    expect(columns).toHaveClass('pt-[calc(var(--docs-header-height,0rem)+2rem)]');
  });

  it('goes to the page that replaced the requested one', async () => {
    replies['/docs-redirects.json'] = JSON.stringify({ old: 'start' });
    open('/docs/old');
    expect(await screen.findByRole('heading', { name: 'Start' })).toBeInTheDocument();
    expect(screen.getByRole('status', { hidden: true })).toHaveTextContent('/docs/start');
  });

  it('does not take an inherited property name for a redirect', async () => {
    open('/docs/constructor');
    expect(await screen.findByText('Document not found')).toBeInTheDocument();
  });

  it('lets the host render a path itself without fetching it', async () => {
    open('/docs/saved.html', {}, {}, path => (path.endsWith('.html') ? <p>Saved {path}</p> : undefined));
    expect(await screen.findByText('Saved saved.html')).toBeInTheDocument();
    await waitFor(() => { expect(fetchMock).toHaveBeenCalledWith('/docs-redirects.json'); });
    expect(fetchMock.mock.calls.some(([url]) => (url as string).endsWith('.md'))).toBe(false);
  });

  it('renders raw HTML only for a collection the host trusts', async () => {
    replies['/docs/start.md'] = '# Start\n\n<div class="hero" style="color:red">Hero</div>';
    const view = open('/docs/start');
    expect(await screen.findByText('Hero')).not.toHaveAttribute('style');
    view.unmount();
    open('/docs/start', { trustedHtml: true });
    expect(await screen.findByText('Hero')).toHaveAttribute('style');
  });

  it('shows an explorer file and a snippet as text when highlighting has no grammar for them', async () => {
    replies['/docs/start.md'] = '# Start\n\n::: code-explorer ./sample\n:::\n\n::: code-snippet https://github.com/acme/app/blob/main/a.zzz\n:::';
    replies['/docs/sample.explorer.json'] = JSON.stringify({ root: 'sample', files: [{ path: 'a.zzz', lang: 'no-such-language' }] });
    replies['/docs/sample/a.zzz'] = '<b>explorer & text</b>';
    fetchMock.mockImplementation(input => {
      const url = input as string;
      const body = url.includes('/_snippets/') ? JSON.stringify({ org: 'acme', repo: 'app', ref: 'main', path: 'a.zzz', startLine: null, endLine: null, lang: 'no-such-language', content: '<i>snippet & text</i>', url: 'https://github.com/acme/app' }) : replies[url];
      return Promise.resolve(new Response(body ?? 'Missing', { status: body === undefined ? 404 : 200 }));
    });
    open('/docs/start', { trustedHtml: true });
    expect(await screen.findByText('<b>explorer & text</b>')).toBeInTheDocument();
    expect(await screen.findByText('<i>snippet & text</i>')).toBeInTheDocument();
  });
});
