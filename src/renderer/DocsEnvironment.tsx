// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { createContext, useCallback, useContext, useMemo, type AnchorHTMLAttributes, type ComponentType, type ReactNode } from 'react';
import type { Brand } from './brands.ts';

/**
 * How code frames look. `framed` with the `default` tone applies when a host sets nothing;
 * `classic` keeps the transparent frame, and the `deep` tone darkens the fills in dark mode.
 */
export interface DocsCodeBlockPresentation {
  style?: 'framed' | 'classic';
  tone?: 'default' | 'deep';
  /** Show the text beside the copy icon on code blocks and groups. Defaults to false. */
  showCopyLabel?: boolean;
}
/** How Markdown tables look. `framed` applies when a host sets nothing; `open` drops the frame and keeps the tinted header as a band. */
export interface DocsTablePresentation { style?: 'framed' | 'open' }
/** `explorer` has the code block's frame and folders that open and close; `quiet` shows only guide lines and icons. */
export type DocsFileTreeStyle = 'explorer' | 'quiet';
/** How folder structures look. `explorer` applies when a host sets nothing; a fence can choose for itself. */
export interface DocsFileTreePresentation { style?: DocsFileTreeStyle }
/** The right-hand outline uses the active rail by default. */
export interface DocsOutlinePresentation { style?: 'rail' | 'classic' }
/**
 * How local raster images are sized. `density` is the pixel ratio they were captured at: with 2, a
 * 1600 pixel wide screenshot lays out 800 CSS pixels wide and stays sharp on high-density screens.
 * A function receives the resolved image path, for a collection that mixes capture densities.
 * 1 applies when a host sets nothing. SVG and external images keep their own size.
 */
export interface DocsImagePresentation { density?: number | ((src: string) => number) }
/** Mermaid uses the canvas style by default. The canvas violet accent defaults to `top-right`. */
export interface DocsDiagramPresentation { style?: 'canvas' | 'classic'; violetAccent?: 'top-right' | 'bottom' }
export type DocsTheme = 'light' | 'dark';
/** The page the host shows. `pathname` leaves out the base path; `key` changes on every navigation. */
export interface DocsLocation { pathname: string; hash: string; key?: string }
/** `to` leaves out the base path, so a router link with a basename takes it unchanged. */
export type DocsLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string };
export interface DocsCodeExplorerProps { path: string; defaultFile?: string; docsBase?: string }
export interface DocsCodeSnippetProps { url: string; docsBase?: string }
/** Directives that read built files. The viewer supplies them; without one the directive shows its source as a reference. */
export interface DocsDirectives { codeExplorer?: ComponentType<DocsCodeExplorerProps>; codeSnippet?: ComponentType<DocsCodeSnippetProps> }
/** Customize the integrated sticky header and its title transition on scroll. */
export interface DocsScrollHeaderOptions {
  /** Site name shown before the page heading scrolls beneath the header. */
  title?: string;
  /** Home link target, defaulting to the collection root. */
  home?: string;
  /** A short brand mark or home link. Defaults to a link to the collection. */
  brand?: ReactNode;
  /** Host controls, such as a theme switch or repository link. */
  actions?: ReactNode;
}

/** Mount points inside a host-owned header. Null targets are valid during prerendering. */
export interface DocsHeaderPaneSlots {
  navigation: HTMLElement | null;
  contents: HTMLElement | null;
  /** Optional site navigation below search in the mobile documentation drawer. */
  mobileNavigationContent?: (close: () => void) => ReactNode;
}
/** Repository metadata supplied by the host; omitted fields stay hidden. */
export interface DocsRepositoryInfo {
  url: string;
  name?: string;
  version?: string;
  stars?: number;
  forks?: number;
}

/** Everything the package needs from the application around it. */
export interface DocsEnvironment {
  /** Path the application is mounted under, without a trailing slash; empty at the root. */
  basePath: string;
  /** Renders complete markup with no browser work, for prerendering. */
  staticRender: boolean;
  theme: DocsTheme;
  location: DocsLocation;
  /** Goes to a path that leaves out the base path; a full page load by default. */
  navigate?: (to: string, options?: { replace?: boolean }) => void;
  Link: ComponentType<DocsLinkProps>;
  /** Logos for headings and icons; none by default. */
  brands: readonly Brand[];
  directives: DocsDirectives;
  /** Where the host serves file type icons; generic icons show without it. */
  fileIcons?: string;
  /** Host-supplied sticky header shown above the documentation layout. */
  header?: ReactNode;
  /** Customize the default integrated header, or set false to disable it. */
  scrollHeader?: DocsScrollHeaderOptions | false;
  /** Use the site's header for pane controls and omit the separate mobile navigation row. */
  headerPaneSlots?: DocsHeaderPaneSlots;
  /** Full badge in wide integrated headers, drawer on small screens; false opts out. */
  repository?: DocsRepositoryInfo | false;
  footer?: ReactNode;
  /** Built files by URL, for prerendering. */
  files?: Record<string, string>;
  codeBlocks?: DocsCodeBlockPresentation;
  tables?: DocsTablePresentation;
  fileTrees?: DocsFileTreePresentation;
  outline?: DocsOutlinePresentation;
  diagrams?: DocsDiagramPresentation;
  images?: DocsImagePresentation;
}

function withBase(basePath: string, url: string): string {
  return url.startsWith('/') && !url.startsWith('//') && basePath && url !== basePath && !url.startsWith(`${basePath}/`) ? basePath + url : url;
}

function PlainLink({ to, ...props }: DocsLinkProps) {
  const { basePath } = useContext(DocsEnvironmentContext);
  return <a {...props} href={withBase(basePath, to)} />;
}

const ROOT: DocsEnvironment = {
  basePath: '', staticRender: false, theme: 'light', location: { pathname: '', hash: '' }, Link: PlainLink, brands: [], directives: {},
};

const DocsEnvironmentContext = createContext<DocsEnvironment>(ROOT);

/** Connects the package to its host. A nested provider changes only what it sets. */
export function DocsEnvironmentProvider({ value, children }: { value: Partial<DocsEnvironment>; children: ReactNode }) {
  const parent = useContext(DocsEnvironmentContext);
  const merged = useMemo(() => ({ ...parent, ...value }), [parent, value]);
  return <DocsEnvironmentContext value={merged}>{children}</DocsEnvironmentContext>;
}

export function useDocsEnvironment() {
  const environment = useContext(DocsEnvironmentContext);
  const { basePath, navigate: hostNavigate } = environment;
  const assetUrl = useCallback((url: string) => withBase(basePath, url), [basePath]);
  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    if (hostNavigate) hostNavigate(to, options);
    else if (options?.replace) window.location.replace(withBase(basePath, to));
    else window.location.assign(withBase(basePath, to));
  }, [basePath, hostNavigate]);
  return { ...environment, assetUrl, navigate };
}
