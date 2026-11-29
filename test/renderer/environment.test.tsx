// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocsEnvironmentProvider, type DocsLinkProps } from '../../src/renderer/DocsEnvironment.tsx';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';

const HostLink = ({ to, ...props }: DocsLinkProps) => <a {...props} data-host-link="" href={`/app${to}`} />;

describe('host-supplied environment', () => {
  it('renders document links through the host link and leaves external links alone', () => {
    render(<DocsEnvironmentProvider value={{ Link: HostLink }}><MarkdownRenderer docPath="guides/start" content={'[Next](./next.md#run) and [Away](https://example.com/a.md)'} /></DocsEnvironmentProvider>);
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/app/docs/guides/next#run');
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('data-host-link');
    expect(screen.getByRole('link', { name: 'Away' })).not.toHaveAttribute('data-host-link');
  });

  it('keeps what an outer provider set when an inner one sets something else', () => {
    render(<DocsEnvironmentProvider value={{ Link: HostLink }}><DocsEnvironmentProvider value={{ theme: 'dark' }}><MarkdownRenderer docPath="a" content={'[Next](./next.md)\n\n![Shot](./shot.png)'} /></DocsEnvironmentProvider></DocsEnvironmentProvider>);
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('data-host-link');
    expect(screen.getByRole('img', { name: 'Shot' })).toHaveAttribute('src', '/docs/shot-dark.png');
  });

  it('hands link clicks to a custom handler', () => {
    const onLinkClick = vi.fn();
    render(<MarkdownRenderer content="[Go](/elsewhere)" onLinkClick={onLinkClick} />);
    fireEvent.click(screen.getByRole('link', { name: 'Go' }));
    expect(onLinkClick).toHaveBeenCalledExactlyOnceWith('/elsewhere');
  });

  it('renders explorer and snippet directives through the host and as references without one', () => {
    const content = '::: code-explorer ./sample default="main.tf"\n:::\n\n::: code-snippet https://github.com/acme/app/blob/main/a.ts\n:::';
    const bare = render(<MarkdownRenderer trustedHtml docPath="guides/start" content={content} />);
    expect(bare.container).toHaveTextContent('guides/sample');
    expect(screen.getByRole('link', { name: /acme\/app/ })).toHaveAttribute('href', 'https://github.com/acme/app/blob/main/a.ts');
    bare.unmount();
    const { container } = render(<DocsEnvironmentProvider value={{ directives: { codeExplorer: p => <i>{`${p.docsBase}:${p.path}:${p.defaultFile}`}</i>, codeSnippet: p => <b>{p.url}</b> } }}><MarkdownRenderer trustedHtml docPath="guides/start" content={content} /></DocsEnvironmentProvider>);
    expect(container.querySelector('i')).toHaveTextContent('/docs:guides/sample:main.tf');
    expect(container.querySelector('b')).toHaveTextContent('https://github.com/acme/app/blob/main/a.ts');
  });

  it('shows document metadata only when asked', () => {
    const content = '---\nstatus: planned\nauthor: Someone\n---\n# Plan';
    const bare = render(<MarkdownRenderer content={content} docPath="internal/plan" />);
    expect(bare.container).not.toHaveTextContent('Someone');
    bare.unmount();
    expect(render(<MarkdownRenderer content={content} showMetadata />).container).toHaveTextContent('Someone');
  });
});
