// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.

import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';
import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DocsIndex } from './DocsIndex.tsx';
import { pathInCollection, useDocsIndex, findDirectory, type DocsCollection } from './docsCollection.ts';
import { DocsLayout } from './DocsLayout.tsx';
import { ArticleHeader } from './ArticleHeader.tsx';
import { DocAnchorScroll } from './DocAnchorScroll.tsx';
import { Skeleton } from './Skeleton.tsx';
import { AlertCircle } from 'lucide-react';
import { MarkdownRenderer } from '../renderer/MarkdownRenderer.tsx';

/** Check whether a fetch response is Vite's SPA fallback (index.html) rather than an actual doc file. */
function isHtmlFallback(response: Response): boolean {
  const ct = response.headers.get('content-type') ?? '';
  return ct.includes('text/html');
}


export interface DocsViewerProps {
  collection: DocsCollection;
  /** Renders a path the host serves in its own way; anything but undefined replaces the document. */
  renderPath?: (docPath: string) => ReactNode;
}

/** The page of a collection that the host's location names. */
export function DocsViewer({ collection, renderPath }: DocsViewerProps) {
  const { assetUrl, location, navigate } = useDocsEnvironment();
  const { docsBase } = collection;
  const { data: index, isError: indexError } = useDocsIndex(collection);

  // Convert URL path to file path
  const docPath = pathInCollection(docsBase, location.pathname) || 'README';
  const hostPage = renderPath?.(docPath);
  const directoryPath = docPath.replace(/\/$/, '').replace(/(?:^|\/)readme$/i, '');
  const indexOnlyDirectory = !!index && !!findDirectory(index.tree, directoryPath) &&
    !index.flat[`${directoryPath}/README.md`] && !index.flat[`${directoryPath}/readme.md`];

  // A renamed page keeps working: the redirect map sends its old path to the new one before any fetch.
  const redirectsFile = collection.redirectsFile ?? `${docsBase}-redirects.json`;
  const { data: redirects } = useQuery<Record<string, string>>({
    queryKey: ['docs-redirects', redirectsFile],
    queryFn: async () => {
      const res = await fetch(assetUrl(redirectsFile));
      if (!res.ok || isHtmlFallback(res)) return {};
      return (await res.json()) as Record<string, string>;
    },
    staleTime: Infinity,
  });
  const redirectTarget = redirects && Object.hasOwn(redirects, docPath) ? redirects[docPath] : undefined;

  const { data: docData, isPending: loading, error: queryError } = useQuery({
    queryKey: ['doc', collection.id, collection.indexFile, docsBase, docPath, location.pathname],
    enabled: (!!index || indexError) && !indexOnlyDirectory && hostPage === undefined,
    queryFn: async () => {
      const candidates = docPath === '' || docPath === 'README'
        ? [{ path: 'README.md', directory: true }]
        : [
          { path: `${docPath}/README.md`, directory: true },
          { path: `${docPath}/readme.md`, directory: true },
          { path: `${docPath}.md`, directory: false },
        ];
      // Prefer known sources while retaining the legacy fallback for a stale or unavailable index.
      const ordered = [
        ...candidates.filter(candidate => index?.flat[candidate.path]),
        ...candidates.filter(candidate => !index?.flat[candidate.path]),
      ];
      for (const candidate of ordered) {
        const response = await fetch(assetUrl(`${docsBase}/${candidate.path}`));
        if (response.ok && !isHtmlFallback(response)) {
          return { content: await response.text(), path: candidate.path, isDirectoryPage: candidate.directory };
        }
      }
      throw new Error('Document not found');
    },
  });

  const content = docData?.content ?? '';
  const isDirectoryPage = docData?.isDirectoryPage ?? false;
  const error = queryError instanceof Error ? queryError.message : queryError ? 'Failed to load document' : null;

  // `replace`, so the retired URL does not linger in history and the back button still works.
  useEffect(() => {
    if (redirectTarget) navigate(`${docsBase}/${redirectTarget}`, { replace: true });
  }, [docsBase, navigate, redirectTarget]);
  if (redirectTarget) return null;

  if (indexOnlyDirectory) {
    return <DocsIndex collection={collection} folderPath={directoryPath} />;
  }

  if (hostPage !== undefined) return <DocsLayout collection={collection}>{hostPage}</DocsLayout>;

  if (loading) {
    return (
      <DocsLayout collection={collection}>
        <div className="min-h-screen space-y-4">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-64 w-full mt-8" />
        </div>
      </DocsLayout>
    );
  }

  if (error) {
    return (
      <DocsLayout collection={collection}>
        <div className="flex items-center gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <div>
            <h2 className="font-semibold text-sm">Error loading document</h2>
            <p className="text-xs mt-1 opacity-90">{error}</p>
          </div>
        </div>
      </DocsLayout>
    );
  }

  if (index?.flat[`${directoryPath ? `${directoryPath}/` : ''}README.md`]?.layout === 'overview' ||
      index?.flat[`${directoryPath}/readme.md`]?.layout === 'overview') {
    return <DocsIndex collection={collection} folderPath={directoryPath}>
      <MarkdownRenderer content={content} trustedHtml={collection.trustedHtml} hideTitle docPath={docPath} docsBase={docsBase} isDirectoryPage={isDirectoryPage} brandLogos={collection.brandLogos} />
      <DocAnchorScroll />
    </DocsIndex>;
  }

  const entry = docData && index?.flat[docData.path];
  const articleHeader = collection.articleHeader && docData && (
    <ArticleHeader
      key={docData.path}
      content={content}
      description={entry?.description}
      updated={entry?.updated}
      agentSetupPath={collection.articleHeader.agentSetupPath}
    />
  );
  return (
    <DocsLayout collection={collection}>
      <MarkdownRenderer
        className="docs-article"
        afterTitle={articleHeader}
        content={content}
        trustedHtml={collection.trustedHtml}
        showMetadata={collection.showMetadata}
        docPath={docPath}
        docsBase={docsBase}
        isDirectoryPage={isDirectoryPage}
        brandLogos={collection.brandLogos}
      />
      {/* After the content, so the heading a URL anchor names exists when it looks for it. */}
      <DocAnchorScroll />
    </DocsLayout>
  );
}
