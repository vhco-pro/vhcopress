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
