// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { cn } from './cn.ts';
import { DocsCodeBlock } from './DocsCodeBlock.tsx';
import { useDocsEnvironment, type DocsTheme } from './DocsEnvironment.tsx';
import { FileTree } from './FileTree.tsx';
import { parseFileTree } from './fileTree.ts';
import { JsonSyntaxHighlighter } from './JsonSyntaxHighlighter.tsx';
import { MermaidDiagram } from './MermaidDiagram.tsx';
import { isRecord, type ReactElementLike } from './nodes.ts';
import { useMountEffect } from './useMountEffect.ts';

interface MarkdownPreProps {
  children?: ReactNode;
  [key: string]: unknown;
}

// Generate hash for code block (simple hash function)
function hashCode(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

export interface HighlightRequestData { key: string; code: string; lang: string; theme: DocsTheme }

export interface CodeRenderState {
  highlightedCode: Record<string, string>;
  copiedCodeId: string | null;
  setCopiedCodeId: (value: string | null) => void;
  enableMermaid: boolean;
  requestHighlight: (request: HighlightRequestData) => void;
}

export const CodeRenderContext = createContext<CodeRenderState | null>(null);

function HighlightRequest({ cacheKey, code, lang, target }: { cacheKey: string; code: string; lang: string; target: RefObject<HTMLDivElement | null> }) {
  const state = useContext(CodeRenderContext);
  if (!state) throw new Error('Highlight requests require MarkdownRenderer');
  const { staticRender, theme } = useDocsEnvironment();
  const [nearViewport, setNearViewport] = useState(false);
  const { highlightedCode, requestHighlight } = state;

  useMountEffect(() => {
    const element = target.current;
    if (staticRender || !element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      const entry = entries.at(-1);
      setNearViewport(!!entry?.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0);
    }, { rootMargin: '200px 0px', threshold: [0, 0.001] });
    observer.observe(element);
    return () => observer.disconnect();
  });

  // The formatter follows changing code and cache/theme resets, not just mount.
  useEffect(() => {
    if (nearViewport && code && !highlightedCode[cacheKey]) requestHighlight({ key: cacheKey, code, lang, theme });
  }, [nearViewport, cacheKey, code, lang, theme, highlightedCode, requestHighlight]);
  return null;
}

