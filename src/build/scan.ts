// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { IMAGE, posix } from './files.ts';

export interface SourceFile { relativePath: string; fullPath: string }
export type IncludeFilter = (path: string, kind: 'file' | 'directory') => boolean;
export interface ScanOptions { root: string; filter?: IncludeFilter; publishedAssets?: readonly string[]; htmlPages?: boolean }

/** Walks the content root. Links are not followed. Only Markdown passes the file filter; an excluded folder excludes everything in it. */
export function scan({ root, filter = () => true, publishedAssets = [], htmlPages = false }: ScanOptions): { pages: SourceFile[]; assets: SourceFile[] } {
  const pages: SourceFile[] = [], assets: SourceFile[] = [];
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name), relativePath = posix(relative(root, fullPath));
      if (entry.isDirectory()) {
        if (filter(relativePath, 'directory')) walk(fullPath);
      } else if (entry.isFile()) {
        if (/\.md$/.test(entry.name) || (htmlPages && /\.html$/i.test(entry.name))) {
          if (filter(relativePath, 'file')) pages.push({ relativePath, fullPath });
        } else if (IMAGE.test(entry.name) || publishedAssets.includes(relativePath)) assets.push({ relativePath, fullPath });
      }
    }
  };
  if (!existsSync(root)) throw new Error(`The content root ${root} does not exist`);
  walk(root);
  for (const asset of publishedAssets) if (!assets.some(file => file.relativePath === asset)) throw new Error(`The published asset ${asset} does not exist or is excluded`);
  return { pages, assets };
}
