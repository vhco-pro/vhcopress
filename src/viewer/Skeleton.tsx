// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { cn } from '../renderer/cn.ts';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />;
}
