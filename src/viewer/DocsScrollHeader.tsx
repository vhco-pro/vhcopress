// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useEffect, useRef, useState } from 'react';
import { BookOpen, List, Menu } from 'lucide-react';
import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';
import { Button } from './Button.tsx';

interface DocsScrollHeaderProps {
  title: string;
  collectionTitle: string;
  docsBase: string;
  onNavigation: () => void;
  onContents: () => void;
  homepage: boolean;
}

/** The expanded header keeps its place in the document; the fixed toolbar never reflows it. */
export function DocsScrollHeader({ title, collectionTitle, docsBase, onNavigation, onContents, homepage }: DocsScrollHeaderProps) {
  const { header, scrollHeader, Link } = useDocsEnvironment();
  const expanded = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const element = expanded.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setCompact(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const navigation = (compact: boolean) => <Button variant="ghost" size="sm" onClick={onNavigation} aria-haspopup="dialog" className="flex h-11 min-w-11 items-center gap-2 text-muted-foreground hover:text-foreground">
    <Menu aria-hidden="true" className="h-4 w-4" />
    <span className={compact ? 'sr-only' : 'text-sm'}>Navigation</span>
  </Button>;
  const contents = (compact: boolean) => !homepage && <Button variant="ghost" size="sm" onClick={onContents} aria-haspopup="dialog" className="flex h-11 min-w-11 items-center gap-2 text-muted-foreground hover:text-foreground">
    <List aria-hidden="true" className="h-4 w-4" />
    <span className={compact ? 'sr-only' : 'text-sm'}>On this page</span>
  </Button>;

  return <>
    <div ref={expanded} className="docs-layout-header" inert={compact}>
      {header}
      <div className="docs-expanded-toolbar" data-homepage={homepage}>
        <div className="docs-scroll-navigation">{navigation(false)}</div>
        <div className="docs-scroll-contents">{contents(false)}</div>
      </div>
    </div>
    <header className="docs-scroll-header" aria-label="Documentation toolbar" hidden={!compact}>
      <div className="docs-scroll-navigation">{navigation(true)}</div>
      {scrollHeader?.brand ?? <Link to={docsBase} className="docs-scroll-home" aria-label={collectionTitle}>
        <BookOpen aria-hidden="true" className="h-5 w-5" />
      </Link>}
      <span className="docs-scroll-title" title={title}>{title}</span>
      <div className="docs-scroll-actions">{scrollHeader?.actions}</div>
      <div className="docs-scroll-contents">{contents(true)}</div>
    </header>
  </>;
}
