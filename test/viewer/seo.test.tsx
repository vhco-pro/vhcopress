// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DocsViewer } from '../../src/viewer/DocsViewer.tsx';
import { publicDocs } from '../fixtures.ts';
import { Host } from '../host.tsx';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));

const index = {
  generated: '',
  tree: [
    {
      type: 'directory',
      name: 'guides',
      path: 'guides',
      children: [{ type: 'file', name: 'start.md', path: 'guides/start.md', title: 'Quick start', description: 'Install Acme.' }],
    },
  ],
  flat: {
    'README.md': { type: 'file', name: 'README.md', path: 'README.md', title: 'Docs', description: 'Root.' },
    'guides/start.md': { type: 'file', name: 'start.md', path: 'guides/start.md', title: 'Quick start', description: 'Install Acme.' },
  },
};

beforeEach(() => {
  document.title = '';
  document.head.querySelectorAll('[data-vhcopress-meta]').forEach(el => { el.remove(); });
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(input => {
    const url = input as string;
    const body = url === '/docs-index.json'
      ? JSON.stringify(index)
      : url === '/docs-redirects.json'
        ? '{}'
        : url === '/docs/guides/start.md'
          ? '# Quick start\n\nHello.'
          : undefined;
    return Promise.resolve(new Response(body ?? 'Missing', { status: body === undefined ? 404 : 200 }));
  }));
});

describe('viewer SEO semantics and head sync', () => {
  it('renders semantic breadcrumb nav and article landmark, and syncs document head when seo is configured', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <Host at="/docs/guides/start">
          <DocsViewer
            collection={{
              ...publicDocs,
              seo: { siteName: 'Acme', siteUrl: 'https://acme.example', indexing: true },
            }}
          />
        </Host>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Quick start' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('article')).toBeInTheDocument();

    await waitFor(() => {
      expect(document.title).toBe('Quick start | Acme');
    });
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('Install Acme.');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://acme.example/docs/guides/start');
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('updates existing host-rendered meta and canonical tags instead of duplicating them', async () => {
    const existingMeta = document.createElement('meta');
    existingMeta.setAttribute('name', 'description');
    existingMeta.setAttribute('content', 'Host SSR description');
    const existingCanonical = document.createElement('link');
    existingCanonical.setAttribute('rel', 'canonical');
    existingCanonical.setAttribute('href', 'https://acme.example/old');
    document.head.append(existingMeta, existingCanonical);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <Host at="/docs/guides/start">
          <DocsViewer
            collection={{
              ...publicDocs,
              seo: { siteName: 'Acme', siteUrl: 'https://acme.example', indexing: true },
            }}
          />
        </Host>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
      expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('Install Acme.');
      expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://acme.example/docs/guides/start');
    });
    existingMeta.remove();
    existingCanonical.remove();
  });
});
