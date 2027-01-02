// Copyright 2027 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { expect, test } from '@playwright/test';

const PAGE = '/docs/guides/folder-structures';

test('folders open and close with the keyboard and all at once', async ({ page }) => {
  await page.goto(PAGE);
  const tree = page.locator('.docs-file-tree[data-style="explorer"]');
  await expect(tree).toHaveCount(1);
  const folder = tree.locator('summary', { hasText: 'internal/' });
  await folder.focus();
  await page.keyboard.press('Enter');
  await expect(tree.getByText('store.go')).toBeHidden();
  // A closed folder shows the closed picture.
  await expect(folder.locator('.docs-file-tree-closed')).toBeVisible();
  await expect(folder.locator('.docs-file-tree-open')).toBeHidden();
  await tree.getByRole('button', { name: 'Open all folders' }).click();
  await expect(tree.getByText('store.go')).toBeVisible();
  await tree.getByRole('button', { name: 'Close all folders' }).click();
  await expect(tree.getByText('main.go')).toBeHidden();
  await expect(tree.getByText('server.yaml')).toBeVisible();
});

test('a screen reader gets each name, its level and whether a folder is open', async ({ page }) => {
  await page.goto(PAGE);
  const tree = page.locator('.docs-file-tree[data-style="explorer"]');
  await tree.locator('summary', { hasText: 'store/' }).click();
  const session = await page.context().newCDPSession(page);
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.docs-file-tree[data-style="explorer"]' });
  const { nodes } = await session.send('Accessibility.queryAXTree', { nodeId });
  const exposed = nodes.filter(node => !node.ignored);
  const property = (node: (typeof nodes)[number], name: string): unknown => node.properties?.find(item => item.name === name)?.value.value;
  const folders = exposed.filter(node => property(node, 'expanded') !== undefined)
    .map(node => [String(node.name?.value).replace(/\s+/g, ' ').trim(), property(node, 'expanded')]);
  expect(Object.fromEntries(folders)).toEqual({ 'Folder cmd/': true, 'Folder server/': true, 'Folder internal/': true, 'Folder store/': false });
  const levels: Record<string, unknown> = {};
  for (const node of exposed.filter(item => item.role?.value === 'listitem')) {
    const { object } = await session.send('DOM.resolveNode', { backendNodeId: node.backendDOMNodeId });
    const { result } = await session.send('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: "function () { return this.querySelector('.docs-file-tree-name').textContent; }" });
    levels[String(result.value)] = property(node, 'level');
  }
  // The root stands in the header, and the files of the closed folder are not read.
  expect(levels).toEqual({ 'cmd/': 1, 'server/': 2, 'main.go': 3, 'internal/': 1, 'config/': 2, 'store/': 2, 'server.yaml': 1, 'go.mod': 1, 'README.md': 1 });
});

test('a quiet structure keeps its first row clear of a labelled copy button', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(PAGE);
  const tree = page.locator('.docs-file-tree[data-style="quiet"]');
  await tree.evaluate(node => {
    node.querySelector('.docs-code-copy')!.append('Copy tree');
    node.querySelector('.docs-file-tree-name')!.textContent = 'a-root-folder-with-a-very-long-name-for-a-phone/';
  });
  const button = (await tree.getByRole('button').boundingBox())!;
  const name = (await tree.locator('.docs-file-tree-name').first().boundingBox())!;
  expect(name.x + name.width).toBeLessThanOrEqual(button.x);
});

for (const width of [1280, 820, 390, 320]) {
  test(`both looks stay inside the text column at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    const trees = page.locator('.docs-file-tree');
    await expect(trees).toHaveCount(2);
    const column = await page.locator('.markdown-content > p').first().boundingBox();
    for (const tree of await trees.all()) {
      const box = await tree.boundingBox();
      expect(Math.abs(box!.x - column!.x)).toBeLessThanOrEqual(1);
      expect(box!.width).toBeLessThanOrEqual(column!.width + 1);
      const outside = await tree.evaluate(node => {
        const edge = node.getBoundingClientRect().right + 1;
        return [...node.querySelectorAll('.docs-file-tree-name, .docs-file-tree-comment, button')].filter(part => part.getBoundingClientRect().right > edge).map(part => part.textContent);
      });
      expect(outside).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('addresses that only look like folders stay a code block', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator('.docs-code-block pre', { hasText: '/api/v2/' })).toBeVisible();
});
