// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
/** Builds the example site in a scratch directory from a packed tarball, the way a consumer would. */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const [tarball] = process.argv.slice(2);
if (!tarball || !existsSync(tarball)) throw new Error('usage: build-example.ts <tarball>');
const site = resolve('example/.site');
rmSync(site, { recursive: true, force: true });
for (const name of ['docs', 'src', 'index.html', 'package.json', 'redirects.json', 'tsconfig.json', 'vhcopress.config.mjs', 'vite.config.mjs']) cpSync(resolve('example', name), resolve(site, name), { recursive: true });
const npm = (...args: string[]) => { execFileSync('npm', args, { cwd: site, stdio: 'inherit' }); };
npm('install', '--no-audit', '--no-fund', resolve(tarball));
npm('run', 'build');
