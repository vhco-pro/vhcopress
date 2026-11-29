// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));
it('keeps the summary native while prose, code and nested sections share one inset body', () => {
  const { container } = render(<MarkdownRenderer content={'<details>\n<summary>Configuration</summary>\n\nUse this value.\n\n```text\nexample: value\n```\n\n<details>\n<summary>Nested context</summary>\n\nSecondary detail.\n\n</details>\n\n</details>'} />);
  const details = container.querySelector('details');
  const summary = screen.getByText('Configuration').closest('summary');
  expect(summary?.parentElement).toBe(details);
  const body = summary?.nextElementSibling;
  expect(body).toContainElement(screen.getByText('Use this value.'));
  expect(body?.querySelector('pre')).toHaveTextContent('example: value');
  expect(body?.querySelector('details > summary')).toHaveTextContent('Nested context');
  expect(details?.children).toHaveLength(2);
});
