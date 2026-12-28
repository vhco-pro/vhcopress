// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

for (const width of [390, 980, 1440]) {
  test(`header controls avoid duplicate search and repository details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/docs/guides/start?theme=dark');
    await expect(page.locator('main h1')).toBeVisible();
    const header = page.getByRole('banner', { name: 'Documentation', exact: true });
    await expect(header.locator('.docs-repository'), 'repository details belong in navigation, not twice in the header').toHaveCount(0);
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
    await expect(contents).toBeVisible();
    if (width >= 960) {
      const pane = page.locator('#docs-toc');
      await pane.getByRole('button', { name: 'Collapse table of contents' }).click();
      await expect(pane).toHaveAttribute('data-collapsed', 'true');
      await contents.click();
      await expect(pane).toHaveAttribute('data-collapsed', 'false');
      await expect(contents).toBeFocused();
      await contents.click();
      await expect(pane).toHaveAttribute('data-collapsed', 'true');
    } else {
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
