// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => {
  page.on('pageerror', error => { throw error; });
});

test('a page shows its heading, highlighted code, a diagram and an example', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', message => { if (/Content Security Policy/.test(message.text())) blocked.push(message.text()); });
  await page.goto('/docs/guides/start');
  await expect(page.getByRole('heading', { level: 1, name: 'Get started' })).toBeVisible();
  await expect(page.locator('.docs-code-block .shiki').first()).toBeVisible();
  await expect(page.locator('.docs-diagram svg').first()).toBeVisible();
  await expect(page.locator('.docs-code-explorer')).toContainText('port: 8080');
  // Utility classes come from the package through the host's Tailwind build.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-weight', '700');
  expect(blocked).toEqual([]);
});

test('the sidebar moves between pages without a page load', async ({ page }) => {
  await page.goto('/docs/guides/start');
  await page.evaluate(() => { (window as { marker?: boolean }).marker = true; });
  await page.getByRole('navigation').getByRole('link', { name: 'Configure the server' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Configure the server' })).toBeVisible();
  expect(await page.evaluate(() => (window as { marker?: boolean }).marker)).toBe(true);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Get started' })).toBeVisible();
});

test('search finds a page by a word in it and opens its section', async ({ page }) => {
  await page.goto('/docs/guides/start');
  await page.getByRole('button', { name: /Search docs/ }).click();
  await page.getByRole('textbox', { name: 'Search docs' }).fill('kaleidoscope');
  await page.getByRole('dialog').getByRole('button', { name: /Configure the server/ }).click();
  await expect(page).toHaveURL(/\/docs\/guides\/configure/);
  await expect(page.getByRole('heading', { level: 1, name: 'Configure the server' })).toBeVisible();
});

test('a retired address leads to its page, the theme switches, and a filtered page is absent', async ({ page, request }) => {
  await page.goto('/docs/guides/begin');
  await expect(page).toHaveURL(/\/docs\/guides\/start$/);
  const background = () => page.locator('.docs-code-block').first().evaluate(element => getComputedStyle(element.querySelector('.shiki')!).color);
  await expect(page.locator('.docs-code-block .shiki').first()).toBeVisible();
  const light = await background();
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(background).not.toBe(light);
  expect(await (await request.get('/docs-index.json')).text()).not.toContain('draft');
});

test('a long token wraps at phone width instead of widening the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { path, heading } of [{ path: '/docs/guides/configure', heading: 'Configure the server' }, { path: '/docs', heading: 'Example documentation' }]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText(/DELIBERATELY_LONG|deliberately\.long/)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`the header is counted once at ${viewport.width}px wide and an anchor lands just below it`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/docs/guides/configure');
    const heading = page.getByRole('heading', { level: 1, name: 'Configure the server' });
    await expect(heading).toBeVisible();
    const headerBottom = await page.locator('header').evaluate(element => element.getBoundingClientRect().bottom);
    const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect(headerBottom).toBe(3.5 * rem);
    // The columns start 2rem below the header, counted once; the article adds its own spacing inside them.
    const columnsTop = await page.locator('main.docs-main').evaluate(element => element.getBoundingClientRect().top);
    expect(columnsTop).toBe(headerBottom + 2 * rem);
    // The example page is short; room below it lets the heading scroll to the top.
    await page.locator('main.docs-main').evaluate(element => { element.style.paddingBottom = '200vh'; });
    if (viewport.width >= 1024) {
      const paneTop = await page.locator('#docs-sidebar').evaluate(element => element.getBoundingClientRect().top);
      expect(paneTop).toBe(columnsTop);
      await page.locator('#docs-toc').getByRole('button', { name: 'Name the environment' }).click();
    } else {
      await page.getByRole('button', { name: 'On this page' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Name the environment' }).click();
    }
    // A CSS locator: on a phone the open sheet hides the page from the accessibility tree.
    const target = page.locator('.markdown-content h2', { hasText: 'Name the environment' });
    // Clear of the header and, at phone width, the docs bar below it; never far below either.
    const gap = viewport.width >= 1024 ? 1 * rem : 5 * rem;
    await expect.poll(() => target.evaluate(element => Math.round(element.getBoundingClientRect().top))).toBe(Math.round(headerBottom + gap));
    expect(await page.locator('header').evaluate(element => element.getBoundingClientRect().top)).toBe(0);
  });
}
