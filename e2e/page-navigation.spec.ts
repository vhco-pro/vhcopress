// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

test('previous and next cards share a row when their titles fit, even below the old breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 650, height: 900 });
  await page.goto('/docs/guides/start');
  const nav = page.locator('.docs-page-nav');
  const links = nav.getByRole('link');
  await expect(links).toHaveCount(2);
  await nav.scrollIntoViewIfNeeded();
  const previous = links.nth(0), next = links.nth(1);
  await expect.poll(async () => Math.abs((await previous.boundingBox())!.y - (await next.boundingBox())!.y), 'short titles should fit on one row').toBeLessThan(1);
  expect((await next.boundingBox())!.x).toBeGreaterThan((await previous.boundingBox())!.x);

  // The actual text width, rather than a fixed viewport rule, decides when cards wrap.
  await links.locator(':scope > div:first-child').evaluateAll(elements => elements.forEach(e => { e.textContent = 'A much longer documentation page title describing configuration and deployment'; }));
  await expect.poll(async () => (await next.boundingBox())!.y - (await previous.boundingBox())!.y).toBeGreaterThan(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  await links.locator(':scope > div:first-child').evaluateAll(elements => elements.forEach(e => { e.textContent = 'API'; }));
  await page.setViewportSize({ width: 320, height: 900 });
  await expect.poll(async () => Math.abs((await previous.boundingBox())!.y - (await next.boundingBox())!.y)).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
