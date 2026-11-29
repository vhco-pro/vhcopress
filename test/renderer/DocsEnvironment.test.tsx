// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { describe,it,expect } from 'vitest';
import { render,screen,cleanup } from '@testing-library/react';
import { DocsEnvironmentProvider } from '../../src/renderer/DocsEnvironment.tsx';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';
describe('portable document mount adapter',()=>{
 it('keeps copied and new-tab document links within the mount',()=>{
  cleanup();render(<DocsEnvironmentProvider value={{basePath:'/stack',location:{pathname:'/docs/guide',hash:''}}}><MarkdownRenderer content={'[Other guide](./other.md)\n\n[Section](#step)\n\n[External](//example.com/docs)'} docPath="guide"/></DocsEnvironmentProvider>);
  expect(screen.getByRole('link',{name:'Other guide'}).getAttribute('href')).toBe('/stack/docs/other');
  expect(screen.getByRole('link',{name:'Section'}).getAttribute('href')).toBe('/stack/docs/guide#step');
  expect(screen.getByRole('link',{name:'External'}).getAttribute('href')).toBe('//example.com/docs');
 });
});
