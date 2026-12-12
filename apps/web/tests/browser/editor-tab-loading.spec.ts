import { expect, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

async function holdEditorModule(page: Page) {
  const { promise, resolve } = Promise.withResolvers<void>();
  const matchModule = (url: URL) => url.pathname === '/src/features/syntax-editor/pages/index.ts';
  await page.route(matchModule, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

async function openPageWithPausedClock(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
});

for (const startPath of ['/', '/analyzer']) {
  test(`the Editor tab shows delayed feedback from ${startPath}`, async ({ page, isMobile }) => {
    const finishModule = await holdEditorModule(page);
    const samplesResponse = Promise.withResolvers<void>();
    await page.route('**/api/editor/samples', async (route) => {
      await samplesResponse.promise;
      await route.fulfill({ json: samples });
    });
    await openPageWithPausedClock(page, startPath);

    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    const editor = nav.getByRole('link', { name: 'Editor', exact: true });
    const spinner = editor.getByTestId('editor-tab-spinner');
    const label = editor.getByText('Editor', { exact: true });
    const linkPositions = () =>
      nav.getByRole('link').evaluateAll((links) =>
        links.map((link) => {
          const { x, width } = link.getBoundingClientRect();
          return { x, width };
        }),
      );

    await expect(editor).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const offset = await label.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const [text] = range.getClientRects();
      const tab = element.getBoundingClientRect();
      return text.left - tab.left - (tab.right - text.right);
    });
    expect(Math.abs(offset)).toBeLessThan(1);
    const positions = await linkPositions();
    if (startPath === '/') await editor.press('Enter');
    else if (isMobile) await editor.tap();
    else await editor.click();

    await expect(editor).toHaveAttribute('aria-busy', 'true');
    await expect(label).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await page.clock.runFor(199);
    await expect(spinner).toBeHidden();
    await page.clock.runFor(1);
    await expect(spinner).toBeVisible();
    await expect(label).toBeVisible();
    expect(await linkPositions()).toEqual(positions);
    await expect(page).toHaveURL(startPath);

    finishModule();
    const structure = page.getByRole('region', { name: 'Sentence structure' });
    await expect(structure.getByRole('status')).toHaveText('Loading sample sentences…');
    await expect(editor).toHaveAttribute('aria-current', 'page');
    await expect(editor).not.toHaveAttribute('aria-busy', 'true');
    await expect(spinner).toBeHidden();

    await page.clock.resume();
    samplesResponse.resolve();
    await expect(page).toHaveURL(`/editor/sample/${samples[0].id}`);
    await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  });
}

test('opening the editor before the delay expires skips the spinner', async ({ page }) => {
  const finishModule = await holdEditorModule(page);
  await openPageWithPausedClock(page, '/analyzer');
  const editor = page.getByRole('navigation').getByRole('link', { name: 'Editor', exact: true });
  const spinner = editor.getByTestId('editor-tab-spinner');

  await editor.press('Enter');
  await expect(editor).toHaveAttribute('aria-busy', 'true');
  await page.clock.runFor(100);
  await expect(spinner).toBeHidden();

  finishModule();
  await expect(editor).toHaveAttribute('aria-current', 'page');
  await page.clock.runFor(200);
  await expect(spinner).toBeHidden();
});

test('choosing another tab cancels the pending editor transition', async ({ page }) => {
  const finishModule = await holdEditorModule(page);
  await openPageWithPausedClock(page, '/analyzer');
  const nav = page.getByRole('navigation');
  const editor = nav.getByRole('link', { name: 'Editor', exact: true });
  const sentences = nav.getByRole('link', { name: 'Sentences', exact: true });
  const spinner = editor.getByTestId('editor-tab-spinner');

  await editor.press('Enter');
  await expect(editor).toHaveAttribute('aria-busy', 'true');
  await page.clock.runFor(200);
  await expect(spinner).toBeVisible();

  await sentences.press('Enter');
  await expect(editor).not.toHaveAttribute('aria-busy', 'true');
  await expect(spinner).toBeHidden();
  await expect(sentences).toHaveAttribute('aria-current', 'page');

  await editor.press('Enter');
  await expect(editor).toHaveAttribute('aria-busy', 'true');
  await expect(spinner).toBeHidden();
  finishModule();
  await expect(editor).toHaveAttribute('aria-current', 'page');
});
