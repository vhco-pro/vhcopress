// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { GitFork, Star, Tag } from 'lucide-react';
import type { DocsRepositoryInfo } from '../renderer/DocsEnvironment.tsx';

/** Repository metadata supplied by the host. Unknown counts are omitted, never replaced with zero. */
export function DocsRepository({ repository, card = false }: { repository: DocsRepositoryInfo; card?: boolean }) {
  let name = repository.name;
  if (!name) {
    try { name = new URL(repository.url).pathname.replace(/^\//, '').replace(/\.git$/, ''); }
    catch { name = 'Repository'; }
  }
  return <a href={repository.url} className={`docs-repository${card ? ' docs-repository-card' : ''}`} aria-label={`${name} on GitHub`} title={name}>
    <svg className="docs-repository-logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" /></svg>
    <span className="docs-repository-body">
      <span className="docs-repository-name">{name}</span>
      <span className="docs-repository-facts">
        {repository.version && <span><Tag aria-hidden="true" />{repository.version}</span>}
        {typeof repository.stars === 'number' && Number.isFinite(repository.stars) && repository.stars >= 0 && <span aria-label={`${repository.stars} stars`}><Star aria-hidden="true" />{repository.stars.toLocaleString()}</span>}
        {typeof repository.forks === 'number' && Number.isFinite(repository.forks) && repository.forks >= 0 && <span aria-label={`${repository.forks} forks`}><GitFork aria-hidden="true" />{repository.forks.toLocaleString()}</span>}
      </span>
    </span>
  </a>;
}
