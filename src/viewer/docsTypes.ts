// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
export interface DocTreeNode {
  type: 'directory' | 'file';
  name: string;
  path: string;
  title?: string;
  description?: string;
  status?: string;
  nav_order?: number;
  layout?: 'overview';
  /** Brand id from the `icon` frontmatter field. */
  icon?: string;
  /** ISO date string from `published` or `created` frontmatter. */
  published?: string;
  /** ISO date string from `updated` frontmatter. */
  updated?: string;
  /** Author name from `author` frontmatter. */
  author?: string;
  /** True when the page opts out of search indexing (`noindex: true`). */
  noindex?: boolean;
  children?: DocTreeNode[];
}
export interface DocsIndex {
  tree: DocTreeNode[];
  flat: Record<string, DocTreeNode>;
  generated: string;
}
