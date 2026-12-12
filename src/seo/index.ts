// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
export { buildLlmsTxt, buildRedirectRules, buildRobotsTxt, buildSitemapXml, type RedirectRulesOptions } from './artifacts.ts';
export { escapeHtml, formatPageTitle, pageStructuredData, renderNotFoundHead, renderPageHead } from './head.ts';
export { lintDocsSeo, type LintPageInput } from './lint.ts';
export { buildDocsRoutes, cleanRouteBase, cleanSiteUrl, type BuildDocsRoutesOptions } from './routes.ts';
export type {
  BreadcrumbItem,
  DocsRoute,
  SeoImage,
  SeoIssue,
  SeoIssueCode,
  SeoOrganization,
  SeoRobotsConfig,
  SeoRobotsRule,
  SeoSiteConfig,
  SeoVerification,
} from './types.ts';
