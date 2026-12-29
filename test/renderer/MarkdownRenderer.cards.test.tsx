// Copyright 2026 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));

const items = '- [Docker Compose](./compose.md): Run it on one machine.\n- [Kubernetes](./kubernetes.md): Install it with *Helm*, see [the chart](https://example.com/chart).';
const show = (content: string) => render(<MarkdownRenderer content={content} docPath="guides/start" />).container;

it.each([
  ['directly below the last card', `::: cards\n${items}\n:::\n\nAfter.`],
  ['after a blank line', `::: cards\n\n${items}\n\n:::\n\nAfter.`],
])('shows a list of links as cards, closed %s', (_, content) => {
  const container = show(content);
  const cards = [...container.querySelectorAll('.docs-cards > ul > li')];
  expect(cards.map(card => [...card.querySelectorAll('p')].map(p => p.textContent))).toEqual([
    ['Docker Compose', 'Run it on one machine.'],
    ['Kubernetes', 'Install it with Helm, see the chart.'],
  ]);
  expect(screen.getByRole('link', { name: 'Docker Compose' })).toHaveAttribute('href', '/docs/guides/compose');
  expect(screen.getByRole('link', { name: 'the chart' })).toHaveAttribute('href', 'https://example.com/chart');
  expect(screen.getByText('After.').closest('.docs-cards')).toBeNull();
  expect(container).not.toHaveTextContent(':::');
});

it('keeps a card without a text and a text in a paragraph of its own', () => {
  const container = show('::: cards\n- [Alone](./alone.md)\n\n- [Second](./second.md)\n\n  In its own paragraph.\n:::');
  expect([...container.querySelectorAll('.docs-cards li')].map(card => card.querySelectorAll('p').length)).toEqual([1, 2]);
  expect(container).not.toHaveTextContent(':::');
});

it.each([
  ['an item is not a link', '::: cards\n- [A link](./a.md)\n- Only text\n:::'],
  ['the block is never closed', '::: cards\n- [A link](./a.md): Text.'],
  ['the list is numbered', '::: cards\n1. [A link](./a.md)\n:::'],
])('leaves the text as written when %s', (_, content) => {
  const container = show(content);
  expect(container.querySelector('.docs-cards')).toBeNull();
  expect(container).toHaveTextContent('::: cards');
  expect(screen.getByRole('link', { name: 'A link' })).toBeInTheDocument();
});
