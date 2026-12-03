// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

const TARBALL = 'vhcopress-1.2.3.tgz', CHECKSUM = `${TARBALL}.sha256`;
const sum = (body: string) => `${createHash('sha256').update(body).digest('hex')}  ${TARBALL}\n`;

/** Runs the publish step's reconciliation against a `gh` that answers from `release` and records its calls. */
function reconcile(release: Record<string, string> | 'absent' | 'error', body = 'packed', checksum = sum(body)) {
  const root = mkdtempSync(join(tmpdir(), 'vhcopress-release-'));
  roots.push(root);
  writeFileSync(join(root, TARBALL), body);
  writeFileSync(join(root, CHECKSUM), checksum);
  writeFileSync(join(root, 'release.json'), JSON.stringify(release));
  writeFileSync(join(root, 'gh'), `#!${process.execPath}
const fs = require('node:fs'), args = process.argv.slice(2), release = JSON.parse(fs.readFileSync(${JSON.stringify(join(root, 'release.json'))}, 'utf8'));
fs.appendFileSync(${JSON.stringify(join(root, 'calls'))}, args.join(' ') + '\\n');
if (release === 'absent') { console.error('gh: Not Found (HTTP 404)'); process.exit(1); }
if (release === 'error') { console.error('gh: Bad Gateway (HTTP 502)'); process.exit(1); }
if (args[0] === 'api') console.log(JSON.stringify({ assets: Object.keys(release).map(name => ({ name })) }));
else if (args[0] === 'release' && args[1] === 'download') fs.writeFileSync(args[args.indexOf('--output') + 1], release[args[args.indexOf('--pattern') + 1]]);
else process.exit(2);
`);
  chmodSync(join(root, 'gh'), 0o755);
  const result = spawnSync(process.execPath, [resolve('scripts/reconcile-release.ts'), 'v1.2.3', join(root, TARBALL)], { encoding: 'utf8', env: { ...process.env, PATH: `${root}${delimiter}${process.env.PATH}`, GH_REPO: 'acme/vhcopress' } });
  const calls = existsSync(join(root, 'calls')) ? readFileSync(join(root, 'calls'), 'utf8') : '';
  return { status: result.status, stderr: result.stderr, calls };
}

describe('the publish step', () => {
  it('continues when the tag has no release yet', () => { expect(reconcile('absent').status).toBe(0); });
  it('keeps a published asset that is the same file', () => { expect(reconcile({ [TARBALL]: 'packed', [CHECKSUM]: sum('packed') }).status).toBe(0); });
  it('fails on a published asset that differs, without changing the release', () => {
    const { status, stderr, calls } = reconcile({ [TARBALL]: 'other', [CHECKSUM]: sum('other') });
    expect(status).toBe(1);
    expect(stderr).toMatch(/differs/);
    // Only the lookup and the two downloads; nothing that could change the release.
    expect(calls.trim().split('\n').map(call => call.split(' ').slice(0, 2).join(' '))).toEqual(['api repos/acme/vhcopress/releases/tags/v1.2.3', 'release download', 'release download']);
    expect(calls).not.toMatch(/(?:^| )(?:--clobber|-X|--method|-f|--field)(?: |$)/m);
  });
  it('fails when the published checksum does not describe the published file', () => { expect(reconcile({ [TARBALL]: 'packed', [CHECKSUM]: sum('other') }).status).toBe(1); });
  it('fails when a release exists without the files', () => { expect(reconcile({}).status).toBe(1); });
  it('fails when GitHub cannot say whether there is a release', () => { expect(reconcile('error').status).toBe(1); });
  it('fails when the checksum beside the new file is wrong', () => { expect(reconcile('absent', 'packed', sum('other')).status).toBe(1); });
});
