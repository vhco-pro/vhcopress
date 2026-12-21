// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TableOfContents } from '../../src/viewer/index.ts';

afterEach(() => { vi.useRealTimers(); });

it('outlines the page content for a host that places it outside the docs layout', () => {
  vi.useFakeTimers();
  render(<div>
    <article className="markdown-content"><h2 id="define">Define the image</h2><p>Body</p><h2 id="select">Select the image</h2></article>
    <aside><TableOfContents /></aside>
  </div>);
  act(() => { vi.advanceTimersByTime(150); });
  const outline = screen.getByRole('navigation', { name: 'On this page' });
  expect(outline).toHaveTextContent('Define the image');
  expect(screen.getByRole('button', { name: 'Select the image' })).toBeInTheDocument();
  // The section at the reading line is marked as soon as the outline mounts.
  expect(outline.querySelectorAll('[aria-current="location"]')).toHaveLength(1);
});
