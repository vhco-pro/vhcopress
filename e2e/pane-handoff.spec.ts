// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

test('each collapsed desktop pane gives its space to the article and reopens from the header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/guides/start?theme=dark');
  const header = page.getByRole('banner', { name: 'Documentation' });
  const navigation = header.getByRole('button', { name: 'Navigation' });
  const contents = header.getByRole('button', { name: 'On this page' });
  const sidebar = page.locator('#docs-sidebar');
  const outline = page.locator('#docs-toc');
  const closeSidebar = sidebar.getByRole('button', { name: 'Collapse navigation sidebar' });
  const closeOutline = outline.getByRole('button', { name: 'Collapse table of contents' });
  await expect(navigation).toBeHidden();
  await expect(contents).toBeHidden();

  await closeOutline.click();
  await expect(outline).toBeHidden();
  await expect(contents).toBeFocused();
  await expect(navigation).toBeHidden();
  await closeSidebar.click();
  await expect(sidebar).toBeHidden();
  await expect(navigation).toBeFocused();
  await expect(contents).toBeVisible();

  await page.reload();
  await expect(sidebar).toBeHidden();
  await expect(outline).toBeHidden();
  await expect.poll(() => page.locator('main').evaluate(e => document.documentElement.clientWidth - e.clientWidth)).toBe(0);
  await navigation.focus();
  await page.keyboard.press('Enter');
  await expect(closeSidebar).toBeFocused();
  await expect(navigation).toBeHidden();
  await expect(outline).toBeHidden();
  await contents.click();
  await expect(closeOutline).toBeFocused();
  await expect(contents).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await closeSidebar.click();
  await expect(contents).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await navigation.click();
  await expect(page.getByRole('dialog', { name: 'Documentation' })).toBeVisible();
});

test('opening the light navigation drawer keeps focus inside without selecting search or the repository link', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/guides/start');
  // Some hosts define the Tailwind colour tokens directly, without legacy aliases.
  await page.addStyleTag({ content: ':root { --background: initial; --foreground: initial; --border: initial; --color-background: #fff; --color-foreground: #0f172a; --color-border: #cbd5e1; }' });
  const navigation = page.getByRole('button', { name: 'Navigation' });
  await navigation.click();
  const drawer = page.getByRole('dialog', { name: 'Documentation' });
  await expect(drawer).toBeFocused();
  await expect(drawer).toHaveCSS('background-color', 'color(srgb 1 1 1 / 0.8)');
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('link', { name: 'michielvha/vh-adlc on GitHub' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeFocused();
});
