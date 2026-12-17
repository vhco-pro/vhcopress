// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';

import type { DocTreeNode, DocsIndex } from './docsTypes.ts';
import type { SeoSiteConfig } from '../seo/index.ts';
export type { DocTreeNode, DocsIndex } from './docsTypes.ts';
/** How a collection's sidebar presents its entries. */
export interface DocsSidebarOptions {
  /** File, folder and brand icons beside entries. */
  icons: boolean;
  /** `titles` shows each page's and section's title; `names` shows the file and folder names. */
  labels: 'titles' | 'names';
  /** Top-level folders become section labels with their contents listed beneath, instead of collapsible folders. */
  sections: boolean;
}
/**
 * Which brand logos a collection shows: `permitted` only the brands whose owners'
 * published policies allow it, `all` every logo (for a private collection), `none` no logos.
 */
export type BrandLogoPolicy = 'permitted' | 'all' | 'none';
export interface DocsCollection {
  id: string;
  docsBase: string;
  indexFile: string;
  searchIndexFile: string;
  title: string;
  description: string;
  statusFilter?: boolean;
  statusStorageKey?: string;
  /** Sidebar presentation; unset options take the public defaults of `sidebarOptions`. */
  sidebar?: Partial<DocsSidebarOptions>;
  /** Defaults to `permitted`, the only safe choice for a public site. */
  brandLogos?: BrandLogoPolicy;
  /** Renders raw HTML, code explorers and snippets. Only for content the host reviewed and bundled. */
  trustedHtml?: boolean;
  /** Shows each page's frontmatter as a table. */
  showMetadata?: boolean;
  /** Shows date and Markdown actions on articles. Agent setup links to an optional host guide. */
  articleHeader?: { agentSetupPath?: string };
  /** Map of old to new page paths; `<docsBase>-redirects.json` by default. */
  redirectsFile?: string;
  /** Optional SEO configuration; enables client-side head sync on SPA route transitions. */
  seo?: SeoSiteConfig;
}
/** Defaults suit a public site: a text-only sidebar of page titles grouped under section labels. */
export function sidebarOptions(collection: DocsCollection): DocsSidebarOptions {
  return { icons: false, labels: 'titles', sections: true, ...collection.sidebar };
}
export function useDocsIndex(collection: DocsCollection) {
  const { assetUrl } = useDocsEnvironment();
  return useQuery<DocsIndex>({
    queryKey: ['docs-index', collection.id, collection.docsBase, collection.indexFile],
    queryFn: async ({ signal }) => {
      const response = await fetch(assetUrl(collection.indexFile), { signal });
      if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error('Unable to load documentation');
      const data = await response.json() as DocsIndex;
      if (!Array.isArray(data.tree) || !data.flat) throw new Error('Invalid documentation index');
      return data;
    },
    staleTime: 60_000,
  });
}
/** The part of a path below the collection, without slashes around it. */
export function pathInCollection(docsBase: string, pathname: string): string {
  const rest = pathname === docsBase || pathname.startsWith(`${docsBase}/`) ? pathname.slice(docsBase.length) : pathname;
  return rest.replace(/^\/|\/$/g, '');
}
export const docLabel = (node: DocTreeNode): string => {
  const fallback = node.name.replace(/\.md$/i, '').replace(/[-_]/g, ' ');
  if (node.title && node.title !== 'README' && node.title !== fallback) return node.title;
  return fallback.replace(/\b\w/g, c => c.toUpperCase()).replace(/\bApi\b/g, 'API');
};
export function docUrl(base: string, path: string): string {
  const clean=path.replace(/(?:^|\/)README\.md$/i,'').replace(/\.md$/i,'');
  return `${base}${clean?'/'+clean:''}`;
}
export function findDirectory(nodes: DocTreeNode[], path: string): DocTreeNode | undefined {
  for (const node of nodes) {
    if (node.type !== 'directory') continue;
    if (node.path === path) return node;
    const found = findDirectory(node.children ?? [], path);
    if (found) return found;
  }
}
export function filterCompleted(nodes: DocTreeNode[]): DocTreeNode[] {
  return nodes.flatMap(node => {
    if (node.type === 'file') return node.status === 'complete' ? [] : [node];
    const children = filterCompleted(node.children ?? []);
    return children.length ? [{ ...node, children }] : [];
  });
}
const countFiles = (node: DocTreeNode): number => node.type === 'file' ? 1 : (node.children ?? []).reduce((sum, child) => sum + countFiles(child), 0);
export function homepageEntries(index: DocsIndex, folder = '', hideCompleted = false) {
  const all = folder ? findDirectory(index.tree, folder)?.children ?? [] : index.tree;
  const nodes = hideCompleted ? filterCompleted(all) : all;
  const folders = nodes.filter(n => n.type === 'directory').map(node => {
    const overview = index.flat[`${node.path}/README.md`] ?? index.flat[`${node.path}/readme.md`];
    return {
      ...node, title: overview?.title && overview.title !== 'README' ? overview.title : docLabel(node),
      description: overview?.description || `Explore the ${docLabel(node).toLowerCase()} documentation.`,
      count: countFiles(node), links: (node.children ?? []).filter(n => !/^readme\.md$/i.test(n.name)).slice(0, 2).map(n => n.type === 'directory' ? { ...n, title: index.flat[`${n.path}/README.md`]?.title ?? docLabel(n) } : n),
    };
  });
  return { folders, files: nodes.filter(n => n.type === 'file' && !/^readme\.md$/i.test(n.name)) };
}

const FILTER_EVENT = 'docs-filter-change';
function subscribeFilter(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener(FILTER_EVENT, listener);
  return () => { window.removeEventListener('storage', listener); window.removeEventListener(FILTER_EVENT, listener); };
}
/** The sidebar and homepage share a collection's persisted filter, including same-tab updates. */
export function useCompletedFilter(collection: DocsCollection): [boolean, (value: boolean) => void] {
  const key = collection.statusStorageKey ?? `${collection.id}-hide-completed`;
  const value = useSyncExternalStore(subscribeFilter, () => {
    try { return !!collection.statusFilter && localStorage.getItem(key) === 'true'; } catch { return false; }
  }, () => false);
  return [value, next => {
    try { localStorage.setItem(key, String(next)); } catch { return; }
    window.dispatchEvent(new Event(FILTER_EVENT));
  }];
}
