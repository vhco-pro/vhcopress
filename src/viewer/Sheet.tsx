// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useRef, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../renderer/cn.ts';
import { useDocsEnvironment } from '../renderer/DocsEnvironment.tsx';

const SIDES = {
  left: 'left-0 border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
  right: 'right-0 border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
};

/** A drawer at one edge of the screen, for the panes on small screens. */
export function Sheet({ open, onOpenChange, side, title, children, frosted = false }: { open: boolean; onOpenChange: (open: boolean) => void; side: keyof typeof SIDES; title: string; children: ReactNode; frosted?: boolean }) {
  const { theme } = useDocsEnvironment();
  const content = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-docs-theme={frosted ? theme : undefined} className={cn("fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0", frosted && 'docs-sheet-overlay-glass')} />
        <DialogPrimitive.Content ref={content} data-side={side} aria-describedby={undefined}
          onOpenAutoFocus={event => {
            if (!frosted) return;
            returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            content.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={event => {
            if (!frosted) return;
            event.preventDefault();
            returnFocus.current?.focus({ preventScroll: true });
          }}
          className={cn('fixed inset-y-0 z-50 h-full w-[280px] border-border bg-background shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out', SIDES[side], frosted && 'docs-sheet-glass')}>
          <DialogPrimitive.Title className="px-4 pb-2 pt-6 text-sm font-semibold text-foreground">{title}</DialogPrimitive.Title>
          <div className="docs-sheet-body h-[calc(100vh-4rem)] overflow-y-auto">{children}</div>
          <DialogPrimitive.Close className="docs-sheet-close absolute right-4 top-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
