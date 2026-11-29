// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const sharpModule = import('sharp').then(module => module.default, () => undefined);
const svgoModule = import('svgo').then(module => module.optimize, () => undefined);

/** The optional packages that are not installed. */
export async function missingOptimisers(): Promise<string[]> {
  return [...(await sharpModule ? [] : ['sharp']), ...(await svgoModule ? [] : ['svgo'])];
}

/**
 * Writes a smaller copy of an image; PNG and SVG lose no pixel. False means nothing was written
 * and the caller copies the source.
 */
export async function optimiseImage(source: string, target: string, warn: (message: string) => void = console.warn): Promise<boolean> {
  const sharp = await sharpModule, optimize = await svgoModule;
  try {
    switch (extname(source).toLowerCase()) {
      case '.svg':
        if (!optimize) return false;
        writeFileSync(target, optimize(readFileSync(source, 'utf8'), { path: source, multipass: true }).data);
        return true;
      case '.png':
        if (!sharp) return false;
        // `palette: false` stays explicit: without it an effort option quantises to 256 colours.
        await sharp(source).png({ compressionLevel: 9, palette: false }).toFile(target);
        return true;
      case '.jpg':
      case '.jpeg':
        if (!sharp) return false;
        await sharp(source).jpeg({ quality: 100, mozjpeg: true }).toFile(target);
        return true;
      default:
        return false;
    }
  } catch (error) {
    rmSync(target, { force: true });
    warn(`Could not optimise ${source}, copying it as it is: ${(error as Error).message}`);
    return false;
  }
}
