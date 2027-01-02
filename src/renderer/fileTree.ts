// Copyright 2027 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { hasFileExtension } from './fileTypeIcons.ts';

export interface FileTreeEntry {
  /** As typed, without the closing slash of a folder. */
  name: string;
  folder: boolean;
  comment?: string;
  children: FileTreeEntry[];
}

interface Line { column: number; name: string; comment?: string }

const CONNECTOR = /^([\s│|]*)(?:[├└╰][─-]{1,3}|\|--|`--|\+--|\\--)\s*(\S.*)$/;
const SPACER = /^[\s│|]*$/;
/** The closing line of the tree command, such as `3 directories, 5 files`. */
const TREE_TOTAL = /^\d+ director(?:y|ies)(?:, \d+ files?)?$/;

/** The comment starts after two spaces, or at a comment or arrow mark after one. */
function splitComment(text: string): Pick<Line, 'name' | 'comment'> {
  // One pass over the gaps: a single expression for the whole line can take quadratic time on a long gap.
  for (const gap of text.matchAll(/\s+/g)) {
    const rest = text.slice(gap.index + gap[0].length);
    const mark = /^(?:#|\/\/|←|<-)\s+/.exec(rest)?.[0];
    if (gap[0].length > 1 || mark) return { name: text.slice(0, gap.index), comment: rest.slice(mark?.length ?? 0) || undefined };
  }
  return { name: text };
}

function nest(lines: Line[]): FileTreeEntry[] {
  const roots: FileTreeEntry[] = [];
  const open: { column: number; entry: FileTreeEntry }[] = [];
  for (const { column, name, comment } of lines) {
    const slash = name.endsWith('/') && name.length > 1;
    const entry: FileTreeEntry = { name: slash ? name.slice(0, -1) : name, folder: slash, comment, children: [] };
    while (open.length && (open.at(-1)?.column ?? 0) >= column) open.pop();
    const parent = open.at(-1)?.entry;
    if (parent) { parent.children.push(entry); parent.folder = true; } else roots.push(entry);
    open.push({ column, entry });
  }
  return roots;
}

/** Whether the names of an unlabelled fence are files and folders, rather than addresses, jobs or prose. */
function looksLikeFiles(lines: Line[], hasConnectors: boolean): boolean {
  const names = lines.map(line => line.name);
  // Spaces make prose, an equals sign a setting, and braces, a colon or an address below the first line a route.
  if (names.some(name => /[\s{}=]|[:;]$|(?:^|\/):\w/.test(name))) return false;
  if (names.slice(1).some(name => name.startsWith('/'))) return false;
  if (!names.some(name => name.endsWith('/') || hasFileExtension(name))) return false;
  // An absolute path may be an address as well, so it has to hold a file.
  if (names[0]?.startsWith('/') && !names.some(hasFileExtension)) return false;
  return lines.every((line, index) => {
    const isParent = (lines[index + 1]?.column ?? -1) > line.column;
    // A file holds nothing: what hangs below `ci.yml` are its jobs, while `example.com` may be a folder.
    // Indentation alone needs every slash.
    return !isParent || line.name.endsWith('/') || (hasConnectors && !hasFileExtension(line.name));
  });
}

/**
 * Reads an ASCII tree, or returns null when the text is not clearly one. `labelled` is true for a
 * `tree` fence, where only the shape counts; any other fence has to hold the names of files too.
 */
export function parseFileTree(text: string, labelled: boolean): FileTreeEntry[] | null {
  const source = text.replace(/\u00a0/g, ' ').replace(/\t/g, '    ').split('\n')
    .filter(line => !SPACER.test(line) && !TREE_TOTAL.test(line.trim()));
  const matches = source.map(line => CONNECTOR.exec(line));
  const connectors = matches.filter(Boolean).length;
  // Beside connectors, only the first line may stand without one.
  if (source.length < 2 || (connectors && matches.slice(1).some(match => !match))) return null;
  const lines = source.map((line, index): Line => {
    const match = matches[index];
    // A first line beside connectors is the root, however far it is indented.
    const column = match ? (match[1] ?? '').length + 1 : connectors ? 0 : line.length - line.trimStart().length;
    return { column, ...splitComment((match?.[2] ?? line).trim()) };
  });
  const entries = nest(lines);
  if (labelled) return entries;
  if (!connectors && entries.length !== 1) return null;
  return looksLikeFiles(lines, connectors > 0) ? entries : null;
}
