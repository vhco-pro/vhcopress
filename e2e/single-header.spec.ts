// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

test('the default header puts navigation left and page contents right', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/guides/start?header=default');
  const header = page.getByRole('banner', { name: 'Documentation', exact: true });
  await expect(page.getByRole('heading', { name: 'Get started', exact: true })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Example documentation', exact: true })).toBeVisible();
  await expect(header).toHaveCSS('height', '48px');

  const navigation = header.getByRole('button', { name: 'Navigation' });
  const contents = header.getByRole('button', { name: 'On this page', exact: true });
  expect((await navigation.boundingBox())!.x).toBeLessThan(32);
  expect((await contents.boundingBox())!.x).toBeGreaterThan(320);

  await navigation.click();
  const navigationDrawer = page.getByRole('dialog', { name: 'Documentation' });
  await expect(navigationDrawer).toHaveAttribute('data-side', 'left');
  await page.keyboard.press('Escape');
  await expect(navigationDrawer).toBeHidden();

  await contents.click();
  await expect(page.getByRole('dialog', { name: 'On this page' })).toHaveAttribute('data-side', 'right');
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 980, 1440]) {
    test(`one persistent header changes only its title in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/docs/guides/start?theme=${theme}`);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('header'), 'Zensical uses one header, not alternate expanded and compact headers').toHaveCount(1);
      const header = page.getByRole('banner', { name: 'Documentation', exact: true });
      await expect(header).toHaveCSS('position', 'sticky');
      await expect(header).toHaveCSS('height', '48px');
      await expect(page.locator('.docs-expanded-toolbar')).toHaveCount(0);
      const siteTitle = header.locator('[data-header-title="site"]');
      const pageTitle = header.locator('[data-header-title="page"]');
      await expect(siteTitle).toHaveCSS('opacity', '1');
      await expect(pageTitle).toHaveCSS('opacity', '0');
      await expect(siteTitle).toContainText('vh-adlc');
      const originalHeader = await header.elementHandle();
      const themeButton = header.getByRole('switch', { name: 'Dark mode' });
      const originalButton = await themeButton.elementHandle();
      const pageTop = await page.locator('main').evaluate(e => e.getBoundingClientRect().top + scrollY);
      await themeButton.focus();
      const h1Bottom = await page.locator('main h1').evaluate(e => e.getBoundingClientRect().bottom + scrollY);
      await page.evaluate(y => window.scrollTo(0, y), h1Bottom - 48 - 4);
      await expect(siteTitle).toHaveCSS('opacity', '1');
      await page.evaluate(y => window.scrollTo(0, y), h1Bottom - 48 + 4);
      await expect(pageTitle).toHaveCSS('opacity', '1');
      await expect(siteTitle).toHaveCSS('opacity', '0');
      await expect(pageTitle).toContainText('Get started');
      expect(await header.evaluate((e, original) => e === original, originalHeader)).toBe(true);
      expect(await themeButton.evaluate((e, original) => e === original, originalButton)).toBe(true);
      await expect(themeButton).toBeFocused();
      expect(await header.evaluate(e => e.getBoundingClientRect().top)).toBe(0);
      expect(await page.locator('main').evaluate(e => e.getBoundingClientRect().top + scrollY)).toBe(pageTop);
      await expect(header).toHaveCSS('backdrop-filter', 'blur(8px)');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      await themeButton.click();
      await expect(page.locator('html')).toHaveClass(theme === 'light' ? 'dark' : '');
      if (width < 1220) {
        const navigation = header.getByRole('button', { name: 'Navigation' });
        await navigation.click();
        const drawer = page.getByRole('dialog', { name: 'Documentation' });
        await expect(drawer).toHaveCSS('backdrop-filter', 'blur(8px)');
        await expect(drawer).toHaveCSS('border-radius', '16px');
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(navigation).toBeFocused();
      }
      const contents = header.getByRole('button', { name: 'On this page', exact: true });
      if (width < 960) await expect(contents).toBeVisible();
      else await expect(contents).toBeHidden();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(siteTitle).toHaveCSS('opacity', '1');
      await expect(pageTitle).toHaveCSS('opacity', '0');
    });
  }
}

for (const width of [390, 1200, 1440]) {
  test(`heading links and navigation keep the single header in sync at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/docs/guides/start#how-a-request-travels');
    const header = page.getByRole('banner', { name: 'Documentation', exact: true });
    await expect(header.locator('[data-header-title="page"]')).toHaveCSS('opacity', '1');
    const heading = page.getByRole('heading', { name: 'How a request travels', exact: true });
    await expect.poll(() => heading.evaluate(e => Math.round(e.getBoundingClientRect().top))).toBe(64);
    if (width < 960) {
      await page.getByRole('button', { name: 'On this page' }).click();
      const drawer = page.getByRole('dialog', { name: 'On this page' });
      await drawer.getByRole('button', { name: 'Install', exact: true }).click();
      await expect(drawer).toBeHidden();
      await expect.poll(() => page.getByRole('heading', { name: 'Install', exact: true }).evaluate(e => Math.round(e.getBoundingClientRect().top))).toBe(64);
    }
    if (width < 1220) await header.getByRole('button', { name: 'Navigation' }).click();
    const navigation = width < 1220 ? page.getByRole('dialog', { name: 'Documentation' }) : page.locator('#docs-sidebar');
    await navigation.getByRole('link', { name: 'Configure the server' }).click();
    await expect(page.getByRole('heading', { name: 'Configure the server', exact: true })).toBeVisible();
    await expect(header.locator('[data-header-title="site"]')).toHaveCSS('opacity', '1');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}

test('navigation search and its shortcut open one dialog on articles and the homepage', async ({ page }) => {
  for (const path of ['/docs/guides/start', '/docs']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Search docs/ }).click();
    await page.getByRole('textbox', { name: 'Search docs' }).fill('kaleidoscope');
    await page.getByRole('dialog').getByRole('button', { name: /Configure the server/ }).click();
    await expect(page.getByRole('heading', { name: 'Configure the server', exact: true })).toBeVisible();
  }
});

test('a host-owned fixed header retains its original layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/guides/start?header=external');
  await expect(page.locator('main h1')).toBeVisible();
  expect(await page.locator('main').evaluate(e => e.getBoundingClientRect().top)).toBe(88);
  expect(await page.locator('[data-docs-scroll-header]').count()).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 480));
  expect(await page.locator('header').evaluate(e => e.getBoundingClientRect().top)).toBe(0);
  await expect(page.getByRole('banner', { name: 'Documentation', exact: true })).toHaveCount(0);
  await expect(page.locator('#docs-sidebar')).toBeInViewport();
});

for (const width of [390, 1440]) {
  test(`repository metadata is shown when configured and can be disabled at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/docs/guides/start?theme=dark');
    const header = page.getByRole('banner', { name: 'Documentation', exact: true });
    if (width < 1220) await header.getByRole('button', { name: 'Navigation' }).click();
    const scope = width < 960 ? page.getByRole('dialog', { name: 'Documentation' }) : header;
    const repository = scope.getByRole('link', { name: 'michielvha/vh-adlc on GitHub', exact: true });
    await expect(repository).toBeVisible();
    await expect(repository).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(repository).toContainText('v0.77.0');
    await expect(repository.getByLabel('2 stars')).toBeVisible();
    await expect(repository.getByLabel('0 forks')).toBeVisible();
    await page.goto('/docs/guides/start?repository=off');
    await expect(page.locator('main h1')).toBeVisible();
    if (width < 1220) await header.getByRole('button', { name: 'Navigation' }).click();
    await expect(page.locator('.docs-repository')).toHaveCount(0);
  });
}