// Only code blocks subscribe to asynchronous highlighting and copy feedback.
export function MarkdownPre({ children, ...props }: MarkdownPreProps) {
  const state = useContext(CodeRenderContext);
  if (!state) throw new Error('Code blocks require MarkdownRenderer');
  const { theme, codeBlocks, fileTrees } = useDocsEnvironment();
  const { highlightedCode, copiedCodeId, setCopiedCodeId, enableMermaid } = state;
  const scrollPane = useRef<HTMLDivElement>(null);
  // ReactMarkdown wraps code blocks as <pre><code>...</code></pre>
  // Extract code text and language to look up highlighted version
  // children can be a single React element (code) or an array

  // Handle single child (most common case)
  let child: ReactNode = children;
  if (Array.isArray(children) && children.length === 1) {
    child = children[0] as ReactNode;
  }

  // Helper to check if node is a React element-like object
  const isReactElement = (node: ReactNode): boolean => {
    return typeof node === 'object' && node !== null;
  };

  if (isReactElement(child)) {
    const childElement = child as unknown as ReactElementLike;
    // If child is already a shiki-wrapper div, return it directly (no pre wrapper)
    const childType = typeof childElement.type === 'string' ? childElement.type :
                     (typeof childElement.type === 'object' && childElement.type !== null && 'name' in childElement.type ? childElement.type.name : '');
    const childClassName = typeof childElement.props?.className === 'string' ? childElement.props.className : '';

    if (childType === 'div' && childClassName.includes('shiki-wrapper')) {
      return child;
    }

    // Check if child is a code element (single child or array element)
    // child.type could be the string 'code' or the React component function
    const isCodeElement = childType === 'code' ||
      (typeof childElement.type === 'function' && childElement.type.name === 'code') ||
      childClassName.includes('language-') ||
      (isRecord(childElement.props?.node) && childElement.props.node.tagName === 'code');

    if (isCodeElement) {
      // Extract code text from children
      const extractCodeText = (node: ReactNode): string => {
        if (typeof node === 'string') {
          return node;
        }
        if (Array.isArray(node)) {
          return node.map(extractCodeText).join('');
        }
        if (typeof node === 'object' && node !== null && 'props' in node) {
          const nodeProps = node.props as { children?: ReactNode };
          return extractCodeText(nodeProps.children || '');
        }
        // Handle primitive types safely - avoid String() on objects
        if (node == null) {
          return '';
        }
        return typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean'
          ? String(node)
          : '';
      };

      const codeText = extractCodeText(childElement.props?.children);
      const codeTextTrimmed = codeText.trim();

      // Extract language from className
      const className = typeof childElement.props?.className === 'string' ? childElement.props.className :
                       Array.isArray(childElement.props?.className) ? childElement.props.className.join(' ') :
                       String(childElement.props?.className || '');
      let lang = className.replace('language-', '').split(' ')[0] || 'text';
      // Map common language aliases to Shiki language identifiers
      if (lang === 'env') {
        lang = 'dotenv';
      }

      // For Mermaid, render diagram (do not use Shiki)
      if (lang === 'mermaid' && enableMermaid) {
        return <MermaidDiagram code={codeTextTrimmed} />;
      }

      // A folder structure: labelled as a tree, or plain text that is clearly one. Anything else stays code.
      const labelledTree = lang === 'tree' || lang === 'filetree';
      const fileTree = labelledTree || lang === 'text' ? parseFileTree(codeText, labelledTree) : null;
      if (fileTree) {
        // Markdown ends the text of every fence with a line break that the author did not type.
        const original = codeText.replace(/\n$/, '');
        const codeId = `tree-${hashCode(original)}`;
        const handleCopy = async () => {
          try {
            await navigator.clipboard.writeText(original);
            setCopiedCodeId(codeId);
            setTimeout(() => setCopiedCodeId(null), 2000);
          } catch (err) {
            console.error('Failed to copy code:', err);
          }
        };
        const classes = className.split(/\s+/);
        const style = classes.includes('language-tree-quiet') ? 'quiet' : classes.includes('language-tree-explorer') ? 'explorer' : fileTrees?.style ?? 'explorer';
        // The key gives another structure in the same place open folders of its own.
        return <FileTree key={`${style} ${original}`} entries={fileTree} style={style} copied={copiedCodeId === codeId} onCopy={handleCopy} showCopyLabel={codeBlocks?.showCopyLabel} />;
      }

      // Display language label (use original lang before mapping for display)
      const displayLang = lang === 'dotenv' ? 'env' : lang;

      // For JSON/JSONC, use our existing JsonSyntaxHighlighter instead of Shiki
      if (lang === 'json' || lang === 'jsonc') {
        const codeId = `code-json-${hashCode(`${lang}-${codeTextTrimmed}`)}`;
        const handleCopy = async () => {
          try {
            await navigator.clipboard.writeText(codeTextTrimmed);
            setCopiedCodeId(codeId);
            setTimeout(() => setCopiedCodeId(null), 2000);
          } catch (err) {
            console.error('Failed to copy code:', err);
          }
        };

        return (
          <DocsCodeBlock language={displayLang} copied={copiedCodeId === codeId} onCopy={handleCopy} showCopyLabel={codeBlocks?.showCopyLabel}>
            <JsonSyntaxHighlighter
              json={codeTextTrimmed}
              maxHeight="none"
              className="docs-code-json border-0 bg-transparent"
              stringColor="green"
            />
          </DocsCodeBlock>
        );
      }

      // For other languages, use Shiki
      // Ordinary fences pass the same whitespace to plain text and Shiki.
      const plainChildren = childElement.props?.children;
      const displayCode = typeof plainChildren === 'string' ? plainChildren : codeTextTrimmed;
      const codeHash = hashCode(`${lang}-${displayCode}`);
      // Colours differ per theme, so each theme has its own cached markup.
      const cacheKey = `${theme}-${codeHash}`;
      const html = highlightedCode[cacheKey];

      const codeId = `code-${codeHash}`;
      const handleCopy = async () => {
        try {
          await navigator.clipboard.writeText(codeTextTrimmed);
          setCopiedCodeId(codeId);
          setTimeout(() => setCopiedCodeId(null), 2000);
        } catch (err) {
          console.error('Failed to copy code:', err);
        }
      };

      // Only a code child of pre is a block. Inline code never enters
      // this path, including when react-markdown omits the inline prop.
      const codeProps = { ...childElement.props };
      delete codeProps.node;
      return (
        <DocsCodeBlock language={lang === 'text' ? '' : displayLang} copied={copiedCodeId === codeId} onCopy={handleCopy} showCopyLabel={codeBlocks?.showCopyLabel}>
          <div ref={scrollPane} className="docs-code-scroll" tabIndex={0}>
            {html ? (
              <div dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <>
                <HighlightRequest cacheKey={cacheKey} code={displayCode} lang={lang} target={scrollPane} />
                <pre {...props} className={cn(typeof props.className === 'string' ? props.className : undefined, 'docs-code-fallback')}>
                  <code {...codeProps} className={`language-${lang} ${className}`}>{plainChildren}</code>
                </pre>
              </>
            )}
          </div>
        </DocsCodeBlock>
      );
    }
  }

  // Regular pre (not a code block with shiki) - render normally
  return <pre {...props}>{children}</pre>;
}
