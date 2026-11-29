// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { GITHUB_SNIPPET, snippetHash } from '../shared.ts';
import { codeLanguage, IMAGE, outsideFences, posix, resolveInside } from './files.ts';
import type { Page } from './pages.ts';

interface Output { root: string; directory: string; warn: (message: string) => void }
interface ManifestFile { path: string; lang: string; url?: string }

function write(path: string, body: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

/** Only GitHub's own hosts get the token. */
function github(url: string): Promise<Response> {
  const { protocol, hostname } = new URL(url);
  const token = process.env.GITHUB_TOKEN;
  const trusted = protocol === 'https:' && ['api.github.com', 'raw.githubusercontent.com'].includes(hostname);
  return fetch(url, { headers: { 'User-Agent': 'vhcopress', ...(token && trusted ? { Authorization: `Bearer ${token}` } : {}) } });
}

async function githubOk(url: string): Promise<Response> {
  const response = await github(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response;
}

/** Builds what the code explorer and snippet directives of the pages show. A page's own mistake fails; a failed fetch warns. */
export async function buildDirectives(pages: Page[], output: Output): Promise<void> {
  const done = new Set<string>();
  for (const page of pages) {
    const found: [string, string][] = [];
    outsideFences(page.content.split('\n'), line => {
      const match = /^:::\s*(code-explorer|code-snippet)\s+(\S+)/i.exec(line);
      if (match?.[1] && match[2]) found.push([match[1].toLowerCase(), match[2]]);
    });
    for (const [kind, argument] of found) {
      const key = kind === 'code-snippet' || argument.startsWith('github:') ? `${kind} ${argument}` : `${kind} ${page.relativePath} ${argument}`;
      if (done.has(key)) continue;
      done.add(key);
      try {
        if (kind === 'code-snippet') await snippet(argument, output);
        else if (argument.startsWith('github:')) await githubExplorer(argument, output);
        else localExplorer(argument, page, output);
      } catch (error) {
        if (error instanceof RemoteError) output.warn(`${page.relativePath}: ${kind} ${argument}: ${error.message}`);
        else throw new Error(`${page.relativePath}: ${kind} ${argument}: ${(error as Error).message}`, { cause: error });
      }
    }
  }
}

class RemoteError extends Error {}
async function remote<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error) { throw new RemoteError((error as Error).message, { cause: error }); }
}

async function snippet(url: string, { directory }: Output): Promise<void> {
  const match = GITHUB_SNIPPET.exec(url);
  if (!match) throw new Error('not a GitHub file link');
  const [, org = '', repo = '', ref = '', path = '', from, to] = match;
  const text = await remote(async () => (await githubOk(`https://raw.githubusercontent.com/${org}/${repo}/${ref}/${path}`)).text());
  const startLine = from ? Number(from) : null, endLine = to ? Number(to) : startLine;
  const content = startLine === null ? text : text.split('\n').slice(startLine - 1, endLine ?? startLine).join('\n');
  write(join(directory, '_snippets', `${snippetHash(url)}.snippet.json`), JSON.stringify({ org, repo, ref, path, startLine, endLine, lang: codeLanguage(path) ?? '', content, url }, null, 2));
}

async function githubExplorer(argument: string, { directory }: Output): Promise<void> {
  const [, org = '', repo = '', path = '', ref = 'main'] = /^github:([^/]+)\/([^/]+)\/(.+?)(?:@(.+))?$/.exec(argument) ?? [];
  const [, rootOrg = org, rootRepo = repo, rootRef = ref] = org ? [] : /^github:([^/]+)\/([^@/]+)(?:@(.+))?$/.exec(argument) ?? [];
  if (!rootOrg || !rootRepo) throw new Error('not a github:org/repository/path@ref reference');
  const relativeDirectory = ['_github', rootOrg, rootRepo, rootRef, ...(path ? [path] : [])].join('/');
  if (relativeDirectory.split('/').some(part => part === '..' || part === '.' || part === '')) throw new Error('the reference is not a plain path');
  const tree = path ? `${rootRef}/${path}` : rootRef;
  const files = await remote(() => fetchDirectory(`https://api.github.com/repos/${rootOrg}/${rootRepo}/contents/${path}?ref=${encodeURIComponent(rootRef)}`, ''));
  for (const file of files) write(join(directory, relativeDirectory, file.path), file.text);
  const base = `https://github.com/${rootOrg}/${rootRepo}`;
  write(join(directory, `${relativeDirectory}.explorer.json`), JSON.stringify({
    root: path ? basename(path) : rootRepo,
    source: { type: 'github', org: rootOrg, repo: rootRepo, path, ref: rootRef, url: `${base}/tree/${tree}` },
    files: files.map(file => ({ path: file.path, lang: file.lang, url: `${base}/blob/${tree}/${file.path}` })),
  }, null, 2));
}

async function fetchDirectory(url: string, prefix: string): Promise<(ManifestFile & { text: string })[]> {
  const entries = await (await githubOk(url)).json() as { type: string; name: string; url: string; download_url: string | null }[];
  const files: (ManifestFile & { text: string })[] = [];
  for (const entry of entries) {
    if (entry.name !== basename(entry.name) || entry.name === '..') continue;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    const lang = codeLanguage(entry.name);
    if (entry.type === 'dir') files.push(...await fetchDirectory(entry.url, path));
    else if (entry.type === 'file' && entry.download_url && lang !== undefined) files.push({ path, lang, text: await (await githubOk(entry.download_url)).text() });
  }
  return files;
}

function localExplorer(argument: string, page: Page, { root, directory }: Output): void {
  const source = resolveInside(root, dirname(page.fullPath), argument);
  if (source === root) throw new Error('the whole content root cannot be an example');
  if (!existsSync(source) || !statSync(source).isDirectory()) throw new Error('the directory does not exist');
  const relativeDirectory = posix(relative(root, source));
  const files: ManifestFile[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      // A filled-in environment file beside an example is not part of it.
      if (entry.name.startsWith('.') && !/^\.env(?:\.\w+)*\.example$/.test(entry.name)) continue;
      if (/\.env$/i.test(entry.name)) continue;
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && (codeLanguage(entry.name) !== undefined || IMAGE.test(entry.name))) {
        const name = posix(relative(source, path)), target = join(directory, relativeDirectory, name);
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(path, target);
        files.push({ path: name, lang: codeLanguage(entry.name) ?? '' });
      }
    }
  };
  walk(source);
  write(join(directory, `${relativeDirectory}.explorer.json`), JSON.stringify({ root: basename(source), files }, null, 2));
}
