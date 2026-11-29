// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DocsEnvironmentProvider } from '../../src/renderer/DocsEnvironment.tsx';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
import { codeToHtml } from '../../src/renderer/highlighter.ts';
import { stubFenceViewport } from './stubFenceViewport.ts';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), run: vi.fn() } }));
vi.mock('../../src/renderer/highlighter.ts', () => ({
  codeToHtml: vi.fn((code: string) => Promise.resolve(`<pre><code>${code}</code></pre>`)),
  isUnknownLanguageError: () => false,
}));

beforeEach(() => { stubFenceViewport(); });
afterEach(() => { vi.unstubAllGlobals(); });

it('waits for a fence to approach the viewport and preserves its whitespace', async () => {
  const setNear = stubFenceViewport(false);
  const command = '    key: value  \u00a0\n\n';
  const article = <MarkdownRenderer content={'```yaml\n' + command + '```'} />;
  const staticHtml = renderToStaticMarkup(<DocsEnvironmentProvider value={{ staticRender: true }}>{article}</DocsEnvironmentProvider>);
  expect(staticHtml).toContain(command);
  const view = render(article);
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(view.container.querySelector('pre code')?.textContent).toBe(command);
  expect(codeToHtml).not.toHaveBeenCalled();
  act(() => { setNear(true); });
  await waitFor(() => { expect(codeToHtml).toHaveBeenCalledExactlyOnceWith(command, expect.objectContaining({ lang: 'yaml' })); });
});

it('keeps an inline-only article mounted without requesting block highlighting', async () => {
  const view = render(<MarkdownRenderer content={'# Inline article\n\nUse `inline` and [read more](https://example.com).'} />);
  const heading = view.getByRole('heading', { name: 'Inline article' });
  const link = view.getByRole('link', { name: 'read more' });
  link.focus();
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(codeToHtml).not.toHaveBeenCalled();
  expect(view.getByRole('heading', { name: 'Inline article' })).toBe(heading);
  expect(document.activeElement).toBe(link);
  expect(view.container.querySelector('pre')).toBeNull();
});

it('highlights only the fenced command in a document containing inline code', async () => {
  const view = render(<MarkdownRenderer content={'Use `inline-command`.\n\n```sh\nprintf hello\n```'} />);
  await waitFor(() => { expect(view.container.querySelector('.shiki-wrapper pre')).toHaveTextContent('printf hello'); });
  expect(codeToHtml).toHaveBeenCalledExactlyOnceWith('printf hello\n', expect.objectContaining({ lang: 'sh' }));
  expect(view.getByText('inline-command').tagName).toBe('CODE');
});

it('preserves unlabelled and empty fences and the JSON renderer', async () => {
  const view = render(<MarkdownRenderer content={'```\nplain command\n```\n\n```\n```\n\n```json\n{"ready":true}\n```'} />);
  await waitFor(() => { expect(codeToHtml).toHaveBeenCalledExactlyOnceWith('plain command\n', expect.objectContaining({ lang: 'plaintext' })); });
  expect(view.container.querySelector('pre code:empty')).not.toBeNull();
  expect(view.getByText('"ready"')).toBeInTheDocument();
});

it('preserves authored attributes on inline and unhighlighted preformatted code', async () => {
  const view = render(<MarkdownRenderer content={'<code id="inline-anchor" title="Inline title">inline</code>\n\n<pre><code id="empty-anchor" title="Empty title"></code></pre>'} trustedHtml />);
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(view.getByTitle('Inline title')).toHaveAttribute('id', 'inline-anchor');
  expect(view.getByTitle('Empty title')).toHaveAttribute('id', 'empty-anchor');
  expect(codeToHtml).not.toHaveBeenCalled();
});

it('displays and copies distinct commands whose first 100 characters match', async () => {
  const prefix = 'curl --fail-with-body --silent --show-error --get \\\n  "$SERVER_URL/api/v2/admin/users" \\\n  --header "Authorization: Bearer $API_TOKEN" \\\n  --data-urlencode ';
  const commands = [prefix + "'filter[admin]=true'", prefix + "'q=engineer@example.com'"];
  expect(commands[0]!.slice(0, 100)).toBe(commands[1]!.slice(0, 100));
  const copy = vi.fn().mockResolvedValue(undefined);
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copy } });
  try {
    const { container } = render(<MarkdownRenderer content={commands.map(code => '```bash\n' + code + '\n```').join('\n\n')} />);
    await waitFor(() => {
      const blocks = container.querySelectorAll('.shiki-wrapper pre');
      expect(blocks).toHaveLength(2);
      commands.forEach((code, index) => { expect(blocks[index]!.textContent).toBe(code + '\n'); });
    });
    for (let index = 0; index < commands.length; index++) {
      const wrapper = container.querySelectorAll<HTMLElement>('.shiki-wrapper')[index];
      fireEvent.click(within(wrapper!).getByRole('button', { name: 'Copy code' }));
      await waitFor(() => { expect(copy).toHaveBeenNthCalledWith(index + 1, commands[index]); });
    }
  } finally {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

it('writes the host code block presentation onto the renderer root and nothing without one', () => {
  const article = <MarkdownRenderer content={'Text\n\n```yaml\nkey: value\n```'} />;
  const bare = render(<DocsEnvironmentProvider value={{}}>{article}</DocsEnvironmentProvider>);
  const bareRoot = bare.container.querySelector('.markdown-content');
  expect(bareRoot).not.toHaveAttribute('data-docs-code-style');
  expect(bareRoot).not.toHaveAttribute('data-docs-code-tone');
  expect(bareRoot).not.toHaveAttribute('data-docs-table-style');
  bare.unmount();

  const hosted = render(<DocsEnvironmentProvider value={{ codeBlocks: { style: 'classic', tone: 'deep' }, tables: { style: 'open' } }}>{article}</DocsEnvironmentProvider>);
  const root = hosted.container.querySelector('.markdown-content');
  expect(root).toHaveAttribute('data-docs-code-style', 'classic');
  expect(root).toHaveAttribute('data-docs-code-tone', 'deep');
  expect(root).toHaveAttribute('data-docs-table-style', 'open');
  expect(root?.querySelectorAll('[data-docs-code-tone], [data-docs-code-style], [data-docs-table-style]')).toHaveLength(0);
});
