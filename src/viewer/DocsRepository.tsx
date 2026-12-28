// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { GitFork, Star, Tag } from 'lucide-react';
import { GitHubIcon } from './GitHubIcon.tsx';
import type { DocsRepositoryInfo } from '../renderer/DocsEnvironment.tsx';

/** Repository metadata supplied by the host. Unknown counts are omitted, never replaced with zero. */
export function DocsRepository({ repository, card = false }: { repository: DocsRepositoryInfo; card?: boolean }) {
  let name = repository.name;
  if (!name) {
    try { name = new URL(repository.url).pathname.replace(/^\//, '').replace(/\.git$/, ''); }
    catch { name = 'Repository'; }
  }
  return <a href={repository.url} className={`docs-repository${card ? ' docs-repository-card' : ''}`} aria-label={`${name} on GitHub`} title={name}>
    <GitHubIcon className="docs-repository-logo" />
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
