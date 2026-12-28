// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

test('the selected theme switch keeps a neutral track and uses the host accent on its border', async ({ page }) => {
  await page.goto('/docs/guides/start?theme=dark');
  const toggle = page.getByRole('switch', { name: 'Dark mode' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(toggle).toHaveCSS('background-color', 'rgb(30, 41, 59)');
  await expect(toggle.locator('.docs-theme-switch-moon')).toHaveCSS('color', 'rgb(248, 250, 252)');
  await page.addStyleTag({ content: ':root { --docs-control-accent: #3386d8; }' });
  await toggle.hover();
  await expect(toggle).toHaveCSS('border-top-color', 'rgb(51, 134, 216)');
  await expect(toggle).toHaveCSS('background-color', 'rgb(30, 41, 59)');
});

for (const width of [390, 980, 1440]) {
  test(`header controls avoid duplicate search and repository details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/docs/guides/start?theme=dark');
    await expect(page.locator('main h1')).toBeVisible();
    const header = page.getByRole('banner', { name: 'Documentation', exact: true });
    await expect(header.getByRole('link', { name: 'Docs', exact: true })).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'vh-adlc home' })).toHaveAttribute('href', '/');
    await expect(header.locator('.docs-header-social')).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'vh-adlc on GitHub', exact: true })).toHaveCount(0);
    const repository = header.locator('.docs-repository');
    if (width >= 960) {
      await expect(repository, 'wide headers must show the full repository badge instead of a standalone logo').toBeVisible();
      await expect(repository).toContainText('michielvha/vh-adlc');
      await expect(repository).toContainText('v0.77.0');
      await expect(repository.getByLabel('2 stars')).toBeVisible();
      await expect(repository.getByLabel('0 forks')).toBeVisible();
      await expect(page.locator('#docs-sidebar .docs-repository')).toHaveCount(0);
    } else await expect(repository).toBeHidden();
    await expect(header.getByRole('button', { name: /Search docs/ })).toHaveCount(0);
    const toggle = header.getByRole('switch', { name: 'Dark mode' });
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('html')).not.toHaveClass('dark');
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('html')).toHaveClass('dark');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

    const contents = header.getByRole('button', { name: 'On this page', exact: true });
    if (width >= 960) {
      await expect(contents).toBeHidden();
      const pane = page.locator('#docs-toc');
      await pane.getByRole('button', { name: 'Collapse table of contents' }).click();
      await expect(pane).toHaveAttribute('data-collapsed', 'true');
      await expect(contents).toBeVisible();
      await contents.click();
      await expect(pane).toHaveAttribute('data-collapsed', 'false');
      await expect(contents).toBeHidden();
      await expect(pane.getByRole('button', { name: 'Collapse table of contents' })).toBeFocused();
    } else {
      await expect(contents).toBeVisible();
      await contents.click();
      await expect(page.getByRole('dialog', { name: 'On this page' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(contents).toBeFocused();
    }
    // The global shortcut still opens exactly one search, including while navigation is hidden.
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Search documentation' })).toHaveCount(1);
  });
}
