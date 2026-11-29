// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { useDocsEnvironment } from './DocsEnvironment.tsx';
import { Children, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { getLanguageIcon } from './fileTypeIcons.ts';
import { DocsCodeBlock } from './DocsCodeBlock.tsx';

interface CodeGroupProps {
  children: ReactNode;
  /** Language labels for each tab */
  languages?: string[];
  /** Default active tab index */
  defaultTab?: number;
}

/**
 * CodeGroup - Renders tabbed code blocks
 *
 * Usage in markdown (via custom component):
 * <CodeGroup languages={['kubernetes', 'docker-compose']}>
 *   <pre><code className="language-kubernetes">...</code></pre>
 *   <pre><code className="language-docker-compose">...</code></pre>
 * </CodeGroup>
 */
export function CodeGroup({ children, languages, defaultTab = 0 }: CodeGroupProps) {
  const { staticRender, theme, fileIcons, assetUrl } = useDocsEnvironment();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [highlightedBlocks, setHighlightedBlocks] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  // Extract code blocks from children (expects <code className="language-...">...</code> nodes).
  // Memoized so the array identity is stable across renders - otherwise the
  // `activeCodeText` useMemo below depends on a value recreated every render and
  // its manual memoization can't be preserved (react-hooks/preserve-manual-memoization).
  const codeBlocks = useMemo(() => Children.toArray(children).filter((child: ReactNode) => {
    if (typeof child === 'object' && child !== null && 'props' in child) {
      const className = (child as { props?: { className?: string | string[] } }).props?.className;
      const classNameStr = Array.isArray(className) ? className.join(' ') : className;
      return typeof classNameStr === 'string' && classNameStr.includes('language-');
    }
    return false;
  }), [children]);

  // Extract language from className (e.g., "language-kubernetes" -> "kubernetes")
  const getLanguage = (index: number): string => {
    const block = codeBlocks[index] as { props?: { className?: string } };
    const className = block?.props?.className || '';
    const match = className.match(/language-([A-Za-z0-9_-]+)/);
    const lang = match?.[1] ?? 'text';
    // Map common aliases to Shiki languages
    return lang === 'env' ? 'dotenv' : lang;
  };

  const getLabel = (index: number): string => {
    const lang = getLanguage(index);
    return (languages?.[index] || lang || 'text').trim();
  };

  const getCode = (index: number): string => {
    const children = (codeBlocks[index] as { props?: { children?: ReactNode } } | undefined)?.props?.children;
    return typeof children === 'string' || typeof children === 'number' ? String(children) : '';
  };
  // Keyed by everything that decides the markup, so a theme or content change never shows stale code.
  const blocks = codeBlocks.map((_, index) => ({ code: getCode(index), lang: getLanguage(index) }));
  const wanted = JSON.stringify(blocks);
  const blockKey = (code: string, lang: string) => `${theme}\n${lang}\n${code}`;

  useEffect(() => {
    if (staticRender) return;
    let current = true;
    void (async () => {
      for (const { code, lang } of JSON.parse(wanted) as { code: string; lang: string }[]) {
        if (!code.trim()) continue;
        try {
          const { codeToHtml } = await import('./highlighter.ts');
          const html = await codeToHtml(code, { lang: lang === 'text' ? 'plaintext' : lang, theme: theme === 'dark' ? 'github-dark' : 'github-light' });
          if (!current) return;
          setHighlightedBlocks(prev => ({ ...prev, [`${theme}\n${lang}\n${code}`]: html }));
        } catch {
          // The block keeps showing its plain text.
        }
      }
    })();
    return () => { current = false; };
  }, [wanted, theme, staticRender]);

  const activeCodeText = getCode(activeTab).trim();

  if (staticRender) return <div className="docs-static-code-group">{codeBlocks.map((_, index) => <section key={index}><p className="docs-code-language">{getLabel(index)}</p><pre><code>{getCode(index)}</code></pre></section>)}</div>;

  if (codeBlocks.length === 0) {
    return <>{children}</>;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCodeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  if (codeBlocks.length === 1) {
    // A single block needs no tabs: it is an ordinary code frame, header included, so it
    // matches every other block in each style and tone.
    const html = highlightedBlocks[blockKey(getCode(0), getLanguage(0))];
    return (
      <DocsCodeBlock language={getLabel(0)} copied={copied} onCopy={handleCopy}>
        {html ? (
          <div className="docs-code-scroll" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className="docs-code-scroll" tabIndex={0}>
            <pre className="docs-code-fallback"><code>{activeCodeText}</code></pre>
          </div>
        )}
      </DocsCodeBlock>
    );
  }

  return (
    <div className="docs-code-group my-4 min-w-0 max-w-full">
      {/* Tab header - plain HTML. Frame colours come
          from the code frame tokens in code-blocks.css, so a group matches a single block. */}
      <div className="docs-code-group-head flex min-w-0 items-center justify-between gap-2 px-2 py-1">
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto" role="tablist">
          {codeBlocks.map((_, index) => {
            const displayLang = getLabel(index);
            const iconPath = getLanguageIcon(fileIcons, displayLang) ?? getLanguageIcon(fileIcons, getLanguage(index));
            const isActive = activeTab === index;
            return (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(index)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-medium transition-colors ${
                  isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {iconPath ? (
                  <img
                    src={assetUrl(iconPath)}
                    alt=""
                    aria-hidden
                    className="h-3.5! w-3.5! my-0! rounded-none! opacity-90"
                    loading="lazy"
                  />
                ) : null}
                <span>{displayLang}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => { void handleCopy(); }}
          className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      {/* Content panes */}
      {codeBlocks.map((_, index) => {
        if (index !== activeTab) return null;
        const html = highlightedBlocks[blockKey(getCode(index), getLanguage(index))];
        return (
          <div
            key={index}
            role="tabpanel"
            className="docs-code-group-body"
          >
            {html ? (
              <div
                className="overflow-auto"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <pre className="docs-code-fallback overflow-auto"><code>{getCode(index)}</code></pre>
            )}
          </div>
        );
      })}
    </div>
  );
}
