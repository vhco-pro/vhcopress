// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { buildTree } from '../../src/build/navigation.ts';
import { readPages } from '../../src/build/pages.ts';
import { scan } from '../../src/build/scan.ts';
import { tree } from './tree.ts';

const generate = async (root: string) => buildTree(await readPages(scan({ root }).pages));
const names = (nodes: { name: string }[] | undefined) => nodes?.map(node => node.name);

it('follows source additions, metadata edits, moves and removals', async () => {
  const { root, write } = tree({ 'README.md': '# Docs' });
  expect((await generate(root)).tree).toEqual([]);
  write('guides/README.md', '---\ntitle: Guides\ndescription: How to build\n---\n# Guides');
  write('guides/first.md', '---\ntitle: First guide\n---\n# First');
  expect(names((await generate(root)).tree)).toEqual(['guides']);
  expect((await generate(root)).flat['guides/README.md']?.description).toBe('How to build');
  write('guides/first.md', '---\ntitle: Revised guide\n---\n# First');
  expect((await generate(root)).flat['guides/first.md']?.title).toBe('Revised guide');
  mkdirSync(join(root, 'reference'));
  renameSync(join(root, 'guides/first.md'), join(root, 'reference/moved.md'));
  const moved = await generate(root);
  expect(moved.flat['guides/first.md']).toBeUndefined();
  expect(moved.flat['reference/moved.md']?.title).toBe('Revised guide');
  rmSync(join(root, 'reference/moved.md'));
  expect(names((await generate(root)).tree)).toEqual(['guides']);
});

it('orders by each folder README and file, then alphabetically', async () => {
  const { root, write } = tree({
    'alpha/README.md': '---\nnav_order: 20\n---\n# Alpha', 'zebra/README.md': '---\nnav_order: 10\n---\n# Zebra', 'beta/README.md': '# Beta',
    'invalid/README.md': '---\nnav_order: nope\n---\n# Invalid', 'infinite/README.md': '---\nnav_order: Infinity\n---\n# Infinite', 'blank/README.md': '---\nnav_order: ""\n---\n# Blank',
    'zebra/aaa.md': '# A', 'zebra/last.md': '---\nnav_order: 0\n---\n# Last', 'zebra/first.md': '---\nnav_order: 0\n---\n# First',
    'zebra/nested/README.md': '---\nnav_order: 2\n---\n# Nested', 'zebra/other/README.md': '---\nnav_order: 1\n---\n# Other', 'root.md': '---\nnav_order: -5\n---\n# Root',
  });
  const index = await generate(root);
  expect(names(index.tree)).toEqual(['zebra', 'alpha', 'beta', 'blank', 'infinite', 'invalid', 'root.md']);
  expect(index.tree[0]?.nav_order).toBe(10);
  expect(index.flat['zebra/README.md']?.nav_order).toBe(10);
  expect(index.flat['invalid/README.md']?.nav_order).toBeUndefined();
  expect(names(index.tree[0]?.children)).toEqual(['other', 'nested', 'first.md', 'last.md', 'README.md', 'aaa.md']);
  write('alpha/README.md', '---\nnav_order: 5\n---\n# Alpha');
  expect((await generate(root)).tree[0]?.name).toBe('alpha');
});

it('keeps the overview layout only where a page asks for it', async () => {
  const { root } = tree({ 'guides/README.md': '---\ntitle: Guides\nlayout: overview\n---\n# Guides\n', 'architecture/README.md': '---\ntitle: Architecture\n---\n# Architecture\n' });
  const index = await generate(root);
  expect(index.flat['guides/README.md']?.layout).toBe('overview');
  expect(index.flat['architecture/README.md']?.layout).toBeUndefined();
  expect(index.tree.find(node => node.path === 'guides')?.children?.[0]?.layout).toBe('overview');
});

it('reads frontmatter after a leading comment and fails on invalid frontmatter', async () => {
  const { root, write } = tree({ 'a.md': '<!-- note -->\n---\r\ntitle: "Quoted: title"\r\n---\r\n# A' });
  expect((await generate(root)).flat['a.md']?.title).toBe('Quoted: title');
  write('a.md', '---\ntitle: [open\n---\n# A');
  await expect(generate(root)).rejects.toThrow(/a\.md/);
});
