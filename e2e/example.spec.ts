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

test('code copy stays accessible while its text is hidden unless enabled', async ({ page }) => {
  for (const showLabels of [false, true]) {
    await page.goto(`/docs/guides/start${showLabels ? '?copy-labels=on' : ''}`);
    const blockCopy = page.getByRole('button', { name: 'Copy code', exact: true }).first();
    const groupCopy = page.locator('.docs-code-group').getByRole('button', { name: 'Copy', exact: true });
    for (const button of [blockCopy, groupCopy]) {
      await expect(button).toBeVisible();
      await expect(button.locator('svg')).toBeVisible();
      const label = button.locator('[aria-live="polite"]');
      if (showLabels) {
        await expect(label).toHaveCSS('position', 'static');
      } else {
        await expect(label).toHaveCSS('clip-path', 'inset(50%)');
      }
    }
    if (!showLabels) {
      const { iconInset, width, height } = await blockCopy.evaluate(button => {
        const bounds = button.getBoundingClientRect();
        const icon = button.querySelector('svg')!.getBoundingClientRect();
        return { iconInset: bounds.right - icon.right, width: bounds.width, height: bounds.height };
      });
      expect(iconInset).toBeLessThanOrEqual(1);
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
    }
  }
});

test('code bars draw one pixel lower on a phone and keep a 44 pixel touch area', async ({ page }) => {
  for (const [width, drawn] of [[390, 43], [1280, 44]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/docs/guides/start');
    for (const button of [page.locator('.docs-code-block .docs-code-copy').first(), page.locator('.docs-code-explorer .docs-code-action').first()]) {
      const { height, reached } = await button.evaluate(node => {
        // Clear of the sticky header and the edges of the window.
        node.scrollIntoView({ block: 'center', behavior: 'instant' });
        const box = node.getBoundingClientRect();
        const x = box.x + box.width / 2;
        return { height: box.height, reached: [box.y + 0.5, box.y + 43.5].every(y => node.contains(document.elementFromPoint(x, y))) };
      });
      expect(height).toBe(drawn);
      expect(reached).toBe(true);
    }
  }
});

test('the copy button of a code group has a 44 pixel touch area on a phone in a bar of the same height', async ({ page }) => {
  const heights: number[] = [];
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/docs/guides/start');
    const head = page.locator('.docs-code-group-head').first();
    heights.push((await head.boundingBox())!.height);
    if (width !== 390) continue;
    const area = await head.locator('[data-copy-code]').evaluate(node => {
      node.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = node.getBoundingClientRect();
      const reach = (stepX: number, stepY: number) => {
        let distance = 0;
        while (node.contains(document.elementFromPoint(box.x + box.width / 2 + stepX * (distance + 0.5), box.y + box.height / 2 + stepY * (distance + 0.5)))) distance += 0.5;
        return distance;
      };
      return { width: reach(-1, 0) + reach(1, 0), height: reach(0, -1) + reach(0, 1) };
    });
    expect(area.width).toBeGreaterThanOrEqual(43.5);
    expect(area.height).toBeGreaterThanOrEqual(43.5);
    const tab = head.getByRole('tab').last();
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
  expect(heights[0]).toBe(heights[1]);
});

test('enlarged diagrams blur the page behind them and keep the diagram sharp', async ({ page }) => {
  await page.goto('/docs/guides/start?theme=dark');
  const diagram = page.getByRole('button', { name: 'Click to enlarge diagram' }).first();
  await expect(diagram.locator('svg[id^="mermaid-"]')).toBeVisible();
  await diagram.click();
  const dialog = page.getByRole('dialog', { name: 'Enlarged diagram' });
  const backdrop = dialog.locator('xpath=preceding-sibling::*[1]');
  await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(16px)');
  await expect(dialog.locator('svg[id^="mermaid-"]')).toBeVisible();
  await expect(dialog).toHaveCSS('filter', 'none');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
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
  await page.getByRole('switch', { name: 'Dark mode' }).click();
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

for (const theme of ['light', 'dark']) {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`code group tabs have a thin muted scrollbar in ${theme} at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/docs/guides/start?theme=${theme}`);
      const group = page.locator('.docs-code-group');
      const tabs = group.getByRole('tablist');
      const yaml = tabs.getByRole('tab', { name: /YAML:/ });
      const copy = group.getByRole('button', { name: 'Copy' });

      await expect(yaml).toBeVisible();
      if (viewport.width === 390) {
        expect(await tabs.evaluate(element => element.scrollWidth - element.clientWidth)).toBeGreaterThan(0);
      }
      const { width, color } = await page.locator('.docs-code-scroll').first().evaluate(element => {
        const style = getComputedStyle(element);
        return { width: style.scrollbarWidth, color: style.scrollbarColor };
      });
      // Playwright's headless Firefox applies scrollbar-width: none to every element.
      expect(['thin', 'none']).toContain(width);
      expect(color).not.toBe('auto');
      await expect(tabs).toHaveCSS('scrollbar-width', width);
      await expect(tabs).toHaveCSS('scrollbar-color', color);

      // The classic code presentation keeps the same tab scrollbar.
      await group.evaluate(element => element.setAttribute('data-docs-code-style', 'classic'));
      await expect(tabs).toHaveCSS('scrollbar-width', width);
      await expect(tabs).toHaveCSS('scrollbar-color', color);
      await group.evaluate(element => element.removeAttribute('data-docs-code-style'));

      if (viewport.width === 390) {
        await tabs.evaluate(element => element.scrollTo({ left: element.scrollWidth, behavior: 'instant' }));
        await expect.poll(() => tabs.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
      }
      await yaml.focus();
      await yaml.press('Enter');
      await expect(yaml).toHaveAttribute('aria-selected', 'true');
      await expect(group.getByRole('tabpanel')).toContainText('port: 8080');
      await expect(copy).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`the header is counted once at ${viewport.width}px wide and an anchor lands just below it`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/docs/guides/configure?header=sticky');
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

test('dragging the outline rail resizes the table of contents', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/docs/guides/start');
  const outline = page.locator('#docs-toc');
  const handle = outline.getByRole('separator', { name: 'Resize table of contents' });
  await expect(handle).toBeVisible();

  const point = await outline.locator('.docs-outline-list').evaluate(list => {
    const rail = list.getBoundingClientRect();
    return { x: rail.left + 0.5, y: rail.top + rail.height / 2 };
  });
  const control = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('aria-label'), point);
  expect(control).toBe('Resize table of contents');

  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x - 48, point.y, { steps: 4 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute('aria-valuenow', '304');
  await expect(outline).toHaveCSS('width', '304px');
});

test('article metadata and Markdown actions use the current document', async ({ context, page }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/guides/start');
  const actions = page.locator('.docs-article-actions');
  await expect(actions.locator('time')).toHaveAttribute('datetime', '2026-12-17');

  await actions.getByRole('button', { name: 'Copy as Markdown' }).click();
  await expect(page.locator('.docs-article-header').getByRole('status')).toHaveText('Markdown copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('# Get started');

  await actions.getByRole('button', { name: 'View as Markdown' }).click();
  const source = page.getByRole('dialog', { name: 'Markdown source' });
  await expect(source.locator('pre')).toContainText('flowchart LR');
  await page.keyboard.press('Escape');
  await expect(source).toBeHidden();

  await actions.getByRole('link', { name: 'Agent setup' }).click();
  await expect(page.getByRole('heading', { name: 'Agent setup', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Configure the server', exact: true }).click();
  await expect(actions.locator('time')).toHaveAttribute('datetime', '2026-12-12');
});

test('cards stay as wide as the text on every screen and open their page from anywhere on the card', async ({ page }) => {
  for (const width of [2000, 1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/docs/guides/start');
    const cards = page.locator('.docs-cards');
    await expect(cards.getByRole('listitem')).toHaveCount(2);
    const text = await page.locator('.docs-article > p').first().boundingBox();
    const block = await cards.boundingBox();
    expect(Math.abs(block!.x - text!.x)).toBeLessThan(1);
    expect(Math.abs(block!.width - text!.width)).toBeLessThan(1);
    const [first, second] = await Promise.all([0, 1].map(index => cards.getByRole('listitem').nth(index).boundingBox()));
    expect(second!.y > first!.y).toBe(width === 390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const card = page.locator('.docs-cards').getByRole('listitem').first();
  const box = await card.boundingBox();
  await card.click({ position: { x: box!.width / 2, y: box!.height - 8 } });
  await expect(page).toHaveURL(/\/docs\/guides\/configure#choose-a-port$/);
});
