// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DocsEnvironmentProvider } from '../../src/renderer/DocsEnvironment.tsx';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
import type { ReactNode } from 'react';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));
// The browser pass exercises the Radix portal. This test checks which source is handed to it.
vi.mock('../../src/renderer/Dialog.tsx', () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

it('opens the displayed dark screenshot in the zoom dialog', async () => {
  render(<DocsEnvironmentProvider value={{ theme: 'dark' }}><MarkdownRenderer content={'![Example dashboard](./images/dashboard.png "Example data")'} docPath="user-guides/reading-the-dashboard" /></DocsEnvironmentProvider>);
  const image = screen.getByRole('img', { name: 'Example dashboard' });
  expect(image).toHaveAttribute('src', '/docs/user-guides/images/dashboard-dark.png');
  fireEvent.click(image);
  expect((await screen.findByRole('dialog')).querySelector('img')).toHaveAttribute('src', '/docs/user-guides/images/dashboard-dark.png');
});

it('zooms the light fallback when a dark variant is absent', async () => {
  render(<DocsEnvironmentProvider value={{ theme: 'dark' }}><MarkdownRenderer content="![Example control](./control.png)" docPath="user-guides/example" /></DocsEnvironmentProvider>);
  const image = screen.getByRole('img', { name: 'Example control' });
  fireEvent.error(image);
  expect(image).toHaveAttribute('src', '/docs/user-guides/control.png');
  fireEvent.click(image);
  expect((await screen.findByRole('dialog')).querySelector('img')).toHaveAttribute('src', '/docs/user-guides/control.png');
});

it.each([
  'https://status.example.com/project/badge',
  'http://images.example.com/diagram.png',
  '//images.example.com/status.svg',
])('preserves the external image source in dark mode: %s', (src) => {
  render(<DocsEnvironmentProvider value={{ theme: 'dark' }}><MarkdownRenderer content={`![External evidence](${src})`} docPath="security/example" /></DocsEnvironmentProvider>);
  expect(screen.getByRole('img', { name: 'External evidence' })).toHaveAttribute('src', src);
});

it('lays out a screenshot captured at the host density at its CSS size', () => {
  render(<DocsEnvironmentProvider value={{ images: { density: 2 } }}><MarkdownRenderer content={'![Run chooser](./images/new,run.png "Choose a run")'} docPath="user-guides/runs" /></DocsEnvironmentProvider>);
  const image = screen.getByRole('img', { name: 'Run chooser' });
  // Only a density candidate: a src would be chosen as the 1x candidate on a standard screen.
  expect(image).toHaveAttribute('srcset', '/docs/user-guides/images/new%2Crun.png 2x');
  expect(image).not.toHaveAttribute('src');
});

it('moves the density candidate to the light fallback when a dark variant is absent', () => {
  render(<DocsEnvironmentProvider value={{ theme: 'dark', images: { density: 2 } }}><MarkdownRenderer content="![Example control](./control.png)" docPath="user-guides/example" /></DocsEnvironmentProvider>);
  const image = screen.getByRole('img', { name: 'Example control' });
  expect(image).toHaveAttribute('srcset', '/docs/user-guides/control-dark.png 2x');
  fireEvent.error(image);
  expect(image).toHaveAttribute('srcset', '/docs/user-guides/control.png 2x');
});

it.each([
  ['./images/diagram.svg', '/docs/user-guides/images/diagram.svg'],
  ['https://images.example.com/diagram.png', 'https://images.example.com/diagram.png'],
])('keeps the natural size of %s under a host density', (markdownSrc, expected) => {
  render(<DocsEnvironmentProvider value={{ images: { density: 2 } }}><MarkdownRenderer content={`![Own size](${markdownSrc})`} docPath="user-guides/example" /></DocsEnvironmentProvider>);
  const image = screen.getByRole('img', { name: 'Own size' });
  expect(image).toHaveAttribute('src', expected);
  expect(image).not.toHaveAttribute('srcset');
});

it('keeps a plain source when the host sets no density', () => {
  render(<MarkdownRenderer content="![Plain](./images/plain.png)" docPath="user-guides/example" />);
  const image = screen.getByRole('img', { name: 'Plain' });
  expect(image).toHaveAttribute('src', '/docs/user-guides/images/plain.png');
  expect(image).not.toHaveAttribute('srcset');
});

it('asks a density function about each local raster image', () => {
  const density = vi.fn((src: string) => src.startsWith('/docs/') ? 2 : 1);
  render(<DocsEnvironmentProvider value={{ images: { density } }}><MarkdownRenderer content={'![Product](./images/run.png)\n\n![Article figure](/blog/images/result.png)\n\n![Diagram](/blog/images/flow.svg)'} docPath="user-guides/runs" /></DocsEnvironmentProvider>);
  expect(screen.getByRole('img', { name: 'Product' })).toHaveAttribute('srcset', '/docs/user-guides/images/run.png 2x');
  expect(screen.getByRole('img', { name: 'Article figure' })).toHaveAttribute('src', '/blog/images/result.png');
  expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute('src', '/blog/images/flow.svg');
  expect(density).not.toHaveBeenCalledWith('/blog/images/flow.svg');
});
