// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
/** Checks a packed tarball for imports and text that would tie the package to one application. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { init, parse } from 'es-module-lexer';
import ts from 'typescript';

const FORBIDDEN_IMPORT = /^(?:@\/|react-router-dom(?:\/|$))/;
const FORBIDDEN_TEXT = /stackweaver|ThemeContext/i;
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'] as const;

export type Manifest = Partial<Record<(typeof DEPENDENCY_FIELDS)[number], Record<string, string | undefined>>> & { exports?: Record<string, unknown> };

async function scriptImports(source: string): Promise<string[]> {
  await init();
  return parse(source)[0].flatMap(item => ('specifier' in item && typeof item.specifier === 'string' ? [item.specifier] : []));
}

function declarationImports(source: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) found.push(node.moduleSpecifier.text);
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) found.push(node.argument.literal.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('a.d.ts', source, ts.ScriptTarget.Latest));
  return found;
}

export async function checkFile(file: string, source: string): Promise<string[]> {
  const problems: string[] = [];
  const declaration = file.endsWith('.d.ts');
  if (!declaration && /\.(?:cjs|mjs|cts|mts|tsx?|jsx)$/.test(file)) problems.push(`${file}: only .js and .d.ts code may ship`);
  if (FORBIDDEN_TEXT.test(source)) problems.push(`${file}: names an application`);
  const imports = declaration ? declarationImports(source) : file.endsWith('.js') ? await scriptImports(source) : [];
  for (const name of imports) if (FORBIDDEN_IMPORT.test(name)) problems.push(`${file}: imports ${name}`);
  return problems;
}

export function checkManifest(manifest: Manifest): string[] {
  const problems: string[] = [];
  for (const field of DEPENDENCY_FIELDS) {
    if (manifest[field]?.['react-router-dom']) problems.push(`package.json: ${field} names react-router-dom`);
  }
  if (!manifest.peerDependencies?.react) problems.push('package.json: react must be a peer dependency');
  if (manifest.dependencies?.react ?? manifest.optionalDependencies?.react) problems.push('package.json: react may only be a peer dependency');
  return problems;
}

function files(directory: string): string[] {
  return readdirSync(directory).flatMap(name => { const path = join(directory, name); return statSync(path).isDirectory() ? files(path) : [path]; });
}

export async function checkPackage(tarball: string): Promise<string[]> {
  const directory = mkdtempSync(join(tmpdir(), 'vhcopress-guard-'));
  try {
    execFileSync('tar', ['-xzf', tarball, '-C', directory, '--no-same-owner']);
    const root = join(directory, 'package'), problems: string[] = [];
    const names = files(root).map(path => relative(root, path));
    for (const name of names) problems.push(...await checkFile(name, readFileSync(join(root, name), 'utf8')));
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Manifest;
    problems.push(...checkManifest(manifest));
    for (const entry of Object.values(manifest.exports ?? {})) {
      const targets = typeof entry === 'string' ? [entry] : Object.values(entry as Record<string, string>);
      for (const target of targets) if (!names.includes(target.replace(/^\.\//, ''))) problems.push(`package.json: exports a missing file ${target}`);
    }
    return problems;
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tarball = process.argv[2];
  if (!tarball) throw new Error('usage: package-guard.ts <tarball>');
  const problems = await checkPackage(tarball);
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exitCode = 1;
}
