// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { DocsCollection } from '../src/viewer/docsCollection.ts';
import type { Brand } from '../src/renderer/brands.ts';

export const publicDocs: DocsCollection = { id: 'public', docsBase: '/docs', indexFile: '/docs-index.json', searchIndexFile: '/docs-search-index.json', title: 'Documentation', description: 'Guides and references.', redirectsFile: '/docs-redirects.json' };
export const notes: DocsCollection = { id: 'notes', docsBase: '/notes', indexFile: '/notes-index.json', searchIndexFile: '/notes-search-index.json', title: 'Notes', description: 'Private notes.', statusFilter: true, statusStorageKey: 'notes-hide-completed', sidebar: { icons: true, labels: 'names', sections: false }, brandLogos: 'all' };
export const brands: Brand[] = [
  { id: 'aws', name: 'AWS', aliases: [], light: '/aws.svg', usage: 'restricted' },
  { id: 'azure-devops', name: 'Azure DevOps', aliases: [], light: '/azure-devops.svg', usage: 'permitted' },
];
