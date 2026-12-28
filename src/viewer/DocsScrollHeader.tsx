// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useEffect, useRef, useState, type Ref } from 'react';
import { BookOpen, List, Menu } from 'lucide-react';
import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';
import { DocsRepository } from './DocsRepository.tsx';
import type { DocsCollection } from './docsCollection.ts';

interface DocsScrollHeaderProps {
  title: string;
  collection: DocsCollection;
  navigationButton: Ref<HTMLButtonElement>;
  contentsButton: Ref<HTMLButtonElement>;
  onNavigation: () => void;
  onContents: () => void;
  homepage: boolean;
}

/** One persistent header. Only its title changes as the page heading passes beneath it. */
export function DocsScrollHeader({ title, collection, navigationButton, contentsButton, onNavigation, onContents, homepage }: DocsScrollHeaderProps) {
  const { scrollHeader, repository, Link, location } = useDocsEnvironment();
  const header = useRef<HTMLElement>(null);
  const [reading, setReading] = useState(false);
  const siteTitle = scrollHeader?.title ?? collection.title;
  const home = scrollHeader?.home ?? collection.docsBase;

  useEffect(() => {
    const bar = header.current;
    const main = bar?.parentElement?.querySelector('main');
    if (!bar || !main) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const heading = main.querySelector('h1');
      setReading(!!heading && heading.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    // Markdown, code and diagrams can arrive after the initial page render.
    const observer = new MutationObserver(schedule);
    observer.observe(main, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [location.pathname]);

  return <>
    <header ref={header} className="docs-layout-header docs-scroll-header" aria-label="Documentation">
      <div className="docs-header-inner">
        <button ref={navigationButton} type="button" className="docs-header-icon docs-header-menu" onClick={onNavigation} aria-label="Navigation">
          <Menu aria-hidden="true" />
        </button>
        <Link to={home} className={scrollHeader?.brand ? 'docs-header-brand' : 'docs-header-icon docs-header-default-brand'} aria-label={`${siteTitle} home`}>
          {scrollHeader?.brand ?? <BookOpen aria-hidden="true" />}
        </Link>
        <div className="docs-scroll-title" data-reading={reading}>
          <Link to={home} data-header-title="site" aria-hidden={reading} tabIndex={reading ? -1 : undefined} title={siteTitle}>{siteTitle}</Link>
          <span data-header-title="page" aria-hidden={!reading} title={title}>{title}</span>
        </div>
        <div className="docs-header-actions">{scrollHeader?.actions}</div>
        {repository && <div className="docs-header-repository"><DocsRepository repository={repository} /></div>}
        {!homepage && <button ref={contentsButton} type="button" className="docs-header-icon docs-header-contents" onClick={onContents} aria-label="On this page" title="On this page">
          <List aria-hidden="true" />
        </button>}
      </div>
    </header>
  </>;
}
