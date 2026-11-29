// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build, type BuildConfig } from './build.ts';

/** Runs the command and returns its exit status. */
export async function run(args: string[]): Promise<number> {
  try {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { config: { type: 'string', default: 'vhcopress.config.mjs' } } });
    if (positionals.length !== 1 || positionals[0] !== 'build') throw new Error('usage: vhcopress build [--config <file>]');
    const file = resolve(values.config);
    const { default: config } = await import(pathToFileURL(file).href) as { default?: BuildConfig | BuildConfig[] };
    if (!config) throw new Error(`${file} has no default export`);
    for (const collection of Array.isArray(config) ? config : [config]) await build(collection, dirname(file));
    return 0;
  } catch (error) {
    console.error(`vhcopress: ${(error as Error).message}`);
    return 1;
  }
}
