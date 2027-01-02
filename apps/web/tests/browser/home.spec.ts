import { expect, test } from '@playwright/test';

for (const [language, pathPrefix, analyze, edit, generate, titlePattern] of [
  ['ko', '', /분석/, /편집/, /생성/, /영어 구문 분석기/],
  ['en', '/en', /analyze/i, /edit/i, /generate/i, /Syntax Analyzer/],
  ['ja', '/ja', /分析/, /編集|エディター/, /生成/, /英語構文アナライザー/],
  ['zh-Hans', '/zh-Hans', /分析/, /编辑/, /生成/, /英语句法分析器/],
] as const) {
  test(`localized home route renders ${language} links, FAQ, and SEO metadata`, async ({
    page,
  }) => {
    await page.goto(pathPrefix || '/');

    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page).toHaveTitle(titlePattern);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://syntax-analyzer.romantech.net${pathPrefix || '/'}`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="ko"]')).toHaveAttribute(
      'href',
      'https://syntax-analyzer.romantech.net/',
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      'https://syntax-analyzer.romantech.net/en',
    );
    await expect
      .poll(() => page.locator('script#seo-structured-data').textContent())
      .toContain('"@type":"FAQPage"');

    const main = page.getByRole('main');
    for (const section of ['hero', 'analyzer']) {
      await expect(
        main.locator(`#${section}-showcase`).getByRole('link', { name: analyze }),
      ).toHaveAttribute('href', `${pathPrefix}/analyzer`);
    }
    await expect(main.getByRole('link', { name: edit })).toHaveAttribute(
      'href',
      `${pathPrefix}/editor`,
    );
    await expect(main.getByRole('link', { name: generate })).toHaveAttribute(
      'href',
      `${pathPrefix}/analyzer?generate=1`,
    );
    await expect(main.locator('#faq-showcase button[aria-expanded]')).toHaveCount(4);
    const previews = main.getByRole('img');
    await expect(previews).toHaveCount(3);
    for (const preview of await previews.all()) {
      await preview.scrollIntoViewIfNeeded();
      await expect
        .poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
  });
}

test('moving through the showcases takes keyboard focus to each heading and into the FAQ', async ({
  page,
  browserName,
}) => {
  await page.goto('/en');
  const main = page.getByRole('main');
  const next = main.getByRole('button', { name: 'Scroll down' });
  const headings = main.getByRole('heading', { level: 2 });
  await expect(next).toHaveCount(4);
  for (let index = 0; index < 4; index++) {
    await expect(next.nth(index)).toHaveAccessibleDescription(
      ((await headings.nth(index).textContent()) ?? '').replace(/\s+/g, ' '),
    );
    await next.nth(index).press('Enter');
    await expect(headings.nth(index)).toBeFocused();
    await expect(headings.nth(index)).toBeInViewport();
  }

  const questions = main.locator('#faq-showcase button[aria-expanded]');
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(questions.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(questions.first()).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(questions.nth(1)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(questions.first()).toHaveAttribute('aria-expanded', 'false');
  await expect(questions.nth(1)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Space');
  await expect(questions.nth(1)).toHaveAttribute('aria-expanded', 'false');
});

test('Back restores the showcase link used to leave home', async ({ page }) => {
  await page.goto('/en');
  const action = page.getByRole('main').getByRole('link', { name: 'Open the syntax editor' });
  await action.scrollIntoViewIfNeeded();
  await action.press('Enter');
  await expect(page).toHaveURL(/\/en\/editor/);
  await page.goBack();
  await expect(action).toBeFocused();
  await expect(action).toBeInViewport();
});

test('short viewports keep the next button clear of the preview and action', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  await page.goto('/en');
  const section = page.locator('#analyzer-showcase');
  const button = section.getByRole('button', { name: 'Scroll down' });
  await button.scrollIntoViewIfNeeded();
  const top = await button.evaluate((el) => el.getBoundingClientRect().top);
  for (const role of ['img', 'link'] as const) {
    const bottom = await section
      .getByRole(role)
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom).toBeLessThan(top);
  }
});

test('a missing preview leaves the localized description and action available', async ({
  page,
}) => {
  await page.route('**/*.webp', (route) => route.abort());
  await page.goto('/en');
  const section = page.locator('#analyzer-showcase');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByText('The preview could not be loaded.')).toBeVisible();
  await expect(section.getByText(/the full subject is/)).toBeVisible();
  await section.getByRole('link', { name: 'Analyze a sentence' }).click();
  await expect(page).toHaveURL('/en/analyzer');
});

test('root route stays Korean even in an English browser and switches URL on language change', async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(page).toHaveTitle(/영어 구문 분석기/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI 영어 구문 분석기');

  await page.getByRole('button', { name: /언어 변경/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();

  await expect(page).toHaveURL('/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(/Syntax Analyzer/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI English Syntax Analyzer');

  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');

  await context.close();
});

test('language suggestion banner offers switching to the browser language and persists dismissal', async ({
  browser,
}) => {
  const switchContext = await browser.newContext({ locale: 'en-US' });
  const switchPage = await switchContext.newPage();

  await switchPage.goto('/analyzer');
  await expect(switchPage.locator('html')).toHaveAttribute('lang', 'ko');
  const banner = switchPage.getByRole('complementary', { name: 'Language suggestion' });
  await expect(banner).toBeVisible();
  await expect(banner).toHaveAttribute('lang', 'en');
  const switchLink = banner.getByRole('link', { name: 'View in English' });
  await expect(switchLink).toHaveAttribute('href', '/en/analyzer');
  await switchLink.click();

  await expect(switchPage).toHaveURL('/en/analyzer');
  await expect(switchPage.locator('html')).toHaveAttribute('lang', 'en');
  await expect(banner).toBeHidden();
  await switchContext.close();

  const dismissContext = await browser.newContext({ locale: 'ja-JP' });
  const dismissPage = await dismissContext.newPage();

  await dismissPage.goto('/');
  const jaBanner = dismissPage.getByRole('complementary', { name: '言語の提案' });
  await expect(jaBanner).toBeVisible();
  await expect(jaBanner.getByRole('link', { name: '日本語で見る' })).toHaveAttribute('href', '/ja');
  await jaBanner.getByRole('button', { name: '言語の提案を閉じる' }).click();
  await expect(jaBanner).toBeHidden();

  await dismissPage.reload();
  await expect(dismissPage.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(jaBanner).toBeHidden();
  await dismissContext.close();
});

test('unknown localized routes render the 404 screen instead of redirecting to themselves', async ({
  page,
}) => {
  await page.goto('/zh-Hans/does-not-exist');
  await expect(page).toHaveURL('/zh-Hans/does-not-exist');
  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: '找不到此页面' })).toBeVisible();

  await page.goto('/zh-hans/does-not-exist');
  await expect(page).toHaveURL('/zh-Hans/does-not-exist');
  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: '找不到此页面' })).toBeVisible();
});
