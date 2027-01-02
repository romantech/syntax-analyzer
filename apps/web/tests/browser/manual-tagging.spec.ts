import { expect, type Page, test } from '@playwright/test';

async function openSample(page: Page) {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/editor/sample/0');
  return page.getByRole('region', { name: 'Sentence structure' });
}

test('keyboard users can dismiss tag help, cancel a range and apply nested tags', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop keyboard selection');
  const region = await openSample(page);
  const subject = page
    .getByRole('region', { name: /^General/ })
    .getByRole('button', { name: 'Subject', exact: true });
  await subject.hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
  await subject.press('Enter');
  const first = region.getByRole('button', { name: 'Word 1: Global' });
  const second = region.getByRole('button', { name: 'Word 2: warming' });
  const third = region.getByRole('button', { name: 'Word 3: is' });
  const subjects = region.locator('[data-constituent-label="subject"]');
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await expect(second).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(third).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Phrases and clauses cannot cross');
  await expect(subjects).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  await third.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(subjects).toHaveCount(2);
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(subjects).toHaveCount(3);
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(subject).toHaveAttribute('aria-pressed', 'false');
  await expect(region.getByRole('button', { name: 'Save as image' })).toBeEnabled();
});

test('a duplicate drag shows feedback and leaves tags and undo history unchanged', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop drag interaction');
  const region = await openSample(page);
  const word = (index: number) => region.locator(`[data-token-index="${index}"]`);
  const subjects = region.locator('[data-constituent-label="subject"]');
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const duplicateNotice = page
    .getByRole('alert')
    .filter({ hasText: 'This tag is already applied' });

  const tags = page.getByRole('region', { name: /^General/ });
  const subject = tags.getByRole('button', { name: 'Subject', exact: true });
  await subject.click();
  await expect(subjects.first()).toBeVisible();
  const initialCount = await subjects.count();

  await word(1).hover();
  await expect(word(1)).not.toHaveCSS('cursor', 'not-allowed');
  await page.mouse.down();
  await word(0).hover();
  await expect(word(0)).toHaveCSS('cursor', 'not-allowed');
  await word(2).hover();
  await expect(word(2)).not.toHaveCSS('cursor', 'not-allowed');
  await word(0).hover();
  await page.mouse.up();

  await expect(duplicateNotice).toBeVisible();
  await expect(word(0)).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(word(1)).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(word(2)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(word(0)).not.toHaveCSS('cursor', 'not-allowed');
  await expect(subjects).toHaveCount(initialCount);
  await expect(undo).toBeDisabled();
  await expect(duplicateNotice).toBeHidden();
  await expect(word(0)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await word(0).click();
  await expect(subjects).toHaveCount(initialCount + 1);
  await tags.getByRole('button', { name: 'Verb', exact: true }).click();
  await word(0).hover();
  await expect(word(0)).not.toHaveCSS('cursor', 'not-allowed');
  await subject.click();
  await word(1).hover();
  await expect(word(1)).not.toHaveCSS('cursor', 'not-allowed');
  await word(0).hover();
  await expect(word(0)).toHaveCSS('cursor', 'not-allowed');

  await page.mouse.down();
  await word(2).hover();
  await expect(word(2)).not.toHaveCSS('cursor', 'not-allowed');
  await page.mouse.up();
  await expect(subjects).toHaveCount(initialCount + 2);
  await expect(undo).toBeEnabled();

  await word(1).dragTo(word(2));
  await expect(page.getByRole('alert')).toHaveText('Phrases and clauses cannot cross');
  await expect(subjects).toHaveCount(initialCount + 2);

  await tags.getByRole('button', { name: 'Determiner', exact: true }).click();
  await word(3).click();
  const containedArticle = region.locator(
    '[data-segment-begin="3"][data-segment-end="6"] [data-segment-begin="3"][data-segment-end="4"] [data-constituent-label="determiner"]',
  );
  await expect(containedArticle).toBeVisible();
});

test('touch users can reach all categories and finish tagging without applying a tag', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap interaction');
  const region = await openSample(page);
  const picker = page.getByRole('button', { name: /^Choose a tag/ });
  const dialog = page.getByRole('dialog', { name: 'Choose a tag' });
  const subject = dialog.getByRole('button', { name: 'Subject', exact: true });
  const exportButton = region.getByRole('button', { name: 'Save as image' });
  await picker.tap();
  await expect(dialog.getByRole('tab', { name: 'Clauses' })).toBeInViewport({ ratio: 1 });
  await subject.tap();
  await expect(exportButton).toBeDisabled();
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(exportButton).toBeEnabled();
  await picker.tap();
  await subject.tap();
  await picker.tap();
  await subject.tap();
  await expect(exportButton).toBeEnabled();
});

