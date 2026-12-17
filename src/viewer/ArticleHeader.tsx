// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { useState } from 'react';
import { Bot, Clipboard, FileText, History } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../renderer/Dialog.tsx';
import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

interface ArticleHeaderProps {
  content: string;
  description?: string;
  updated?: string;
  agentSetupPath?: string;
}

export function ArticleHeader({ content, description, updated, agentSetupPath }: ArticleHeaderProps) {
  const { Link } = useDocsEnvironment();
  const [copyStatus, setCopyStatus] = useState('');
  const date = updated ? new Date(updated) : undefined;
  const formattedDate = date && Number.isFinite(date.getTime()) ? dateFormat.format(date) : undefined;

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopyStatus('Markdown copied.');
    } catch {
      setCopyStatus('Copy failed. Open View as Markdown to select the source.');
    }
  };

  return (
    <div className="docs-article-header">
      {description && <p className="docs-article-summary">{description}</p>}
      <div className="docs-article-actions">
        {formattedDate && (
          <span className="docs-article-updated">
            <History aria-hidden />
            Last updated <time dateTime={updated}>{formattedDate}</time>
          </span>
        )}
        <button type="button" aria-label="Copy as Markdown" title="Copy as Markdown" onClick={() => { void copyMarkdown(); }}>
          <Clipboard aria-hidden />
          <span className="docs-article-action-label">Copy as Markdown</span>
        </button>
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" aria-label="View as Markdown" title="View as Markdown">
              <FileText aria-hidden />
              <span className="docs-article-action-label">View as Markdown</span>
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="max-w-[min(48rem,calc(100vw-2rem))]">
            <DialogTitle>Markdown source</DialogTitle>
            <pre tabIndex={0} className="max-h-[65vh] overflow-auto rounded-md border border-border bg-muted p-4 text-sm">
              <code>{content}</code>
            </pre>
          </DialogContent>
        </Dialog>
        {agentSetupPath && (
          <Link to={agentSetupPath} aria-label="Agent setup" title="Agent setup">
            <Bot aria-hidden />
            <span className="docs-article-action-label">Agent setup</span>
          </Link>
        )}
      </div>
      <span className={copyStatus ? 'docs-article-copy-status' : 'sr-only'} role="status">{copyStatus}</span>
    </div>
  );
}
