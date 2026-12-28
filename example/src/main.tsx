// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import './main.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocsEnvironmentProvider, useDocsEnvironment, type DocsLinkProps, type DocsLocation, type DocsTheme } from 'vhcopress/renderer';
import { DocsIndex, DocsViewer, type DocsCollection } from 'vhcopress/viewer';
import { GitHubIcon, MoonIcon, SunIcon } from './icons';

const docs: DocsCollection = {
  id: 'docs', docsBase: '/docs', indexFile: '/docs-index.json', searchIndexFile: '/docs-search-index.json',
  articleHeader: { agentSetupPath: '/docs/guides/agent-setup' },
  title: 'Example documentation', description: 'A small site built with vhcopress.', trustedHtml: true,
};

/** A minimal router on the History API. Any router can take its place. */
function useBrowserLocation() {
  const read = (): DocsLocation => ({ pathname: window.location.pathname, hash: window.location.hash, key: String(performance.now()) });
  const [location, setLocation] = useState(read);
  useEffect(() => {
    const update = () => { setLocation(read()); };
    window.addEventListener('popstate', update);
    return () => { window.removeEventListener('popstate', update); };
  }, []);
  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    window.history[options?.replace ? 'replaceState' : 'pushState'](null, '', to);
    setLocation(read());
  }, []);
  return { location, navigate };
}

function Link({ to, onClick, ...props }: DocsLinkProps) {
  const { navigate } = useDocsEnvironment();
  return (
    <a {...props} href={to} onClick={event => {
      onClick?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(to);
    }} />
  );
}

function App() {
  const { location, navigate } = useBrowserLocation();
  const [theme, setTheme] = useState<DocsTheme>(() => new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light');
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  const themeSwitch = <button type="button" className="docs-header-icon" aria-label="Switch theme" onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); }}>{theme === 'dark' ? <SunIcon /> : <MoonIcon />}</button>;
  const siteActions = <nav aria-label="Site"><Link to="/docs">Docs</Link><a href="https://github.com/michielvha/vh-adlc" className="docs-header-icon" aria-label="vh-adlc on GitHub"><GitHubIcon /></a>{themeSwitch}</nav>;
  const brand = <img src={new URL('./vhco.png', import.meta.url).href} alt="" width={28} height={28} />;
  const header = (
    <header className="flex h-14 items-center justify-between border-b border-border bg-background px-6 text-foreground">
      <Link to="/docs">Example documentation</Link>
      {themeSwitch}
    </header>
  );
  const home = /^\/(?:docs\/?)?$/.test(location.pathname);
  const headerMode = new URLSearchParams(window.location.search).get('header');
  return (
    <DocsEnvironmentProvider value={{ location, navigate, Link, theme, header: headerMode === 'external' ? undefined : header,
      scrollHeader: headerMode === 'sticky' || headerMode === 'external' ? undefined : { title: 'vh-adlc', home: '/', brand, actions: siteActions },
      repository: new URLSearchParams(window.location.search).get('repository') === 'off' || headerMode === 'external' ? false : { url: 'https://github.com/michielvha/vh-adlc', version: 'v0.77.0', stars: 2, forks: 0 },
      footer: <footer className="p-6 text-sm text-muted-foreground">Example footer</footer> }}>
      {headerMode === 'external' && <div className="fixed inset-x-0 top-0 z-40">{header}</div>}
      {home ? <DocsIndex collection={docs} /> : <DocsViewer collection={docs} />}
    </DocsEnvironmentProvider>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>);
