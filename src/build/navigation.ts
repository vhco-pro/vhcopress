// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { basename } from 'node:path';
import type { DocTreeNode } from '../viewer/docsTypes.ts';
import type { Page } from './pages.ts';

function order(value: unknown): number | undefined {
  const number = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
  return Number.isFinite(number) ? number : undefined;
}

function isoDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(trimmed)) return trimmed;
  }
  return undefined;
}

function fileNode({ relativePath, title, description, metadata }: Page): DocTreeNode {
  const { status, layout, icon, author, noindex } = metadata, navOrder = order(metadata.nav_order);
  const published = isoDate(metadata.published) ?? isoDate(metadata.created);
  const updated = isoDate(metadata.updated);
  return {
    type: 'file', name: basename(relativePath), path: relativePath, title, description,
    ...(typeof status === 'string' && status ? { status } : {}),
    ...(layout === 'overview' ? { layout } : {}),
    ...(navOrder !== undefined ? { nav_order: navOrder } : {}),
    ...(typeof icon === 'string' && icon ? { icon } : {}),
    ...(published ? { published } : {}),
    ...(updated ? { updated } : {}),
    ...(typeof author === 'string' && author.trim() ? { author: author.trim() } : {}),
    ...(noindex === true ? { noindex: true } : {}),
  };
}

/** The navigation tree and the pages by path. The root README is in the second only. */
export function buildTree(pages: Page[]): { tree: DocTreeNode[]; flat: Record<string, DocTreeNode> } {
  const flat = Object.fromEntries(pages.map(page => [page.relativePath, fileNode(page)]));
  const tree: DocTreeNode[] = [];
  const directories = new Map<string, DocTreeNode[]>([['', tree]]);
  const childrenOf = (path: string): DocTreeNode[] => {
    const known = directories.get(path);
    if (known) return known;
    const slash = path.lastIndexOf('/');
    const children: DocTreeNode[] = [];
    const overview = flat[`${path}/README.md`] ?? flat[`${path}/readme.md`];
    childrenOf(slash < 0 ? '' : path.slice(0, slash)).push({
      type: 'directory', name: path.slice(slash + 1), path, children,
      ...(overview?.nav_order !== undefined ? { nav_order: overview.nav_order } : {}),
      ...(overview?.icon ? { icon: overview.icon } : {}),
    });
    directories.set(path, children);
    return children;
  };
  for (const [path, node] of Object.entries(flat)) {
    if (path === 'README.md') continue;
    const slash = path.lastIndexOf('/');
    childrenOf(slash < 0 ? '' : path.slice(0, slash)).push({ ...node });
  }
  // Directories first; a source priority precedes the alphabet within each group.
  for (const nodes of directories.values()) nodes.sort((a, b) => (a.type !== b.type ? (a.type === 'directory' ? -1 : 1) : compareOrder(a, b) || a.name.localeCompare(b.name)));
  return { tree, flat };
}

function compareOrder(a: DocTreeNode, b: DocTreeNode): number {
  const left = a.nav_order ?? Infinity, right = b.nav_order ?? Infinity;
  return left === right ? 0 : left - right;
}
