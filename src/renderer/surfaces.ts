// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
/** The frosted card surface, paired for light and dark. */
// The light surface is gradient stops, not a background colour, because tailwind-merge would
// otherwise resolve the light and dark backgrounds down to one class.
export const glassSurface = [
  'rounded-2xl bg-gradient-to-br from-white/90 via-white/75 to-white/60',
  'border border-gray-300/80 shadow-[0_1px_2px_rgb(15_23_42/0.06),0_8px_24px_-8px_rgb(15_23_42/0.14)] backdrop-blur-md',
  'dark:from-black/10 dark:via-black/5 dark:to-transparent dark:border-white/10 dark:shadow-lg',
].join(' ');
