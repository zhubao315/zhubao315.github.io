import { test, expect } from '@playwright/test';

const AGENT_PAGES = [
  ['/agents/', 'AGENT HUB'],
  ['/agents/directory/', 'Find the right Agent'],
  ['/agents/workflows/', '连成一个任务'],
  ['/agents/skills/', 'Skills as Assets'],
  ['/agents/architecture/', '一套运行时'],
  ['/agents/security/', '权限与审计'],
];

test.describe('Agent Hub (R2)', () => {
  for (const [path, marker] of AGENT_PAGES) {
    test(`page renders: ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('h1')).toContainText(marker);
    });
  }

  test('primary nav exposes AGENTS entry (desktop + mobile)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.primary-nav a[href="/agents/"]')).toHaveCount(1);
    await expect(page.locator('.footer-nav a[href="/agents/"]')).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.locator('.mobile-menu summary').click();
    await expect(page.locator('.mobile-link[href="/agents/"]')).toBeVisible();
  });

  test('homepage Agent Hub entry links to the hub', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('.hub-cta[href="/agents/"]');
    await expect(cta).toBeVisible();
    await expect(cta).toContainText('AGENT HUB');
  });

  test('directory renders all registry agents and filters work', async ({ page }) => {
    await page.goto('/agents/directory/');
    const cards = page.locator('#dir-grid .agents-card');
    await expect(cards).toHaveCount(14);
    await expect(page.locator('#dir-count')).toContainText('14 / 14');

    await page.selectOption('#f-category', 'MEASURE');
    await expect(page.locator('#dir-grid .agents-card:not([hidden])')).toHaveCount(1);
    await expect(page.locator('#dir-count')).toContainText('1 / 14');

    await page.selectOption('#f-category', '');
    await page.selectOption('#f-status', 'BLOCKED');
    await expect(page.locator('#dir-count')).toContainText('1 / 14');

    await page.click('#f-reset');
    await expect(page.locator('#dir-count')).toContainText('14 / 14');
  });

  test('directory deep link applies category filter', async ({ page }) => {
    await page.goto('/agents/directory/?category=CREATE');
    await expect(page.locator('#dir-count')).toContainText('4 / 14');
  });

  test('directory search filters text and shareable URL state (U1)', async ({ page }) => {
    await page.goto('/agents/directory/');
    await page.fill('#f-search', '跑步');
    await expect(page.locator('#dir-count')).toContainText('1 / 14');
    await expect.poll(() => page.url()).toContain('q=');
    // Shared link restores state on load.
    await page.goto(page.url());
    await expect(page.locator('#f-search')).toHaveValue('跑步');
    await expect(page.locator('#dir-count')).toContainText('1 / 14');
    // Reset clears both search and URL.
    await page.click('#f-reset');
    await expect(page.locator('#dir-count')).toContainText('14 / 14');
    expect(page.url()).not.toContain('q=');
  });

  test('honesty: hub states static portal, no fake runtime claims', async ({ page }) => {
    await page.goto('/agents/');
    await expect(page.locator('.agents-banner')).toContainText('静态能力门户');
    await expect(page.locator('.agents-banner')).toContainText('尚未对本页接入');
  });

  test('copy button copies task template and announces via live region', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/agents/');
    const button = page.locator('.copy-button').first();
    await button.click();
    await expect(button).toHaveAttribute('data-copied', '');
    const tip = page.locator('.copy .tip').first();
    await expect(tip).toContainText('已复制');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain('跑步训练');
  });

  test('security page lists eight red lines', async ({ page }) => {
    await page.goto('/agents/security/');
    await expect(page.locator('.agents-redlines li')).toHaveCount(12); // 8 red lines + 4 disclosed boundaries
  });

  test('mobile layout: subnav visible, no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/agents/directory/');
    await expect(page.locator('.agents-subnav')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
