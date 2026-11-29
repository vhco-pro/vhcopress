// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

/** The id the renderer gives a heading, so the search index can link to it. */
export function headingId(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

/** The file name of a built GitHub snippet. */
export function snippetHash(url: string): string {
  let hash = 0;
  for (let i = 0; i < url.length; i++) hash = ((hash << 5) - hash + url.charCodeAt(i)) | 0;
  return Math.abs(hash).toString(36);
}

/** A GitHub file link, with an optional line range. */
export const GITHUB_SNIPPET = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+?)(?:#L(\d+)(?:-L(\d+))?)?$/;

/** Frontmatter, optionally after a leading comment. */
export const FRONTMATTER = /^(?:\s*<!--[\s\S]*?-->\s*)?---[^\S\n]*\r?\n([\s\S]*?)\r?\n---[^\S\n]*(?:\r?\n|$)/;
