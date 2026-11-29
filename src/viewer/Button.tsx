// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { ComponentProps } from 'react';
import { cn } from '../renderer/cn.ts';

const VARIANTS = { outline: 'border border-input bg-background', ghost: '' };
const SIZES = { default: 'h-10 px-4 py-2', sm: 'h-9 px-3', icon: 'h-10 w-10' };

export function Button({ className, variant = 'outline', size = 'default', ...props }: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES }) {
  return <button type="button" className={cn('inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50', VARIANTS[variant], SIZES[size], className)} {...props} />;
}
