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
    await expect(main.locator('details[name="home-faq"]')).toHaveCount(4);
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
