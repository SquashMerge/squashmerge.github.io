import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const docs = [
  { path: '/privacy/', title: 'Privacy Policy' },
  { path: '/terms/', title: 'Terms of Service' },
] as const;

for (const route of ['/', '/downloads/', '/privacy/', '/terms/', '/404.html']) {
  test(`footer on ${route} exposes both legal documents without JavaScript`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      const footer = page.getByRole('contentinfo');
      await expect(footer.getByRole('link')).toHaveText(docs.map(({ title }) => title));
      if (route !== '/404.html') {
        const header = page.getByRole('banner');
        await expect(header.getByRole('link', { name: 'SquashMerge home' })).toHaveAttribute('href', '/');
        await expect(header.getByRole('link', { name: 'Downloads' })).toHaveAttribute('href', '/downloads/');
        await expect(header.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/SquashMerge');
      }
      for (const { path, title } of docs) {
        const link = footer.getByRole('link', { name: title, exact: true });
        await expect(link).toHaveAttribute('href', path);
        if (route === path) await expect(link).toHaveAttribute('aria-current', 'page');
        else await expect(link).not.toHaveAttribute('aria-current', 'page');
      }
      const next = route === '/privacy/' ? docs[1] : docs[0];
      await footer.getByRole('link', { name: next.title, exact: true }).focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`${next.path}$`));
      await expect(page.getByRole('heading', { name: next.title, level: 1 })).toBeVisible();
    } finally { await context.close(); }
  });
}

for (const { path, title } of docs) {
  test(`${title} is a standalone, script-free, accessible document`, async ({ page, request, baseURL }) => {
    expect((await request.head(path)).status()).toBe(200);
    const foreignRequests: string[] = [];
    const siteOrigin = new URL(baseURL!).origin;
    page.on('request', (r) => {
      if (new URL(r.url()).origin !== siteOrigin) foreignRequests.push(r.url());
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page).toHaveTitle(`${title} — SquashMerge`);
    await expect(page.locator('script')).toHaveCount(0);
    const article = page.getByRole('article');
    await expect(article.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    await expect(article.getByRole('heading', { name: 'Contact', level: 2 })).toBeVisible();
    expect(foreignRequests).toEqual([]);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const doc = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(doc.scroll).toBeLessThanOrEqual(doc.client);
    }
  });
}
