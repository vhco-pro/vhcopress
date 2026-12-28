// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  for (const width of [390, 980, 1440]) {
    test(`the normal header becomes a frosted reading toolbar on scroll in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`/docs/guides/start?theme=${theme}`);
      const expanded = page.locator('.docs-layout-header');
      const compact = page.getByRole('banner', { name: 'Documentation toolbar' });
      await expect(page.getByRole('heading', { level: 1, name: 'Get started' })).toBeVisible();
      await expect(expanded.getByRole('link', { name: 'Example documentation' })).toBeVisible();
      await expect(compact).toBeHidden();
      const pageTop = await page.locator('main').evaluate(element => element.getBoundingClientRect().top + scrollY);

      await page.evaluate(() => window.scrollTo(0, 480));
      await expect(compact, 'scrolling should replace the full header with a compact toolbar').toBeVisible();
      await expect(compact).toContainText('Get started');
      expect(await compact.evaluate(element => element.getBoundingClientRect().top)).toBe(0);
      expect(await expanded.evaluate(element => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
      expect(await page.locator('main').evaluate(element => element.getBoundingClientRect().top + scrollY)).toBe(pageTop);
      await expect(compact).toHaveCSS('backdrop-filter', 'blur(8px)');
      const background = await compact.evaluate(element => getComputedStyle(element).backgroundColor);
      expect(background).toMatch(/(?:rgba|color\().*(?:0\.8|80%)/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

      // Host actions stay usable after the transition, including at phone width.
      await compact.getByRole('button', { name: 'Switch theme' }).click();
      await expect(page.locator('html')).toHaveClass(theme === 'light' ? 'dark' : '');
      if (width < 1024) {
        const navigation = compact.getByRole('button', { name: 'Navigation' });
        await navigation.click();
        const drawer = page.getByRole('dialog', { name: 'Documentation' });
        await expect(drawer).toBeVisible();
        await expect(drawer).toHaveCSS('backdrop-filter', 'blur(8px)');
        await expect(drawer).toHaveCSS('border-radius', '16px');
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(navigation).toBeFocused();
      }

      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(compact).toBeHidden();
      await expect(expanded.getByRole('link', { name: 'Example documentation' })).toBeInViewport();
      expect(errors).toEqual([]);
    });
  }
}

for (const width of [390, 1200, 1440]) {
  test(`heading links and navigation keep the scroll header in sync at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/docs/guides/start#how-a-request-travels');
    const toolbar = page.getByRole('banner', { name: 'Documentation toolbar' });
    await expect(toolbar).toBeVisible();
    const heading = page.getByRole('heading', { name: 'How a request travels', exact: true });
    const toolbarBottom = await toolbar.evaluate(element => element.getBoundingClientRect().bottom);
    await expect.poll(() => heading.evaluate(element => Math.round(element.getBoundingClientRect().top))).toBe(toolbarBottom + 16);

    if (width < 1280) {
      await toolbar.getByRole('button', { name: 'On this page' }).click();
      const drawer = page.getByRole('dialog', { name: 'On this page' });
      await drawer.getByRole('button', { name: 'Install', exact: true }).click();
      await expect(drawer).toBeHidden();
      const install = page.getByRole('heading', { name: 'Install', exact: true });
      await expect.poll(() => install.evaluate(element => Math.round(element.getBoundingClientRect().top))).toBe(toolbarBottom + 16);
    }

    if (width < 1024) await toolbar.getByRole('button', { name: 'Navigation' }).click();
    const navigation = width < 1024 ? page.getByRole('dialog', { name: 'Documentation' }) : page.locator('#docs-sidebar');
    await navigation.getByRole('link', { name: 'Configure the server' }).click();
    await expect(page.getByRole('heading', { name: 'Configure the server', exact: true })).toBeVisible();
    await expect(toolbar).toBeHidden();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}

test('a host-owned fixed header retains its original layout even when scrollHeader is supplied', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/guides/start?header=external');
  await expect(page.getByRole('heading', { name: 'Get started', exact: true })).toBeVisible();
  expect(await page.locator('main').evaluate(element => element.getBoundingClientRect().top)).toBe(88);
  expect(await page.locator('[data-docs-scroll-header]').count()).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 480));
  expect(await page.locator('header').evaluate(element => element.getBoundingClientRect().top)).toBe(0);
  await expect(page.getByRole('banner', { name: 'Documentation toolbar' })).toHaveCount(0);
  await expect(page.locator('#docs-sidebar')).toBeInViewport();
  await expect(page.locator('.docs-code-block').first()).toBeVisible();
});
