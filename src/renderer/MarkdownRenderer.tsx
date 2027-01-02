// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { Children, isValidElement, useCallback, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import ReactMarkdown, { type Options as MarkdownOptions } from 'react-markdown';
import type { Root } from 'hast';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { BrandIcon } from './BrandIcon.tsx';
import { brandById, brandForHeading, type BrandPolicy } from './brands.ts';
import { CalloutBox } from './CalloutBox.tsx';
import { parseCallout } from './callouts.ts';
import { cn } from './cn.ts';
import { CodeGroup } from './CodeGroup.tsx';
import { Dialog, DialogContent, DialogTitle } from './Dialog.tsx';
import { codeExplorerToHast, codeGroupItems, codeGroupToHast, codeSnippetToHast, remarkDirectives, remarkFileTreeStyle } from './directives.ts';
import { DocImage } from './DocImage.tsx';
import { DocMetadata } from './DocMetadata.tsx';
import { useDocsEnvironment } from './DocsEnvironment.tsx';
import { parseFrontmatter } from './frontmatter.ts';
import { CodeRenderContext, MarkdownPre, type CodeRenderState, type HighlightRequestData } from './MarkdownCode.tsx';
import type { ReactElementLike } from './nodes.ts';
import { headingId } from '../shared.ts';
import { glassSurface } from './surfaces.ts';

// Types for ReactMarkdown components
interface MarkdownHeadingProps {
  children?: ReactNode;
  id?: string;
  [key: string]: unknown;
}

interface MarkdownCodeProps {
  className?: string;
  children?: ReactNode;
  node?: unknown;
  [key: string]: unknown;
}

interface MarkdownLinkProps {
  href?: string;
  children?: ReactNode;
  [key: string]: unknown;
}

interface MarkdownBlockProps {
  className?: string;
  children?: ReactNode;
  [key: string]: unknown;
}

interface MarkdownImageProps {
  src?: string;
  alt?: string;
  title?: string;
  [key: string]: unknown;
}

export interface MarkdownRendererProps {
  content: string;
  className?: string;
  // Generated overviews own the page title; authored context retains its other headings.
  hideTitle?: boolean;
  /** Article controls inserted after the opening title, before the document body. */
  afterTitle?: ReactNode;
  enableCallouts?: boolean;
  enableCodeGroups?: boolean;
  enableMermaid?: boolean;
  // For internal link resolution (used in docs viewer)
  docPath?: string;
  // Base path for docs routes (for example '/docs')
  docsBase?: string;
  // Whether the current page loaded a directory README (affects relative link resolution)
  isDirectoryPage?: boolean;
  // Custom link handler (optional, for non-docs contexts)
  onLinkClick?: (href: string) => void;
  // Which brand logos headings may show; a public page keeps the default.
  brandLogos?: BrandPolicy;
  // Shows the document's frontmatter as a table above it.
  showMetadata?: boolean;
  // Keeps raw HTML unsanitized. Only for reviewed content the host bundles; content a user
  // or a repository supplies must leave it unset.
  trustedHtml?: boolean;
}

// GitHub's README allow-list, plus the escaped code group the remark plugin emits.
// The docs-only code explorer and remote snippet elements are dropped.
const untrustedHtmlSchema: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'codegroup', 'docscards'],
  attributes: { ...defaultSchema.attributes, codegroup: ['data*'] },
};
type RehypePlugins = NonNullable<MarkdownOptions['rehypePlugins']>;
const trustedRehypePlugins: RehypePlugins = [rehypeRaw];
const untrustedRehypePlugins: RehypePlugins = [rehypeRaw, [rehypeSanitize, untrustedHtmlSchema]];

function placeAfterTitle() {
  return (tree: Root) => {
    const first = tree.children.findIndex(node => node.type === 'element');
    const opening = tree.children[first];
    const position = opening?.type === 'element' && opening.tagName === 'h1' ? first + 1 : 0;
    tree.children.splice(position, 0, {
      type: 'element', tagName: 'vhcopress-after-title', properties: {}, children: [],
    });
  };
}

