// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

export interface SeoImage {
  /** Absolute HTTPS URL or root-relative path resolved against `siteUrl`. */
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  type?: string;
}

export interface SeoOrganization {
  name: string;
  url?: string;
  logo?: string;
}

export interface SeoRobotsRule {
  userAgent: string;
  allow?: readonly string[];
  disallow?: readonly string[];
}

export interface SeoRobotsConfig {
  /** Extra crawler-specific rules (for example, separating search from AI-training crawlers). */
  rules?: readonly SeoRobotsRule[];
  /** Paths disallowed for `User-agent: *`. */
  disallow?: readonly string[];
}

export interface SeoVerification {
  google?: string;
  bing?: string;
  yandex?: string;
}

export interface SeoSiteConfig {
  /** Site or product name appended to page titles (`{title} | {siteName}`). */
  siteName: string;
  /** Explicit operator-owned HTTPS origin (with optional clean base path). Required when `indexing` is true. */
  siteUrl?: string;
  /** Route prefix for the docs collection, e.g. `/docs`. Defaults to `/docs`. */
  basePath?: string;
  /** Safe default: `false` emits `noindex, nofollow` and suppresses `sitemap.xml`. */
  indexing?: boolean;
  /** Fallback description for the collection root and generated `llms.txt`. */
  defaultDescription?: string;
  /** Default OpenGraph / Twitter preview image. */
  defaultImage?: SeoImage;
  /** Publisher entity for JSON-LD structured data. */
  organization?: SeoOrganization;
  /** Twitter card type; defaults to `summary`. */
  twitterCard?: 'summary' | 'summary_large_image';
  /** Emit `llms.txt` during `vhcopress build`; defaults to `true` when `seo` is configured. */
  llmsTxt?: boolean;
  /**
   * Controls whether `vhcopress build` writes site-wide files (`robots.txt`, `sitemap.xml`, `llms.txt`)
   * into `output`. Set `false` (or disable individual files) when the host application owns site-wide
   * crawler files and composes docs routes via `vhcopress/seo`.
   */
  emitFiles?: false | { robots?: boolean; sitemap?: boolean; llmsTxt?: boolean };
  /** Optional robots.txt rules. */
  robots?: SeoRobotsConfig;
  /** Optional search-engine verification meta tokens. */
  verification?: SeoVerification;
  /** When true, build-time SEO lint issues fail the build instead of logging warnings. */
  strict?: boolean;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface DocsRoute {
  path: string;
  kind: 'docs-index' | 'docs';
  title: string;
  description: string;
  source?: string;
  folder?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  published?: string;
  updated?: string;
  author?: string;
  noindex?: boolean;
}

export type SeoIssueCode =
  | 'duplicate-title'
  | 'duplicate-description'
  | 'missing-description'
  | 'missing-h1'
  | 'multiple-h1'
  | 'missing-image-alt'
  | 'broken-internal-link';

export interface SeoIssue {
  severity: 'warning' | 'error';
  code: SeoIssueCode;
  path: string;
  message: string;
}
