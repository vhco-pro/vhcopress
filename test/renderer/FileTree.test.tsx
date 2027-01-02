// Copyright 2027 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DocsEnvironmentProvider, type DocsEnvironment } from '../../src/renderer/DocsEnvironment.tsx';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
import { stubFenceViewport } from './stubFenceViewport.ts';

const TREE = `app/
├── src/              the program
│   └── main.go       starts here
├── docs/
└── go.mod`;
const fence = (info: string, body = TREE) => `\`\`\`${info}\n${body}\n\`\`\``;
const show = (content: string, environment: Partial<DocsEnvironment> = {}, trustedHtml = false) =>
  render(<DocsEnvironmentProvider value={environment}><MarkdownRenderer content={content} trustedHtml={trustedHtml} /></DocsEnvironmentProvider>);
const styleOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.docs-file-tree')?.dataset.style;

afterEach(() => { vi.unstubAllGlobals(); });

it.each(['text', '', 'tree', 'filetree'])('shows a tree in a "%s" fence as an explorer', info => {
  const { container } = show(fence(info));
  expect(styleOf(container)).toBe('explorer');
  expect(container.querySelector('pre')).toBeNull();
});

it.each([true, false])('takes the style from the fence before the host (trusted HTML: %s)', trusted => {
  expect(styleOf(show(fence('tree quiet'), {}, trusted).container)).toBe('quiet');
  expect(styleOf(show(fence('text quiet'), {}, trusted).container)).toBe('quiet');
  expect(styleOf(show(fence('tree'), { fileTrees: { style: 'quiet' } }, trusted).container)).toBe('quiet');
  expect(styleOf(show(fence('tree explorer'), { fileTrees: { style: 'quiet' } }, trusted).container)).toBe('explorer');
});

it('keeps a fence that is no folder structure as a code block', () => {
  stubFenceViewport(false);
  for (const info of ['text', 'text quiet']) {
    const { container, unmount } = show(fence(info, '/api/v2/\n├── organizations/\n└── runs/'));
    expect(styleOf(container)).toBeUndefined();
    expect(container.querySelector('pre code')).toHaveTextContent('organizations/');
    unmount();
  }
  expect(styleOf(show(fence('bash')).container)).toBeUndefined();
});

it.each(['tree', 'tree quiet'])('tells assistive technology the names, kinds and levels of a "%s" fence', info => {
  show(fence(info));
  const tree = screen.getByRole('group', { name: 'Folder structure of app' });
  const item = within(tree).getByText('main.go').closest('li')!;
  const offset = info === 'tree' ? 0 : 1;
  expect(item).toHaveAttribute('aria-level', String(2 + offset));
  expect(item.parentElement!.closest('li')).toHaveAttribute('aria-level', String(1 + offset));
  expect(item).toHaveTextContent('main.go starts here');
  expect(within(tree).getByText('docs/').closest('li')).toHaveTextContent('Folder docs/');
});

it('opens and closes folders, one by one and together', async () => {
  show(fence('tree', `${TREE}\n└── test/\n    └── main_test.go`));
  const folder = (name: string) => screen.getByText(name).closest('details')!;
  expect([folder('src/').open, folder('test/').open]).toEqual([true, true]);
  fireEvent.click(screen.getByRole('button', { name: 'Close all folders' }));
  expect([folder('src/').open, folder('test/').open]).toEqual([false, false]);
  fireEvent.click(screen.getByRole('button', { name: 'Open all folders' }));
  expect([folder('src/').open, folder('test/').open]).toEqual([true, true]);
  folder('src/').open = false;
  fireEvent(folder('src/'), new Event('toggle'));
  expect(await screen.findByRole('button', { name: 'Open all folders' })).toBeInTheDocument();
  folder('src/').open = true;
  fireEvent(folder('src/'), new Event('toggle'));
  expect(await screen.findByRole('button', { name: 'Close all folders' })).toBeInTheDocument();
});

it('opens the folders of another structure in the same place', () => {
  const page = (body: string) => <DocsEnvironmentProvider value={{}}><MarkdownRenderer content={fence('tree', body)} /></DocsEnvironmentProvider>;
  const { rerender } = render(page(TREE));
  fireEvent.click(screen.getByRole('button', { name: 'Close all folders' }));
  rerender(page(TREE));
  expect(screen.getByText('src/').closest('details')!.open).toBe(false);
  rerender(page('app/\n└── lib/\n    └── a.go'));
  expect(screen.getByText('lib/').closest('details')!.open).toBe(true);
  expect(screen.getByRole('button', { name: 'Close all folders' })).toBeInTheDocument();
});

it('takes the style only from its own class names', () => {
  const { container } = show('<pre><code class="language-tree language-tree-quietly">app/\n├── a.txt\n└── b.txt</code></pre>', {}, true);
  expect(styleOf(container)).toBe('explorer');
});

it('offers no folder button when there is nothing to close', () => {
  show(fence('tree', 'app/\n├── a.txt\n└── b.txt'));
  expect(screen.queryByRole('button', { name: /all folders/ })).toBeNull();
});

it.each([['text', TREE], ['tree quiet', TREE], ['text', '  ├── a.txt\n  └── b.txt  \n']])('copies the original text of a "%s" fence', async (info, text) => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
  show(fence(info, text));
  fireEvent.click(screen.getByRole('button', { name: 'Copy tree' }));
  expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument(); });
});

it('renders every entry open and complete without a browser', () => {
  const html = renderToStaticMarkup(<DocsEnvironmentProvider value={{ staticRender: true }}><MarkdownRenderer content={fence('text')} /></DocsEnvironmentProvider>).replaceAll('<wbr/>', '');
  for (const name of ['app/', 'src/', 'main.go', 'docs/', 'go.mod', 'the program']) expect(html).toContain(name);
  expect(html).toMatch(/<details open=""/);
});

it('uses the file icons of the host and its base path', () => {
  const { container } = show(fence('tree'), { basePath: '/site', fileIcons: '/icons' });
  const icons = [...container.querySelectorAll('img')].map(image => image.getAttribute('src'));
  expect(icons).toEqual(expect.arrayContaining(['/site/icons/folder-blue.svg', '/site/icons/folder-blue-open.svg', '/site/icons/go.svg']));
});
