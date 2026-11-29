// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { optimiseImage } from '../../src/build/images.ts';
import { tree } from './tree.ts';

describe('image optimisation', () => {
  it('makes a PNG and an SVG smaller', async () => {
    const { root } = tree();
    const raw = Buffer.alloc(256 * 256 * 3);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) raw.set([x, y, (x * y) % 256], (y * 256 + x) * 3);
    const png = join(root, 'a.png');
    await sharp(raw, { raw: { width: 256, height: 256, channels: 3 } }).png({ compressionLevel: 0 }).toFile(png);
    expect(await optimiseImage(png, join(root, 'b.png'))).toBe(true);
    expect(statSync(join(root, 'b.png')).size).toBeLessThan(statSync(png).size);
    const svg = join(root, 'a.svg');
    writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg"   width="10" height="10">\n\n  <!-- a comment -->\n  <rect width="10" height="10"/>\n</svg>\n');
    expect(await optimiseImage(svg, join(root, 'b.svg'))).toBe(true);
    expect(statSync(join(root, 'b.svg')).size).toBeLessThan(statSync(svg).size);
  });

  it('keeps every PNG pixel and the alpha channel', async () => {
    const { root } = tree();
    const raw = Buffer.alloc(300 * 4 * 4);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 300; x++) raw.set([x % 256, (x * 7) % 256, (x * 13) % 256, 255 - (x % 200)], (y * 300 + x) * 4);
    const source = join(root, 'a.png'), target = join(root, 'b.png');
    await sharp(raw, { raw: { width: 300, height: 4, channels: 4 } }).png().toFile(source);
    expect(await optimiseImage(source, target)).toBe(true);
    const before = await sharp(source).raw().toBuffer({ resolveWithObject: true }), after = await sharp(target).raw().toBuffer({ resolveWithObject: true });
    expect(after.info.channels).toBe(before.info.channels);
    expect(before.data.equals(after.data)).toBe(true);
  });

  it('leaves an unsupported image type to the caller', async () => {
    const { root } = tree({ 'a.gif': 'GIF89a-not-really' });
    expect(await optimiseImage(join(root, 'a.gif'), join(root, 'b.gif'))).toBe(false);
    expect(existsSync(join(root, 'b.gif'))).toBe(false);
  });
});
