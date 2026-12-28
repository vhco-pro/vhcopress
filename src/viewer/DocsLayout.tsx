// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { type ReactNode, useState, useLayoutEffect, useMemo, useRef } from 'react';
import { Menu, List } from 'lucide-react';
import { cn } from '../renderer/cn.ts';
import { Button } from './Button.tsx';
import { docLabel, docUrl, findDirectory, pathInCollection, useDocsIndex, type DocsCollection } from './docsCollection.ts';
import { DocsSidebar } from './DocsSidebar.tsx';
import { TableOfContents } from './TableOfContents.tsx';
import { DocNavigation } from './DocNavigation.tsx';
import { DocsPane, type DocsPaneHandle } from './DocsPane.tsx';
import { SIDEBAR_PANE, TOC_PANE } from './docsPanes.ts';
import { Sheet } from './Sheet.tsx';
import { CodeExplorer } from './CodeExplorer.tsx';
import { GitHubSnippet } from './GitHubSnippet.tsx';
import { DocsEnvironmentProvider, useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';
import { useDocHead } from './useDocHead.ts';
import { DocsScrollHeader } from './DocsScrollHeader.tsx';
import { DocsRepository } from './DocsRepository.tsx';

interface DocsLayoutProps {
  children: ReactNode;
  collection: DocsCollection;
  homepage?: boolean;
}

export function DocsLayout({ children, collection, homepage = false }: DocsLayoutProps) {
  const { docsBase } = collection;
  const { location, Link, header, scrollHeader, repository, footer, directives, staticRender, outline } = useDocsEnvironment();
  const scrollingHeader = !!scrollHeader;
  const environment = useMemo(() => ({ directives: { codeExplorer: CodeExplorer, codeSnippet: GitHubSnippet, ...directives } }), [directives]);
  const { data: index } = useDocsIndex(collection);
  useDocHead(location.pathname, docsBase, index, collection.seo, staticRender);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const sidebarPane = useRef<DocsPaneHandle>(null);
  const tocPane = useRef<DocsPaneHandle>(null);
  const headerNavigation = useRef<HTMLButtonElement>(null);
  const headerContents = useRef<HTMLButtonElement>(null);

  // Scroll to top when navigating to a new doc (sidebar, breadcrumbs, prev/next, in-content links).
  // useLayoutEffect runs synchronously before paint to avoid scroll flicker.
  // location.key changes on every navigation, even to the same URL.
  // A navigation that names an anchor is left alone here: DocAnchorScroll takes
  // it to the heading once the content exists, and resetting to the top first
  // would only fight that.
  useLayoutEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.key, location.hash]);

  // Close mobile drawers on navigation. Done as a during-render reset keyed on the
  // previous location (React's blessed pattern) rather than in an effect.
  const [prevLocationKey, setPrevLocationKey] = useState(location.key);
  if (location.key !== prevLocationKey) {
    setPrevLocationKey(location.key);
    setMobileSidebarOpen(false);
    setMobileTocOpen(false);
  }

  // Build breadcrumbs from current path - only for subfolders (nested paths)
  const getBreadcrumbs = () => {
    // Get the path after /docs/
    const pathname = location.pathname;
    
    // If we're exactly on the docs base, don't show breadcrumbs
    if (pathname === docsBase || pathname === `${docsBase}/`) {
      return null;
    }

    // Get path segments after the base
    const path = pathInCollection(docsBase, pathname);
    const parts = path.split('/').filter(Boolean);
    
    // Only show breadcrumbs if we're in a subfolder (have at least 2 path segments)
    // Single segment paths like "architecture" are root-level, so no breadcrumbs
    if (parts.length < 2) {
      return null;
    }

    const breadcrumbs: Array<{ path: string; label: string }> = [];

    // Build breadcrumbs for each path segment (excluding "Docs" prefix)
    // Use folder names from path, not README titles
    for (let i = 0; i < parts.length; i++) {
      const currentPath = parts.slice(0, i + 1).join('/');

      // Check if this is a directory (has README) or a file
      const readmeNode = index?.flat[`${currentPath}/README.md`];
      const fileNode = index?.flat[currentPath] ?? index?.flat[`${currentPath}.md`];
      const isDirectory = !!readmeNode;
      const isFile = !!fileNode && !isDirectory;
      
      // For directories, always use the folder name (don't use README title)
      // For files, use the title if available, otherwise format the filename
      let label = parts[i] ?? '';
      if (isFile && fileNode?.title) {
        // Use file title only for actual files (not directories with READMEs)
        label = fileNode.title;
      } else {
        // Format folder/file name: "platform-features" -> "Platform Features"
        label = label
          .split('-')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      }
      
      const breadcrumbPath = `${docsBase}/${currentPath}`;
      breadcrumbs.push({ path: breadcrumbPath, label });
    }

    return breadcrumbs;
  };

  const breadcrumbs = getBreadcrumbs();
  const currentPath = location.pathname.replace(/\/$/, '');
  const currentPage = index && Object.values(index.flat).find(node => node.type === 'file' && docUrl(docsBase, node.path) === currentPath);
  const directory = index && findDirectory(index.tree, pathInCollection(docsBase, currentPath));
  const pageTitle = currentPage ? docLabel(currentPage) : directory ? docLabel(directory) : collection.title;

  return (
    <div className="min-h-screen bg-background" data-docs-scroll-header={scrollingHeader ? '' : undefined}>
      {/* A header passed here stays in the page flow and sticks to the top, so the
          columns start below it at whatever height it has. --docs-header-height only
          places what must clear it while scrolling: the sticky panes, the mobile docs
          bar and anchored headings. A host that fixes its own header outside the
          viewer passes no header, and the columns clear it by that variable instead. */}
      {scrollingHeader ? <DocsScrollHeader
        title={pageTitle}
        collection={collection}
        homepage={homepage}
        navigationButton={headerNavigation}
        contentsButton={headerContents}
        onNavigation={() => {
          if (window.matchMedia('(min-width: 76.25rem)').matches) sidebarPane.current?.toggle();
          else setMobileSidebarOpen(true);
        }}
        onContents={() => {
          if (window.matchMedia('(min-width: 60rem)').matches) tocPane.current?.toggle();
          else setMobileTocOpen(true);
        }}
      /> : header && <div className="docs-layout-header sticky top-0 z-40">{header}</div>}
      {/* Mobile Navigation Bar - visible below lg breakpoint */}
      {!scrollingHeader && <div className="lg:hidden fixed top-[calc(var(--docs-header-height,0rem)+0.5rem)] left-0 right-0 z-30 bg-background/95 backdrop-blur-xs border-b border-border/40 px-4 py-2 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex h-11 items-center gap-2 text-muted-foreground hover:text-foreground"
        >
          <Menu className="h-4 w-4" />
          <span className="text-sm">Navigation</span>
        </Button>
        {!homepage && <Button
          variant="ghost"
          size="sm"
          onClick={() => setMobileTocOpen(true)}
          className="flex h-11 items-center gap-2 text-muted-foreground hover:text-foreground"
        >
          <List className="h-4 w-4" />
          <span className="text-sm">On this page</span>
        </Button>}
      </div>}

      {/* Mobile Sidebar Sheet */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen} side="left" title="Documentation" frosted={scrollingHeader}>
        {repository && <DocsRepository repository={repository} card />}
        <DocsSidebar key={`${collection.id}:${collection.indexFile}`} collection={collection} showSearch={!homepage} searchShortcut={false} onNavigate={() => setMobileSidebarOpen(false)} />
      </Sheet>

      {/* Mobile Table of Contents Sheet */}
      <Sheet open={mobileTocOpen} onOpenChange={setMobileTocOpen} side="right" title="On this page" frosted={scrollingHeader}>
        <TableOfContents key={location.pathname} hideHeader onNavigate={scrollingHeader ? () => setMobileTocOpen(false) : undefined} />
      </Sheet>

      {/* Main Content Area - Three Column Layout */}
      <div className={cn('flex pb-8', header || scrollingHeader ? 'pt-8' : 'pt-[calc(var(--docs-header-height,0rem)+2rem)]')}>
        
        {/* Left Sidebar - Docs Navigation Tree (desktop only; resizable and collapsible) */}
        <DocsPane
          ref={sidebarPane}
          config={SIDEBAR_PANE}
          id="docs-sidebar"
          label="navigation sidebar"
          className={scrollingHeader ? 'docs-header-sidebar' : 'hidden lg:flex'}
          reopenButton={scrollingHeader ? headerNavigation : undefined}
        >
          {(collapseButton) => (
            <>
              {repository && !scrollingHeader && <DocsRepository repository={repository} card />}
              <DocsSidebar key={`${collection.id}:${collection.indexFile}`} collection={collection} showSearch={!homepage} headerAction={collapseButton} />
            </>
          )}
        </DocsPane>

        {/* Center - Main Content. It takes every pixel the panes leave at every width, so
            narrowing or collapsing a pane widens the page instead of growing the margins.
            An article centres its own text column inside it (reading-layout.css), and its
            code, tables and diagrams can use the rest. */}
        <main className="docs-main flex-1 min-w-0 px-4 md:px-8 py-4 pt-12 lg:pt-4">
          {/* Breadcrumb Navigation - Only show in subfolders */}
          {breadcrumbs && (
            <nav aria-label="Breadcrumb" className="docs-breadcrumb mb-6 pb-4 overflow-x-auto">
              <ol className="flex items-center gap-2 text-sm text-muted-foreground whitespace-nowrap">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <li key={crumb.path} className="flex items-center gap-2">
                      {index > 0 && <span aria-hidden="true" className="text-muted-foreground/60">&gt;</span>}
                      {isLast ? (
                        <span aria-current="page" className="text-foreground font-medium">{crumb.label}</span>
                      ) : (
                        <Link
                          to={crumb.path}
                          className="hover:text-foreground transition-colors"
                        >
                          {crumb.label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
          
          {homepage ? (
            <div className="markdown-content">
              <DocsEnvironmentProvider value={environment}>{children}</DocsEnvironmentProvider>
            </div>
          ) : (
            <article className="markdown-content">
              <DocsEnvironmentProvider value={environment}>{children}</DocsEnvironmentProvider>
            </article>
          )}
          
          {/* Previous/Next Navigation */}
          {!homepage && <DocNavigation index={index ?? null} docsBase={docsBase} />}
        </main>
        
        {/* Right Sidebar - Table of Contents (desktop only; resizable and collapsible) */}
        {!homepage && (
          <DocsPane
            ref={tocPane}
            config={TOC_PANE}
            id="docs-toc"
            label="table of contents"
            className={scrollingHeader ? 'docs-header-outline' : 'hidden xl:flex'}
            reopenButton={scrollingHeader ? headerContents : undefined}
            resizeOnRail={outline?.style !== 'classic'}
          >
            {(collapseButton, resizeHandle) => <TableOfContents headerAction={collapseButton} resizeHandle={resizeHandle} />}
          </DocsPane>
        )}
      </div>
      
      {footer}
    </div>
  );
}
