// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach } from 'vitest';

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

/** A throwaway directory with the given files. */
export function tree(files: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'vhcopress-build-'));
  roots.push(root);
  const write = (name: string, body: string) => { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), body); };
  for (const [name, body] of Object.entries(files)) write(name, body);
  return { root, write, read: (name: string) => readFileSync(join(root, name), 'utf8'), json: (name: string) => JSON.parse(readFileSync(join(root, name), 'utf8')) as unknown };
}
