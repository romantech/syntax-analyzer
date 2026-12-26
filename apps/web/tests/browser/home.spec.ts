import { expect, test } from '@playwright/test';

for (const [language, analyze, edit, generate] of [
  ['ko', /분석/, /편집/, /생성/],
  ['en', /analyze/i, /edit/i, /generate/i],
  ['ja', /分析/, /編集|エディター/, /生成/],
  ['zh-Hans', /分析/, /编辑/, /生成/],
] as const) {
  test(`home links identify their destinations by name (${language})`, async ({ page }) => {
    await page.addInitScript(
      (language) => localStorage.setItem('syntax-analyzer-language', language),
      language,
    );
    await page.goto('/');

    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: analyze })).toHaveAttribute('href', '/analyzer');
    await expect(main.getByRole('link', { name: edit })).toHaveAttribute('href', '/editor');
    await expect(main.getByRole('link', { name: generate })).toHaveAttribute(
      'href',
      '/analyzer?generate=1',
    );
  });
}
