// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useMemo, useState, type ReactNode } from 'react';
import { DocsEnvironmentProvider, type DocsEnvironment, type DocsLinkProps, type DocsLocation } from '../src/renderer/DocsEnvironment.tsx';

/** A small in-memory router: the location a link or a navigation leads to, without the base path. */
export function Host({ at = '/', children, ...value }: Partial<DocsEnvironment> & { at?: string; children: ReactNode }) {
  const [location, setLocation] = useState<DocsLocation>(() => toLocation(at, 0));
  const environment = useMemo(() => {
    const navigate = (to: string) => { setLocation(previous => toLocation(to, Number(previous.key) + 1)); };
    const Link = ({ to, onClick, ...props }: DocsLinkProps) => <a {...props} href={(value.basePath ?? '') + to} onClick={event => { onClick?.(event); event.preventDefault(); navigate(to); }} />;
    return { navigate, Link };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tests never change the base path
  }, []);
  return <DocsEnvironmentProvider value={{ ...environment, location, ...value }}>{children}</DocsEnvironmentProvider>;
}

function toLocation(url: string, key: number): DocsLocation {
  const { pathname, hash } = new URL(url, 'https://host.example');
  return { pathname, hash, key: String(key) };
}
