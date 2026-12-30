// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DocsCodeBlock } from '../../src/renderer/DocsCodeBlock.tsx';

it('renders outside application providers and delegates copying without changing source bytes', () => {
  const source = 'resource "terraform_data" "example" {\n  input = "<staging>"\n}\n';
  const onCopy = vi.fn();
  const { container, rerender } = render(<DocsCodeBlock language="hcl" copied={false} onCopy={onCopy}><pre><code>{source}</code></pre></DocsCodeBlock>);
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(screen.getByText('hcl')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
  expect(onCopy).toHaveBeenCalledOnce();
  rerender(<DocsCodeBlock language="hcl" copied onCopy={onCopy}><pre><code>{source}</code></pre></DocsCodeBlock>);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(container.querySelector('pre')?.textContent).toBe(source);
});

it('preserves highlighted children and permits an unlabeled plain text fence', () => {
  const { container } = render(<DocsCodeBlock><pre><code><span style={{ color: '#123456' }}>echo</span>{' hello\n'}</code></pre></DocsCodeBlock>);
  expect(container.querySelector('pre span')).toHaveStyle({ color: '#123456' });
  expect(container.querySelector('pre')?.textContent).toBe('echo hello\n');
  const copy = screen.getByRole('button', { name: 'Copy code' });
  expect(copy).toHaveAttribute('type', 'button');
  expect(copy).toHaveAttribute('title', 'Copy code');
  expect(screen.getByText('Copy code')).toHaveClass('docs-code-copy-label-hidden');
});

it('can show the copy label and the copied confirmation', () => {
  const { rerender } = render(<DocsCodeBlock showCopyLabel><pre><code>echo hello</code></pre></DocsCodeBlock>);
  expect(screen.getByText('Copy code')).not.toHaveClass('docs-code-copy-label-hidden');
  rerender(<DocsCodeBlock showCopyLabel copied><pre><code>echo hello</code></pre></DocsCodeBlock>);
  expect(screen.getByText('Copied')).not.toHaveClass('docs-code-copy-label-hidden');
  expect(screen.getByText('Copied')).toHaveAttribute('aria-live', 'polite');
});

it('marks a block without a language with three decorative window dots and no label', () => {
  for (const language of ['', undefined]) {
    const { container, unmount } = render(<DocsCodeBlock language={language}><pre><code>echo hello</code></pre></DocsCodeBlock>);
    const dots = container.querySelector('.docs-code-dots');
    expect(dots).not.toBeNull();
    expect(dots).toHaveAttribute('aria-hidden', 'true');
    expect(dots?.children).toHaveLength(3);
    expect(container.querySelector('.docs-code-language')).toBeNull();
    unmount();
  }
});

it('shows the language label and no dots when a language is given', () => {
  const { container } = render(<DocsCodeBlock language="yaml"><pre><code>key: value</code></pre></DocsCodeBlock>);
  expect(container.querySelector('.docs-code-language')?.textContent).toBe('yaml');
  expect(container.querySelector('.docs-code-dots')).toBeNull();
});

it('imports nothing beyond the standalone preview allow-list', () => {
  const source = readFileSync('src/renderer/DocsCodeBlock.tsx', 'utf8');
  const modules = [...source.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)].map(match => match[1]);
  expect(modules.length).toBeGreaterThan(0);
  for (const name of modules) expect(['react', 'react/jsx-runtime', 'lucide-react']).toContain(name);
});
