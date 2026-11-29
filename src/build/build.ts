// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildDirectives } from './directives.ts';
import { IMAGE, isInside } from './files.ts';
import { missingOptimisers, optimiseImage } from './images.ts';
import { processFileInclusions } from './includes.ts';
import { buildTree } from './navigation.ts';
import { readPages, type Transform } from './pages.ts';
import { scan, type IncludeFilter } from './scan.ts';
import { buildSearchIndex } from './search.ts';

/** Paths are relative to the config file. */
export interface BuildConfig {
  /** The content root. */
  root: string;
  /** Where the build writes `<name>/`, `<name>-index.json`, `<name>-search-index.json` and `<name>-redirects.json`. */
  output: string;
  /** `docs` by default. */
  name?: string;
  /** Says which Markdown files and folders are published, or a module that exports it as `include` or by default. */
  filter?: IncludeFilter | string;
  /** Changes each Markdown file before it is copied and indexed. */
  transform?: Transform;
  /** Data files, relative to the root, to copy as they are. */
  publishedAssets?: readonly string[];
  /** A JSON file with a `redirects` map of old to new page paths. */
  redirects?: string;
  /** Lists `.html` files by title in the navigation and search, without copying them. */
  htmlPages?: boolean;
  log?: (message: string) => void;
}

const SETTINGS = new Set(['root', 'output', 'name', 'filter', 'transform', 'publishedAssets', 'redirects', 'htmlPages', 'log']);

async function loadFilter(filter: BuildConfig['filter'], directory: string): Promise<IncludeFilter | undefined> {
  if (typeof filter !== 'string') return filter;
  const module = await import(pathToFileURL(resolve(directory, filter)).href) as { include?: unknown; default?: unknown };
  const fallback = module.default as { include?: unknown } | undefined;
  const include = module.include ?? fallback?.include ?? fallback;
  if (typeof include !== 'function') throw new Error(`The filter ${filter} exports no include function`);
  return include as IncludeFilter;
}

function readRedirects(path: string): Record<string, string> {
  try {
    const { redirects } = JSON.parse(readFileSync(path, 'utf8')) as { redirects?: unknown };
    if (typeof redirects !== 'object' || redirects === null || Array.isArray(redirects) || !Object.values(redirects).every(value => typeof value === 'string')) throw new Error('redirects must map paths to paths');
    return redirects as Record<string, string>;
  } catch (error) { throw new Error(`${path}: ${(error as Error).message}`, { cause: error }); }
}

function real(path: string): string {
  return existsSync(path) ? realpathSync(path) : join(real(dirname(path)), path.slice(dirname(path).length));
}

/** Builds one collection. `directory` is where relative paths start. */
export async function build(config: BuildConfig, directory = process.cwd()): Promise<void> {
  for (const key of Object.keys(config)) if (!SETTINGS.has(key)) throw new Error(`Unknown setting ${key}`);
  const { name = 'docs', log = console.log } = config;
  for (const key of ['root', 'output'] as const) if (typeof config[key] !== 'string' || !config[key]) throw new Error(`The setting ${key} is required`);
  if (!/^[\w-]+$/.test(name)) throw new Error(`The name ${name} may hold only letters, digits, - and _`);
  if (config.publishedAssets?.some(asset => isAbsolute(asset))) throw new Error('Published assets are relative to the root');
  const root = real(resolve(directory, config.root)), output = resolve(directory, config.output), target = join(output, name);
  // The target directory is replaced, so it may not hold the source or lie inside it.
  if (isInside(root, real(target)) || isInside(real(target), root)) throw new Error(`The output ${target} and the content root ${root} overlap`);
  const redirects = config.redirects ? readRedirects(resolve(directory, config.redirects)) : {};
  const { pages: files, assets } = scan({ root, filter: await loadFilter(config.filter, directory), publishedAssets: config.publishedAssets, htmlPages: config.htmlPages });
  const pages = await readPages(files, config.transform);
  const markdown = pages.filter(page => !page.html).map(page => ({ ...page, content: processFileInclusions(page.content, page.fullPath, root) }));

  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const write = (path: string, body: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, body); };
  for (const page of markdown) write(join(target, page.relativePath), page.content.trimStart());
  let optimised = 0;
  for (const asset of assets) {
    const path = join(target, asset.relativePath);
    mkdirSync(dirname(path), { recursive: true });
    if (IMAGE.test(asset.relativePath) && await optimiseImage(asset.fullPath, path, log)) optimised++;
    else copyFileSync(asset.fullPath, path);
  }
  await buildDirectives(markdown, { root, directory: target, warn: log });
  write(join(output, `${name}-index.json`), JSON.stringify({ ...buildTree(pages), generated: new Date().toISOString() }, null, 2));
  write(join(output, `${name}-search-index.json`), buildSearchIndex(pages));
  write(join(output, `${name}-redirects.json`), JSON.stringify(redirects, null, 2));
  const missing = assets.length ? await missingOptimisers() : [];
  if (missing.length) log(`Images were copied as they are where ${missing.join(' and ')} would have made them smaller; install ${missing.join(' and ')} to change that.`);
  log(`${name}: ${pages.length} pages, ${assets.length} assets (${optimised} optimised), ${Object.keys(redirects).length} redirects`);
}
