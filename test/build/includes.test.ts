// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { processFileInclusions } from '../../src/build/includes.ts';
import { tree } from './tree.ts';

it('acts on an include directive outside a code fence', () => {
  const { root } = tree({ 'guide/main.tf': 'a\nb\nc\n' });
  expect(processFileInclusions('before\n<<< ./main.tf#L2-L3\nafter', join(root, 'guide/page.md'), root)).toBe('before\n```hcl\nb\nc\n```\nafter');
});
it('fails on a file that is not there', () => {
  const { root } = tree();
  expect(() => processFileInclusions('<<< ./missing.tf', join(root, 'page.md'), root)).toThrow(/missing\.tf/);
});
it('leaves an include directive inside a code fence as documentation', () => {
  const { root } = tree({ 'a.tf': 'x' });
  const page = ['````markdown', '<<< ./a.tf', '```hcl', '<<< ./a.tf', '```', '````', '<<< ./a.tf'];
  const out = processFileInclusions(page.join('\n'), join(root, 'page.md'), root).split('\n');
  expect(out.slice(0, 6)).toEqual(page.slice(0, 6));
  expect(out.slice(6)).toEqual(['```hcl', 'x', '```']);
});
it('opens a fence the included file cannot close', () => {
  const { root } = tree({ 'a.md': '```sh\nrun\n```' });
  expect(processFileInclusions('<<< ./a.md', join(root, 'page.md'), root)).toBe('````markdown\n```sh\nrun\n```\n````');
});
it.each(['../../secret.env', '../../docs-private/secret.env', './link.env'])('refuses %s, outside the content root', path => {
  const { root } = tree({ 'secret.env': 'S', 'docs-private/secret.env': 'S', 'docs/guide/page.md': '' });
  symlinkSync(join(root, 'secret.env'), join(root, 'docs/guide/link.env'));
  expect(() => processFileInclusions(`<<< ${path}`, join(root, 'docs/guide/page.md'), join(root, 'docs'))).toThrow(/outside/);
});
