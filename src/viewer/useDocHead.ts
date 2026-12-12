// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useEffect } from 'react';
import { buildDocsRoutes, cleanSiteUrl, formatPageTitle, type SeoSiteConfig } from '../seo/index.ts';
import type { DocsIndex } from './docsTypes.ts';

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    element.setAttribute('data-vhcopress-meta', '');
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string): void {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function setCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('data-vhcopress-meta', '');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/** Keeps document `<head>` metadata in sync on client-side navigation when `collection.seo` is configured. */
export function useDocHead(
  pathname: string,
  docsBase: string,
  index: DocsIndex | undefined,
  seo: SeoSiteConfig | undefined,
  staticRender: boolean,
): void {
  useEffect(() => {
    if (staticRender || !seo || !index || typeof document === 'undefined') return;
    const routes = buildDocsRoutes(index, {
      basePath: seo.basePath ?? docsBase,
      siteName: seo.siteName,
      defaultDescription: seo.defaultDescription,
    });
    const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const route = routes.find(candidate => candidate.path === normalized);
    if (!route) return;

    const fullTitle = formatPageTitle(route.title, seo.siteName);
    document.title = fullTitle;
    setMeta('name', 'description', route.description);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', route.description);

    if (!seo.indexing || route.noindex) {
      setMeta('name', 'robots', 'noindex, nofollow');
    } else {
      removeMeta('name', 'robots');
    }

    if (seo.siteUrl) {
      const canonical = `${cleanSiteUrl(seo.siteUrl).siteUrl}${route.path}`;
      setCanonical(canonical);
      setMeta('property', 'og:url', canonical);
    }
  }, [docsBase, index, pathname, seo, staticRender]);
}
