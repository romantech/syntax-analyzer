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
    await expect(main.getByRole('link', { name: analyze })).toHaveAttribute(
      'href',
      `${pathPrefix}/analyzer`,
    );
    await expect(main.getByRole('link', { name: edit })).toHaveAttribute(
      'href',
      `${pathPrefix}/editor`,
    );
    await expect(main.getByRole('link', { name: generate })).toHaveAttribute(
      'href',
      `${pathPrefix}/analyzer?generate=1`,
    );
    await expect(main.locator('#faq-showcase button[aria-expanded]')).toHaveCount(4);
  });
}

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
