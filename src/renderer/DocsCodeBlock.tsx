// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

export interface DocsCodeBlockProps {
  language?: string;
  copied?: boolean;
  onCopy?: () => void | Promise<void>;
  showCopyLabel?: boolean;
  children: ReactNode;
}

interface DocsCodeCopyButtonProps extends Pick<DocsCodeBlockProps, 'copied' | 'onCopy' | 'showCopyLabel'> {
  label: string;
  className: string;
}

export function DocsCodeCopyButton({ label, className, copied = false, onCopy, showCopyLabel = false }: DocsCodeCopyButtonProps) {
  const text = copied ? 'Copied' : label;
  const Icon = copied ? Check : Copy;
  return (
    <button type="button" className={className} title={text} data-copy-code onClick={() => { void onCopy?.(); }}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className={showCopyLabel ? undefined : 'docs-code-copy-label-hidden'} aria-live="polite">{text}</span>
    </button>
  );
}

/** Docs-owned presentation. Hosts supply highlighting, copy behavior and theme. */
export function DocsCodeBlock({ language, copied, onCopy, showCopyLabel, children }: DocsCodeBlockProps) {
  return (
    <div className="shiki-wrapper docs-code-block" data-language={language}>
      <div className="docs-code-header">
        {language ? (
          <span className="docs-code-language">{language}</span>
        ) : (
          <span className="docs-code-dots" aria-hidden="true"><span /><span /><span /></span>
        )}
        <DocsCodeCopyButton label="Copy code" className="docs-code-copy" copied={copied} onCopy={onCopy} showCopyLabel={showCopyLabel} />
      </div>
      {children}
    </div>
  );
}