export function MarkdownRenderer({
  content,
  className,
  hideTitle = false,
  afterTitle,
  brandLogos = 'permitted',
  enableCallouts = true,
  enableCodeGroups = true,
  enableMermaid = true,
  docPath = '',
  docsBase = '/docs',
  isDirectoryPage = false,
  onLinkClick,
  trustedHtml = false,
  showMetadata = false,
}: MarkdownRendererProps) {
  const { staticRender, assetUrl, codeBlocks, tables, location, Link, brands, directives } = useDocsEnvironment();
  const [highlightedCode, setHighlightedCode] = useState<Record<string, string>>({});
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [lightboxAlt, setLightboxAlt] = useState<string>('');

  // Collect requests from mounted code blocks and batch them in one microtask.
  const pendingHighlightsRef = useRef<HighlightRequestData[]>([]);
  const flushScheduledRef = useRef(false);

  const requestHighlight = useCallback((request: HighlightRequestData) => {
    if (staticRender) return;
    pendingHighlightsRef.current.push(request);
    if (flushScheduledRef.current) return;
    flushScheduledRef.current = true;
    queueMicrotask(() => {
      flushScheduledRef.current = false;
      const pending = pendingHighlightsRef.current;
      if (pending.length === 0) return;
      pendingHighlightsRef.current = [];

      void (async () => {
        try {
          const { codeToHtml, isUnknownLanguageError } = await import('./highlighter.ts');
          const results: Record<string, string> = {};
          for (const { key, code, lang, theme: mode } of pending) {
            const highlightLang = lang === 'text' ? 'plaintext' : lang;
            const theme = mode === 'dark' ? 'github-dark' : 'github-light';
            try {
              results[key] = await codeToHtml(code, { lang: highlightLang, theme, tabindex: false });
            } catch (langError: unknown) {
              if (isUnknownLanguageError(langError) && highlightLang !== 'plaintext') {
                try {
                  results[key] = await codeToHtml(code, { lang: 'plaintext', theme, tabindex: false });
                } catch {
                  // Ignore - will render as plain text
                }
              }
            }
          }
          if (Object.keys(results).length > 0) {
            setHighlightedCode((prev) => ({ ...prev, ...results }));
          }
        } catch {
          // Ignore - will render as plain text
        }
      })();
    });
  }, [staticRender]);

  // Parse frontmatter from content
  const { meta, body: markdownBody } = useMemo(() => parseFrontmatter(content), [content]);
  const pageBrand = brandById(brands, typeof meta.icon === 'string' ? meta.icon : undefined, brandLogos);
  const headingIcons = meta.heading_icons !== 'false';

  // Compute current directory for relative path resolution (used by img and a handlers)
  const currentDir = (() => {
    if (!docPath || docPath === 'README') return '';
    if (isDirectoryPage) return docPath;
    const lastSlash = docPath.lastIndexOf('/');
    return lastSlash >= 0 ? docPath.substring(0, lastSlash) : '';
  })();

  // Keep component types stable while code consumers receive fresh context.
  const markdownComponents = useMemo(() => {
    const extractTextFromChildren = (children: ReactNode): string => {
      if (typeof children === 'string' || typeof children === 'number') {
        return String(children);
      }
      if (Array.isArray(children)) {
        return children.map(extractTextFromChildren).join('');
      }
      if (isValidElement<{ children?: ReactNode }>(children)) {
        return extractTextFromChildren(children.props.children);
      }
      return '';
    };

    // A heading about one brand gets its logo: the page title takes the `icon` frontmatter first, any
    // h1-h4 starting with a brand name gets that brand. `heading_icons: false` turns the automatic match off.
    const heading = (Tag: 'h1' | 'h2' | 'h3' | 'h4', props: MarkdownHeadingProps) => {
      const text = extractTextFromChildren(props.children);
      const id = headingId(text);
      const brand = (Tag === 'h1' ? pageBrand : undefined) ?? (headingIcons ? brandForHeading(brands, text, brandLogos) : undefined);
      if (!brand) return <Tag id={id} {...props} />;
      const { children, className, ...rest } = props;
      return <Tag id={id} {...rest} className={cn('brand-heading', typeof className === 'string' ? className : undefined)}><BrandIcon brand={brand}/><span>{children}</span></Tag>;
    };

    return {
      'vhcopress-after-title': () => afterTitle,
      // Headings with IDs for anchor links and TOC
      h1: (props: MarkdownHeadingProps) => hideTitle ? null : heading('h1', props),
      h2: (props: MarkdownHeadingProps) => heading('h2', props),
      h3: (props: MarkdownHeadingProps) => heading('h3', props),
      h4: (props: MarkdownHeadingProps) => heading('h4', props),
      h5: ({ ...props }: MarkdownHeadingProps) => {
        const children = props.children;
        const text = extractTextFromChildren(children);
        const id = headingId(text);
        return <h5 id={id} {...props} />;
      },
      h6: ({ ...props }: MarkdownHeadingProps) => {
        const children = props.children;
        const text = extractTextFromChildren(children);
        const id = headingId(text);
        return <h6 id={id} {...props} />;
      },
      // Blockquote - Parse for callout boxes
      blockquote: ({ ...props }) => {
        if (!enableCallouts) {
          return <blockquote className="border-l-4 border-primary pl-4 italic my-4 text-muted-foreground" {...props} />;
        }
        const callout = parseCallout(props.children as ReactNode);
        if (callout.type) {
          return (
            <div className="my-4">
              <CalloutBox type={callout.type} title={callout.title}>
                {callout.content}
              </CalloutBox>
            </div>
          );
        }
        // Regular blockquote
        return <blockquote className="border-l-4 border-primary pl-4 italic my-4 text-muted-foreground" {...props} />;
      },
      // GitHub-style <details>/<summary> collapsible sections (raw HTML via rehype-raw)
      details: ({ className: detailsClassName, children, ...props }: MarkdownBlockProps) => {
        const blocks = Children.toArray(children);
        const summaryIndex = blocks.findIndex(child => isValidElement<{ node?: { tagName?: string } }>(child) &&
          (child.type === 'summary' || child.props.node?.tagName === 'summary'));
        return <details className={cn(glassSurface, 'docs-disclosure my-5 overflow-clip rounded-xl', detailsClassName)} {...props}>
          {summaryIndex >= 0 ? blocks[summaryIndex] : null}
          <div className="docs-disclosure-body min-w-0">{blocks.filter((_, index) => index !== summaryIndex)}</div>
        </details>;
      },
      summary: ({ className: summaryClassName, children, ...props }: MarkdownBlockProps) => (
        <summary
          className={cn(
            'flex min-h-16 cursor-pointer list-none items-center gap-3 p-4 font-medium [&::-webkit-details-marker]:hidden',
            summaryClassName
          )}
          {...props}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-purple-500/20 bg-purple-500/5 text-purple-600 dark:text-purple-300">
            <ChevronRight aria-hidden="true" className="docs-disclosure-chevron h-4 w-4" />
          </span>
          <span className="min-w-0">{children}</span>
        </summary>
      ),
      codegroup: ({ ...props }: MarkdownBlockProps) => {
        if (!enableCodeGroups) {
          return <div {...props} />;
        }
        const items = codeGroupItems(props['data-code-group-items']);
        const labels = items.map((i) => i.label || i.lang || 'text');

        return (
          <CodeGroup languages={labels}>
            {items.map((i, idx) => (
              <code key={idx} className={`language-${String(i.lang || 'text')}`}>
                {i.value}
              </code>
            ))}
          </CodeGroup>
        );
      },
      docscards: ({ children }: MarkdownBlockProps) => <div className="docs-cards">{children}</div>,
      codeexplorer: (props: MarkdownBlockProps) => {
        const rawPath = (props['data-path'] as string) ?? '';
        const defaultFile = (props['data-default'] as string) ?? '';
        let explorerPath = rawPath;
        if (rawPath.startsWith('github:')) {
          // Build-time fetch: resolve to _github/<org>/<repo>/<ref>/<path>
          // Supports both github:org/repo/path@ref and github:org/repo@ref (repo root)
          let ghMatch = /^github:([^/]+)\/([^/]+)\/(.+?)(?:@(.+))?$/.exec(rawPath);
          if (ghMatch) {
            const org = ghMatch[1], repo = ghMatch[2], ghPath = ghMatch[3], ref = ghMatch[4] ?? 'main';
            explorerPath = `_github/${org}/${repo}/${ref}/${ghPath}`;
          } else {
            // Repo root: github:org/repo@ref or github:org/repo
            ghMatch = /^github:([^/]+)\/([^@]+?)(?:@(.+))?$/.exec(rawPath);
            if (ghMatch) {
              const org = ghMatch[1], repo = ghMatch[2], ref = ghMatch[3] ?? 'main';
              explorerPath = `_github/${org}/${repo}/${ref}`;
            }
          }
        } else if (rawPath.startsWith('./')) {
          explorerPath = currentDir ? `${currentDir}/${rawPath.slice(2)}` : rawPath.slice(2);
        } else if (rawPath.startsWith('../')) {
          const upLevels = (rawPath.match(/\.\.\//g) ?? []).length;
          const dirParts = currentDir ? currentDir.split('/') : [];
          const targetDir = dirParts.slice(0, Math.max(0, dirParts.length - upLevels)).join('/');
          explorerPath = rawPath.replace(/^(\.\.\/)+/, '');
          explorerPath = targetDir ? `${targetDir}/${explorerPath}` : explorerPath;
        }
        const Explorer = directives.codeExplorer;
        return Explorer ? <Explorer path={explorerPath} defaultFile={defaultFile} docsBase={docsBase} /> : <p><code>{explorerPath}</code></p>;
      },
      codesnippet: (props: MarkdownBlockProps) => {
        const url = (props['data-url'] as string) ?? '';
        const Snippet = directives.codeSnippet;
        return Snippet ? <Snippet url={url} docsBase={docsBase} /> : <p><a href={url} target="_blank" rel="noopener noreferrer">{url}</a></p>;
      },
      pre: MarkdownPre,
      // Fenced code is handled structurally by pre; remaining code is inline.
      code: ({ className, children, ...props }: MarkdownCodeProps) => {
        // The syntax tree node is renderer metadata, not an HTML attribute.
        delete props.node;
        return (
          <code {...props} className={cn('bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-700/30 text-indigo-800 dark:text-indigo-200 px-1.5 py-0.5 rounded-md text-sm font-mono whitespace-nowrap', className)}>
            {children}
          </code>
        );
      },
      // Links - convert internal .md links to /docs/* paths without .md extension
      a: ({ href, ...props }: MarkdownLinkProps) => {
        // If custom link handler provided, use it
        if (onLinkClick && href) {
          return (
            <a
              {...props}
              href={href?assetUrl(href):href}
              onClick={(e) => {
                e.preventDefault();
                onLinkClick(href);
              }}
              className="text-primary underline hover:text-primary/80"
            />
          );
        }

        // Only relative document URLs enter the collection router. A remote .md file
        // is still external; keep its origin and fragment intact.
        const isInternalLink = href && docPath && !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(href);

        if (isInternalLink && href) {
          const suffixAt = href.search(/[?#]/);
          const suffix = suffixAt < 0 ? '' : href.slice(suffixAt);
          let path = suffixAt < 0 ? href : href.slice(0, suffixAt);

          // currentDir is computed once outside useMemo and closed over here.
          
          // Resolve relative prefixes
          if (path.startsWith('./')) {
            path = path.slice(2);
            path = currentDir ? `${currentDir}/${path}` : path;
          } else if (path.startsWith('../')) {
            // Count how many ../ we have
            const upLevels = (path.match(/\.\.\//g) || []).length;
            const dirParts = currentDir ? currentDir.split('/') : [];
            const targetDir = dirParts.slice(0, Math.max(0, dirParts.length - upLevels)).join('/');
            path = path.replace(/^(\.\.\/)+/, '');
            path = targetDir ? `${targetDir}/${path}` : path;
          } else {
            // Bare relative path (no ./ or ../), resolve relative to current dir
            path = currentDir ? `${currentDir}/${path}` : path;
          }
          
          // Remove .md extension
          path = path.replace(/\.md$/, '');
          
          // Handle README files (case-insensitive)
          if (/\/?readme$/i.test(path)) {
            path = path.replace(/\/?readme$/i, '');
          }
          
          // Build the /docs/* path
          const to = (path === '' || path === 'README' ? docsBase : `${docsBase}/${path}`) + suffix;
          
          return <Link {...props} to={to} className="text-primary underline hover:text-primary/80" />;
        }
        
        // External link or anchor link - render normally
        return (
          <a
            {...props}
            href={href?.startsWith('#')?assetUrl(location.pathname)+href:href?assetUrl(href):href}
            target={href?.startsWith('http://') || href?.startsWith('https://') ? '_blank' : undefined}
            rel={href?.startsWith('http://') || href?.startsWith('https://') ? 'noopener noreferrer' : undefined}
            className="text-primary underline hover:text-primary/80"
          />
        );
      },
      // Unwrap images from <p> to avoid invalid nesting (<figure> inside <p>).
      // Markdown wraps standalone images in <p> by default, but DocImage may
      // render a <figure> (when the image has a title), which is not valid inside <p>.
      p: ({ children, ...props }: MarkdownBlockProps) => {
        const childArray = Array.isArray(children) ? children : [children];
        // If the paragraph contains only image(s) (ignoring whitespace strings), unwrap them
        const nonWhitespace = childArray.filter(
          (c) => !(typeof c === 'string' && c.trim() === ''),
        );
        const allImages = nonWhitespace.length > 0 && nonWhitespace.every((c) => {
          if (typeof c !== 'object' || c === null) return false;
          const el = c as ReactElementLike;
          // Check for image elements by props (src is unique to images in markdown)
          return el.props != null && typeof el.props === 'object' && 'src' in el.props;
        });
        if (allImages) return <>{children}</>;
        return <p {...props}>{children}</p>;
      },
      img: (props: MarkdownImageProps) => (
        <DocImage
          {...props}
          currentDir={currentDir}
          docsBase={docsBase}
          onLightbox={(src, alt) => { setLightboxSrc(src); setLightboxAlt(alt); }}
        />
      ),
      table: ({ children, ...props }: HTMLAttributes<HTMLTableElement>) => (
        <div className="docs-table">
          <table {...props}>{children}</table>
        </div>
      ),
    };
  }, [assetUrl, location.pathname, docPath, docsBase, Link, brands, directives, hideTitle, afterTitle, enableCallouts, enableCodeGroups, onLinkClick, currentDir, pageBrand, headingIcons, brandLogos]);

  const codeRenderState = useMemo<CodeRenderState>(() => ({
    highlightedCode, copiedCodeId, setCopiedCodeId, enableMermaid,
    requestHighlight,
  }), [highlightedCode, copiedCodeId, setCopiedCodeId, enableMermaid, requestHighlight]);

  const rehypePlugins = trustedHtml ? trustedRehypePlugins : untrustedRehypePlugins;
  const renderedMarkdown = useMemo(() => (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkDirectives, remarkFileTreeStyle]}
      remarkRehypeOptions={
        {
          handlers: {
            codeGroup: (_state: unknown, node: unknown) => codeGroupToHast(node),
            codeExplorer: (_state: unknown, node: unknown) => codeExplorerToHast(node),
            codeSnippet: (_state: unknown, node: unknown) => codeSnippetToHast(node),
          },
        } as unknown as Record<string, unknown>
      }
      rehypePlugins={afterTitle ? [...rehypePlugins, placeAfterTitle] : rehypePlugins}
      // @ts-expect-error - react-markdown component types are complex and our custom components work correctly
      components={markdownComponents}
    >
      {markdownBody}
    </ReactMarkdown>
  ), [markdownBody, markdownComponents, rehypePlugins, afterTitle]);

  return (
    // Code frame presentation is CSS only: frames read it from these attributes, so frames
    // stay free of context and prerendered pages carry the host's choice too.
    <div className={cn('markdown-content', className)} data-docs-code-style={codeBlocks?.style} data-docs-code-tone={codeBlocks?.tone} data-docs-table-style={tables?.style}>
      {showMetadata && <DocMetadata meta={meta} docsBase={docsBase} />}
      <CodeRenderContext.Provider value={codeRenderState}>
        {renderedMarkdown}
      </CodeRenderContext.Provider>

      <Dialog open={lightboxSrc !== null} onOpenChange={() => { setLightboxSrc(null); }}>
        <DialogContent aria-describedby={undefined} className="max-w-[90vw] max-h-[90vh] p-2 flex items-center justify-center bg-background/95 backdrop-blur-xs">
          <DialogTitle className="sr-only">{lightboxAlt || 'Documentation image'}</DialogTitle>
          {lightboxSrc && (
            <img
              src={lightboxSrc}
              alt={lightboxAlt}
              className="max-w-full max-h-[86vh] object-contain rounded-md"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
