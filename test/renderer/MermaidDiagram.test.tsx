// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DocsEnvironmentProvider, MarkdownRenderer, type DocsEnvironment } from '../../src/renderer/index.ts';

vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: vi.fn().mockResolvedValue({ svg: '<svg role="img" aria-label="Flowchart"></svg>' }),
  },
}));

it('applies the host diagram presentation to inline and enlarged Markdown diagrams', async () => {
  const client = new QueryClient();
  const article = (environment: Partial<DocsEnvironment>) => (
    <QueryClientProvider client={client}>
      <DocsEnvironmentProvider value={environment}>
        <MarkdownRenderer content={'```mermaid\nflowchart LR\nA --> B\n```'} />
      </DocsEnvironmentProvider>
    </QueryClientProvider>
  );

  const { rerender } = render(article({ theme: 'dark' }));
  const diagram = screen.getByRole('button', { name: 'Click to enlarge diagram' });
  await within(diagram).findByRole('img', { name: 'Flowchart' });
  expect(diagram).toHaveClass('docs-diagram-canvas');
  expect(diagram).not.toHaveAttribute('data-docs-diagram-violet-accent');

  rerender(article({ theme: 'dark', diagrams: { violetAccent: 'bottom' } }));
  expect(diagram).toHaveAttribute('data-docs-diagram-violet-accent', 'bottom');

  fireEvent.click(diagram);
  const expanded = screen.getByRole('dialog', { name: 'Enlarged diagram' });
  expect(expanded).toHaveAttribute('data-docs-diagram-violet-accent', 'bottom');
  await within(expanded).findByRole('img', { name: 'Flowchart' });

  rerender(article({ theme: 'dark', diagrams: { style: 'classic', violetAccent: 'bottom' } }));
  for (const surface of [diagram, expanded]) {
    expect(surface).not.toHaveClass('docs-diagram-canvas');
    expect(surface).not.toHaveAttribute('data-docs-diagram-violet-accent');
    await waitFor(() => expect(surface.querySelector('linearGradient')).toBeInTheDocument());
  }
  expect(diagram.querySelector('linearGradient')?.id).not.toEqual(expanded.querySelector('linearGradient')?.id);
});
