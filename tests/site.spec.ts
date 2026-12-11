import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releases as catalog } from '../src/catalog';

const products = ['combine', 'trellis', 'glasshouse', 'mimir', 'langchain-codex-plus', 'langchain-claude-code'];
const entries = [catalog.combine, catalog.trellis, catalog.glasshouse, catalog.mimir, catalog.codex, catalog.claude];

test('every product has its release or Coming soon without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tools for building with agents.');
    await page.getByRole('link', { name: 'Browse downloads' }).click();
    await expect(page).toHaveURL(/\/downloads\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Downloads');
    await expect(page.getByRole('group', { name: /filter products/i })).toHaveCount(0);
    for (let i = 0; i < products.length; i++) {
      const card = page.locator(`#${products[i]}`);
      const release = entries[i];
      if (!release) {
        await expect(card.getByText('Coming soon', { exact: true })).toBeVisible();
        await expect(card.getByRole('link', { name: /download|releases|pypi/i })).toHaveCount(0);
      } else {
        const links = await card.locator('a').evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href')));
        expect(links).toContain(release.url);
        for (const item of release.downloads ?? []) expect(links).toContain(item.url);
        if (release.preview) expect(links).toContain(release.preview.url);
      }
    }
    await page.goto('/downloads/#glasshouse');
    await expect(page.locator(':target')).toHaveAttribute('id', 'glasshouse');
  } finally { await context.close(); }
});

test('keyboard skip, filters, and platform choices work after hydration', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/downloads/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const python = page.getByRole('button', { name: 'Python libraries' });
  await python.focus();
  await page.keyboard.press('Space');
  await expect(python).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mimir')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('2 projects');
  await page.getByRole('button', { name: 'All products' }).click();
  await expect(page.getByRole('status')).toHaveText('6 projects');
  const firstBuild = catalog.trellis?.downloads?.[0];
  if (firstBuild) {
    const picker = page.locator('#trellis summary');
    await picker.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', { name: firstBuild.label, exact: true })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('public pages have no WCAG A/AA axe violations', async ({ page }) => {
  for (const route of ['/', '/downloads/']) {
    await page.goto(route);
    if (route === '/downloads/' && catalog.trellis) await page.locator('#trellis summary').click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  }
});

for (const width of [320, 390, 768, 1440]) {
  test(`home and downloads reflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/downloads/']) {
      await page.goto(route);
      const doc = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(doc.scroll).toBeLessThanOrEqual(doc.client);
    }
  });
}

test('unknown URLs do not serve a client-side app fallback', async ({ request }) => {
  const response = await request.get('/not-a-page/');
  expect(response.status()).toBe(404);
});
