import { expect, type Page, test } from '@playwright/test';

async function openSample(page: Page) {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/editor/sample/0');
  return page.getByRole('region', { name: 'Sentence structure' });
}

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

  await page
    .getByRole('region', { name: /^General/ })
    .getByRole('button', { name: 'Subject', exact: true })
    .click();
  const drag = (start: number, end: number) => word(start).dragTo(word(end));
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

  await drag(0, 2);
  await expect(subjects).toHaveCount(initialCount + 1);
  await expect(undo).toBeEnabled();

  await drag(1, 2);
  await expect(page.getByRole('alert')).toHaveText('Phrases and clauses cannot cross');
  await expect(subjects).toHaveCount(initialCount + 1);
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
