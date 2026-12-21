// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useState, type KeyboardEvent } from 'react';
import { useDocsEnvironment } from './DocsEnvironment.tsx';

interface DocImageProps {
  src?: string;
  alt?: string;
  title?: string;
  currentDir: string;
  docsBase: string;
  onLightbox: (src: string, alt: string) => void;
}

/**
 * Derive the expected dark-variant src from a resolved image src.
 * e.g. /docs/features/screenshot.png -> /docs/features/screenshot-dark.png
 */
function darkVariant(src: string): string {
  // External image services own their URLs; filename variants apply to local assets.
  if (/^(?:https?:)?\/\//i.test(src)) return src;
  const dot = src.lastIndexOf('.');
  if (dot === -1) return src + '-dark';
  return src.slice(0, dot) + '-dark' + src.slice(dot);
}

/** A local raster image, which the host's capture density applies to. */
function isLocalRaster(src: string): boolean {
  return !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src) && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(src.replace(/[?#].*$/, ''));
}

/**
 * Standalone DocImage component for rendering doc images.
 * Must live outside the useMemo in MarkdownRenderer so hook state is preserved
 * across memo recomputations.
 */
export function DocImage({ src, alt, title, currentDir, docsBase, onLightbox }: DocImageProps) {
  const { assetUrl, theme, images } = useDocsEnvironment();
  const isDark = theme === 'dark';
  const [darkFailed, setDarkFailed] = useState(false);
  const [lastSrc, setLastSrc] = useState(src);

  // Resolve relative src to an absolute /docs/... path
  const resolvedSrc = (() => {
    if (!src) return '';
    // Pass through absolute URLs and data URIs
    if (
      src.startsWith('http://') ||
      src.startsWith('https://') ||
      src.startsWith('/') ||
      src.startsWith('data:')
    ) {
      return src;
    }
    // Relative path - strip leading ./
    let rel = src.startsWith('./') ? src.slice(2) : src;
    // Handle ../
    if (rel.startsWith('../')) {
      const upLevels = (rel.match(/\.\.\//g) || []).length;
      const dirParts = currentDir ? currentDir.split('/') : [];
      const targetDir = dirParts.slice(0, Math.max(0, dirParts.length - upLevels)).join('/');
      rel = rel.replace(/^(\.\.\/)+/, '');
      return `${docsBase}/${targetDir ? targetDir + '/' : ''}${rel}`;
    }
    return `${docsBase}/${currentDir ? currentDir + '/' : ''}${rel}`;
  })();

  // Reset darkFailed when the image src changes (derived state during render, no effect needed)
  if (lastSrc !== src) {
    setLastSrc(src);
    setDarkFailed(false);
  }

  const activeSrc = assetUrl(isDark && !darkFailed ? darkVariant(resolvedSrc) : resolvedSrc);

  const handleClick = () => {
    if (activeSrc) onLightbox(activeSrc, alt ?? '');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLImageElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  // A density descriptor makes the browser lay the image out at its pixel width divided by the
  // density. It is the only candidate: a `src` beside it would join the set as a 1x candidate
  // and be chosen on a standard screen, at full pixel size.
  const setting = images?.density ?? 1;
  const density = isLocalRaster(resolvedSrc) ? (typeof setting === 'function' ? setting(resolvedSrc) : setting) : 1;
  const source = Number.isFinite(density) && density > 1
    ? { srcSet: `${activeSrc.replace(/[\s,]/g, encodeURIComponent)} ${density}x` }
    : { src: activeSrc };
  const imageProps = {
    ...source,
    alt: alt ?? '',
    loading: 'lazy' as const,
    onError: isDark && !darkFailed ? () => { setDarkFailed(true); } : undefined,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    tabIndex: 0,
  };
  const imageClass = 'block max-w-full h-auto rounded-md border border-border/40 cursor-zoom-in focus:outline-hidden focus:ring-2 focus:ring-ring';

  if (title) {
    return (
      <figure className="my-4">
        <img {...imageProps} className={imageClass} />
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {title}
        </figcaption>
      </figure>
    );
  }

  return <img {...imageProps} title={title} className={`${imageClass} my-4`} />;
}
