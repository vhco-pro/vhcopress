// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { ReactNode } from 'react';
import { useDocsEnvironment } from './DocsEnvironment.tsx';
import type { DocFrontmatter } from './frontmatter.ts';

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  planned:       { bg: 'bg-blue-500/10',   text: 'text-blue-600 dark:text-blue-400',     border: 'border-blue-500/20' },
  'in-progress': { bg: 'bg-amber-500/10',  text: 'text-amber-600 dark:text-amber-400',   border: 'border-amber-500/20' },
  complete:      { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/20' },
  archived:      { bg: 'bg-slate-500/10',   text: 'text-slate-500 dark:text-slate-400',   border: 'border-slate-500/20' },
  abandoned:     { bg: 'bg-red-500/10',     text: 'text-red-600 dark:text-red-400',       border: 'border-red-500/20' },
  superseded:    { bg: 'bg-orange-500/10',  text: 'text-orange-600 dark:text-orange-400', border: 'border-orange-500/20' },
  draft:         { bg: 'bg-purple-500/10',  text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-500/20' },
  blocked:       { bg: 'bg-rose-500/10',    text: 'text-rose-600 dark:text-rose-400',     border: 'border-rose-500/20' },
  parked:        { bg: 'bg-zinc-500/10',    text: 'text-zinc-500 dark:text-zinc-400',     border: 'border-zinc-500/20' },
};

function getStatusStyle(status: string) {
  const key = status.toLowerCase().replace(/\s+/g, '-');
  return STATUS_STYLES[key] ?? { bg: 'bg-muted/60', text: 'text-muted-foreground', border: 'border-border/40' };
}

/** A table of a document's frontmatter, for hosts that show it. */
export function DocMetadata({ meta, docsBase }: { meta: DocFrontmatter; docsBase: string }) {
  const { Link } = useDocsEnvironment();
  if (!(meta.status || meta.priority || meta.created || meta.updated || meta.author || meta.issue || meta.goal || meta['superseded-by'])) return null;
  const s = meta.status ? getStatusStyle(String(meta.status)) : null;
  const statusLabel = meta.status ? String(meta.status).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : null;
  const desc = meta.status_description ? String(meta.status_description) : null;

  const priorityStyles: Record<string, string> = {
    high: 'text-red-600 dark:text-red-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-blue-600 dark:text-blue-400',
  };
  const priorityColor = meta.priority
    ? (priorityStyles[String(meta.priority).toLowerCase()] ?? 'text-muted-foreground')
    : '';

  const issueUrl = meta.issue ? String(meta.issue) : null;
  // Extract a short label from the URL (e.g. "org/repo#123" or just the URL)
  const issueLabel = issueUrl ? (() => {
    const ghMatch = /github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/.exec(issueUrl);
    if (ghMatch) return `${ghMatch[1]}#${ghMatch[2]}`;
    return issueUrl;
  })() : null;

  type MetaRow = { label: string; value: ReactNode };
  const rows: MetaRow[] = [];

  if (typeof meta['superseded-by'] === 'string' && meta['superseded-by']) {
    const rawPath = meta['superseded-by'];
    // Strip leading "docs/" prefix and ".md" extension to build the route
    const routePath = rawPath.replace(/^docs\//, '').replace(/\.md$/, '');
    const to = `${docsBase}/${routePath}`;
    // Display label: last path segment without extension
    const displayLabel = routePath.split('/').pop() ?? routePath;
    rows.push({
      label: 'Superseded By',
      value: (
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide uppercase border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700/40">
            Superseded
          </span>
          <Link to={to} className="text-primary underline hover:text-primary/80 font-mono text-xs">{displayLabel}</Link>
        </span>
      ),
    });
  }
  if (s && statusLabel) {
    rows.push({
      label: 'Status',
      value: (
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-semibold tracking-wide uppercase border ${s.bg} ${s.text} ${s.border}`}>
            {statusLabel}
          </span>
          {desc && <span className="text-muted-foreground">{desc}</span>}
        </div>
      ),
    });
  }
  if (meta.priority) {
    rows.push({
      label: 'Priority',
      value: <span className={`font-medium ${priorityColor}`}>{String(meta.priority).charAt(0).toUpperCase() + String(meta.priority).slice(1)}</span>,
    });
  }
  if (meta.author) {
    rows.push({ label: 'Author', value: <span className="text-foreground/80">{String(meta.author)}</span> });
  }
  if (issueUrl && issueLabel) {
    rows.push({
      label: 'Issue',
      value: /^https?:\/\//.test(issueUrl) ? <a href={issueUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline">{issueLabel}</a> : issueLabel,
    });
  }
  if (meta.goal) {
    rows.push({ label: 'Goal', value: <span className="text-foreground/80">{String(meta.goal)}</span> });
  }
  if (meta.created) {
    rows.push({ label: 'Created', value: <span className="text-foreground/70">{String(meta.created)}</span> });
  }
  if (meta.updated) {
    rows.push({ label: 'Updated', value: <span className="text-foreground/70">{String(meta.updated)}</span> });
  }

  return (
    <div className="mb-6 not-prose rounded-md border border-border/40 overflow-hidden text-sm">
      <table className="w-full">
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.label} className={i % 2 === 0 ? 'bg-muted/20' : ''}>
              <td className="px-3 py-1.5 text-xs font-medium text-muted-foreground w-24 align-middle">{row.label}</td>
              <td className="px-3 py-1.5 align-middle">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
