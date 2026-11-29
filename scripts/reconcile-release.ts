// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
/**
 * Runs before the publish step. A tag without a Release continues; a Release that already holds the
 * same tarball and checksum continues; anything else fails. It only reads, so nothing published changes.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const [tag, tarball] = process.argv.slice(2);
const repository = process.env.GH_REPO;
if (!tag || !tarball || !repository) throw new Error('usage: GH_REPO=<owner/name> reconcile-release.ts <tag> <tarball>');

function verified(path: string, checksum: string): string {
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
  if (readFileSync(checksum, 'utf8').trim() !== `${actual}  ${basename(tarball!)}`) throw new Error(`${checksum} does not describe ${path}`);
  return actual;
}

function gh(...args: string[]): string {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function publishedAssets(): string[] | undefined {
  try {
    return (JSON.parse(gh('api', `repos/${repository}/releases/tags/${tag}`)) as { assets: { name: string }[] }).assets.map(asset => asset.name);
  } catch (error) {
    if (String((error as { stderr?: unknown }).stderr).includes('HTTP 404')) return undefined;
    throw error;
  }
}

const directory = mkdtempSync(join(tmpdir(), 'vhcopress-reconcile-'));
try {
  const built = verified(tarball, `${tarball}.sha256`);
  const assets = publishedAssets();
  if (!assets) console.log(`${tag} has no Release yet.`);
  else {
    for (const name of [basename(tarball), `${basename(tarball)}.sha256`]) {
      if (!assets.includes(name)) throw new Error(`The Release ${tag} exists without ${name}`);
      gh('release', 'download', tag, '--repo', repository, '--pattern', name, '--output', join(directory, name));
    }
    const published = verified(join(directory, basename(tarball)), join(directory, `${basename(tarball)}.sha256`));
    if (published !== built) throw new Error(`The published ${basename(tarball)} (${published}) differs from this build (${built}); published files are never replaced`);
    console.log(`${tag} already holds this file.`);
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally { rmSync(directory, { recursive: true, force: true }); }
