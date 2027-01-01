import { expect, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

test('copies the whole current sentence including punctuation', async ({ page, isMobile }) => {
  const copied: string[] = [];
  await page.exposeFunction('captureSentence', (text: string) => copied.push(text));
  await page.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(window, 'captureSentence') },
    });
  });
  await page.goto(`/editor/sample/${samples[0].id}`);
  const button = page.getByRole('button', { name: 'Copy sentence', exact: true });
  await expect(button).toBeVisible();
  if (isMobile) await button.tap();
  else await button.press('Enter');
  await expect(page.getByText('Copied to the clipboard', { exact: true })).toBeVisible();
  expect(copied).toEqual([
    'Global warming is a significant issue that needs our immediate attention.',
  ]);
  await page.goto(`/editor/sample/${samples[1].id}`);
  await button.click();
  await expect.poll(() => copied.at(-1)).toBe('The idea that she proposed was innovative.');
});

test('reports a clipboard failure without showing success', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
  });
  await page.goto(`/editor/sample/${samples[0].id}`);
  await page.getByRole('button', { name: 'Copy sentence', exact: true }).click();
  await expect(page.getByText("Couldn't copy the sentence", { exact: true })).toBeVisible();
  await expect(page.getByText('Copied to the clipboard', { exact: true })).toBeHidden();
});