test('tap picker disables tags on the current range and re-enables them after deletion', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap interaction');
  const region = await openSample(page);
  const picker = page.getByRole('button', { name: /^Choose a tag/ });
  const dialog = page.getByRole('dialog', { name: 'Choose a tag' });
  const subject = dialog.getByRole('button', { name: 'Subject', exact: true });
  const verb = dialog.getByRole('button', { name: 'Verb', exact: true });
  const apply = page.getByRole('button', { name: 'Apply', exact: true });
  const verbLabel = region.locator(
    '[data-segment-begin="0"][data-segment-end="2"] > .constituent-labels [data-constituent-label="verb"]',
  );
  const selectRange = async () => {
    await region.getByRole('button', { name: 'Word 2: warming' }).tap();
    await region.getByRole('button', { name: 'Word 1: Global' }).tap();
  };

  await picker.tap();
  await subject.tap();
  await selectRange();
  await expect(apply).toBeDisabled();
  await expect(
    page.getByRole('status').filter({ hasText: 'This tag is already applied' }),
  ).toBeVisible();
  await picker.tap();
  await expect(subject).toBeDisabled();
  await expect(verb).toBeEnabled();
  await verb.tap();
  await expect(apply).toBeEnabled();
  await apply.tap();
  await expect(verbLabel).toHaveCount(1);

  await selectRange();
  await picker.tap();
  await expect(verb).toBeDisabled();
  await dialog.getByRole('button', { name: 'Close tag picker' }).tap();
  await expect(dialog).toBeHidden();
  // The dev-only Jotai toggle overlaps the first toolbar button at this viewport.
  await page.getByRole('button', { name: 'Delete tag', exact: true }).press('Enter');
  await verbLabel.tap();
  await expect(verbLabel).toHaveCount(0);

  await picker.tap();
  await verb.tap();
  await selectRange();
  await picker.tap();
  await expect(subject).toBeDisabled();
  await expect(verb).toBeEnabled();
  await dialog.getByRole('button', { name: 'Close tag picker' }).tap();
  await expect(dialog).toBeHidden();
  await apply.tap();
  await expect(verbLabel).toHaveCount(1);
});

for (const theme of ['light', 'dark']) {
  test(`a crossing tap range shows a persistent warning (${theme})`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile tap interaction');
    await page.addInitScript((mode) => {
      localStorage.setItem('syntax-analyzer-language', 'ko');
      localStorage.setItem('chakra-ui-color-mode', mode);
    }, theme);
    await page.clock.install();
    await page.goto('/editor/sample/0');
    await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));

    const region = page.getByRole('region', { name: '구문 문장' });
    const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
    const picker = toolbar.getByRole('button', { name: /^태그 선택/ });
    const apply = toolbar.getByRole('button', { name: '적용', exact: true });
    const cancel = toolbar.getByRole('button', { name: '선택 취소' });
    const undo = toolbar.getByRole('button', { name: '실행 취소', exact: true });
    const notice = toolbar.getByRole('alert');
    const start = region.getByRole('button', { name: '2번째 단어: warming' });
    const end = region.getByRole('button', { name: '3번째 단어: is' });

    await picker.tap();
    await page.getByRole('dialog').getByRole('button', { name: '동사', exact: true }).tap();
    await start.tap();
    await end.tap();
    await expect(notice).toBeHidden();
    await apply.tap();
    await expect(notice).toHaveText('기존 구·절과 범위가 교차해요. 선택 범위를 바꿔 주세요.');
    await expect(undo).toBeDisabled();
    await expect(toolbar.getByRole('status')).toContainText('warming is');
    await expect(start).toHaveAttribute('aria-pressed', 'true');
    await expect(end).toHaveAttribute('aria-pressed', 'true');
    await expect(notice).toBeInViewport({ ratio: 1 });
    await expect(picker).toBeInViewport({ ratio: 1 });
    await expect(apply).toBeInViewport({ ratio: 1 });
    await expect(cancel).toBeInViewport({ ratio: 1 });

    await page.clock.fastForward(2_000);
    await end.tap();
    await expect(notice).toBeVisible();
    await start.tap();
    await expect(notice).toBeHidden();

    await end.tap();
    await apply.tap();
    await expect(notice).toBeVisible();
    await cancel.tap();
    await expect(notice).toBeHidden();
    await expect(apply).toBeDisabled();

    await start.tap();
    await end.tap();
    await expect(notice).toBeHidden();
    await start.tap();
    await apply.tap();
    const containedVerb = region.locator(
      '[data-segment-begin="0"][data-segment-end="2"] [data-segment-begin="1"][data-segment-end="2"] [data-constituent-label="verb"]',
    );
    await expect(containedVerb).toHaveCount(1);
    await expect(undo).toBeEnabled();
  });
}
