// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkFile, checkManifest, checkPackage, type Manifest } from '../scripts/package-guard.ts';

const js = (source: string) => checkFile('dist/a.js', source);
const dts = (source: string) => checkFile('dist/a.d.ts', source);

describe('imports in shipped files', () => {
  it.each(["import a from '@/x'", 'import a from "@/x"', "import '@/x'", "await import('@/x')", "import { Link } from 'react-router-dom'", "import { x } from 'react-router-dom/server'", "export * from '@/x'"])('rejects %s', async source => {
    expect(await js(source)).not.toEqual([]);
  });
  it.each(["import a from './x'", "import { createElement } from 'react'"])('accepts %s', async source => { expect(await js(source)).toEqual([]); });
  it.each(['export type T = import("@/x").T', "import type { A } from '@/x'", "export * from '@/x'", "import type { LinkProps } from 'react-router-dom'"])('rejects the declaration %s', async source => {
    expect(await dts(source)).not.toEqual([]);
  });
  it('accepts a declaration that imports React types', async () => { expect(await dts("import type { FC } from 'react';\nexport declare const A: FC;")).toEqual([]); });
  it.each(['dist/a.cjs', 'dist/a.mjs', 'dist/a.ts', 'dist/a.tsx'])('rejects the code file %s', async file => { expect(await checkFile(file, '')).not.toEqual([]); });
  it.each(['// StackWeaver', 'const ThemeContext = 1'])('rejects the product text %s', async source => { expect(await js(source)).not.toEqual([]); });
});

describe('package.json', () => {
  it('accepts React as a peer only', () => { expect(checkManifest({ peerDependencies: { react: '>=19' } })).toEqual([]); });
  it.each<Manifest>([{ dependencies: { react: '19' }, peerDependencies: { react: '>=19' } }, {}, { peerDependencies: { react: '>=19' }, devDependencies: { 'react-router-dom': '7' } }, { peerDependencies: { react: '>=19', 'react-router-dom': '7' } }])('rejects %j', manifest => {
    expect(checkManifest(manifest)).not.toEqual([]);
  });
});

describe('the packed package', () => {
  const directory = mkdtempSync(join(tmpdir(), 'vhcopress-pack-')); let tarball = '';
  beforeAll(() => {
    execFileSync('npm', ['run', '-s', 'build']);
    const [packed] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', directory], { encoding: 'utf8' })) as { filename: string }[];
    tarball = join(directory, packed?.filename ?? '');
  }, 120_000);
  afterAll(() => { rmSync(directory, { recursive: true, force: true }); });
  it('passes the guard and ships every entry', async () => { expect(await checkPackage(tarball)).toEqual([]); });
});
