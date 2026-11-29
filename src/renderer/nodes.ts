// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { ReactNode } from 'react';

export type UnknownRecord = Record<string, unknown>;

export interface ReactElementLike {
  type?: string | ((props: unknown) => ReactNode) | { name?: string };
  props?: {
    children?: ReactNode;
    className?: string | string[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}
