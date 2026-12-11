import { expect, type Page, test } from '@playwright/test';

const savedSentence = 'We stayed.';
const secondSentence = 'They left.';
const draft = 'The train arrived.';
const storageError = "Couldn't save changes to your sentences in this browser.";

const editLink = (page: Page, sentence: string) =>
  page.getByRole('link', { name: `Edit sentence: ${sentence}` });
const confirm = (page: Page, name: string) =>
  page.getByRole('alertdialog').getByRole('button', { name, exact: true }).click();

async function rejectUserSentenceWrites(page: Page) {
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === 'userAnalysisList') {
        throw new DOMException('Test storage quota exceeded', 'QuotaExceededError');
      }
      return setItem.call(this, key, value);
    };
  });
}

test.beforeEach(async ({ context, page }) => {
  await context.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/analyzer');
  await page.evaluate(() => {
    const records = [
      { id: 'stayed', sentence: ['We', 'stayed', '.'] },
      { id: 'left', sentence: ['They', 'left', '.'] },
    ].map(({ id, sentence }, index) => ({
      id,
      source: 'user',
      sentence,
      createdAt: '2026-12-01T00:00:00.000Z',
      rootSegment: {
        id: index + 1,
        begin: 0,
        end: sentence.length,
        constituents: [],
        children: [],
      },
      isAnalyzedByGPT: false,
    }));
    localStorage.setItem('userAnalysisList', JSON.stringify(records));
  });
  await page.reload();
  await expect(editLink(page, savedSentence)).toBeVisible();
  await expect(editLink(page, secondSentence)).toBeVisible();
});

for (const action of [
  { button: 'Add to list', confirmation: 'Add', success: 'Sentence added to your list.' },
  { button: 'Analyze', confirmation: 'Analyze', success: 'Sentence analyzed' },
]) {
  test(`failed ${action.button} keeps the input and saved sentences`, async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'English sentence' });
    await input.fill(draft);
    await rejectUserSentenceWrites(page);
    await page.getByRole('button', { name: action.button, exact: true }).click();
    await confirm(page, action.confirmation);

    await expect(page.getByText(storageError, { exact: true })).toBeVisible();
    await expect(page).toHaveURL('/analyzer');
    await expect(input).toHaveValue(draft);
    await expect(page.getByText(action.success, { exact: true })).toBeHidden();
    await expect(editLink(page, draft)).toBeHidden();
    await expect(editLink(page, savedSentence)).toBeVisible();
    await expect(editLink(page, secondSentence)).toBeVisible();

    await page.reload();
    await expect(editLink(page, savedSentence)).toBeVisible();
    await expect(editLink(page, secondSentence)).toBeVisible();
    await expect(editLink(page, draft)).toBeHidden();
  });
}

for (const action of [
  { button: `Delete sentence: ${savedSentence}`, confirmation: 'Delete' },
  { button: 'Delete all', confirmation: 'Delete all' },
]) {
  test(`failed ${action.confirmation} leaves the saved sentences visible after reload`, async ({
    page,
  }) => {
    await rejectUserSentenceWrites(page);
    await page.getByRole('button', { name: action.button, exact: true }).press('Enter');
    await confirm(page, action.confirmation);

    await expect(page.getByText(storageError, { exact: true })).toBeVisible();
    await expect(editLink(page, savedSentence)).toBeVisible();
    await expect(editLink(page, secondSentence)).toBeVisible();
    await page.reload();
    await expect(editLink(page, savedSentence)).toBeVisible();
    await expect(editLink(page, secondSentence)).toBeVisible();
  });
}

test('failed tag save keeps the draft and a retry saves the same sentence with another tab open', async ({
  context,
  page,
  isMobile,
}) => {
  await editLink(page, savedSentence).click();
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const subjectLabel = structure.locator('[data-constituent-label="subject"]');
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const saveTags = async () => {
    await save.click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
  };
  if (isMobile) {
    await page.getByRole('button', { name: 'Choose a tag' }).tap();
    await page
      .getByRole('dialog', { name: 'Choose a tag' })
      .getByRole('button', { name: 'Subject', exact: true })
      .tap();
    await structure.getByRole('button', { name: 'Word 1: We' }).tap();
    await page.getByRole('button', { name: 'Apply', exact: true }).tap();
  } else {
    await page
      .getByRole('region', { name: /^General/ })
      .getByRole('button', { name: 'Subject', exact: true })
      .click();
    await structure.getByText('We', { exact: true }).click();
  }

  const storedSetItem = await page.evaluateHandle(() => Storage.prototype.setItem);
  await rejectUserSentenceWrites(page);
  await saveTags();
  await expect(page.getByText(storageError, { exact: true })).toBeVisible();
  await expect(page.getByText('Tags saved', { exact: true })).toBeHidden();
  await expect(subjectLabel).toHaveCount(1);
  await expect(save).toBeEnabled();
  await page
    .getByRole('status', { name: storageError })
    .getByRole('button', { name: 'Close' })
    .click();

  const otherTab = await context.newPage();
  await otherTab.goto('/editor/user/stayed');
  await otherTab.reload();
  const otherStructure = otherTab.getByRole('region', { name: 'Sentence structure' });
  await expect(otherStructure.getByText('We', { exact: true })).toBeVisible();
  await expect(otherStructure.locator('[data-constituent-label="subject"]')).toHaveCount(0);

  // Hold the notification in the editing tab so the retry must read the latest stored list.
  await page.evaluate(() => {
    window.addEventListener('storage', (event) => event.stopImmediatePropagation(), true);
  });
  await otherTab.goto('/analyzer');
  await otherTab.getByRole('textbox', { name: 'English sentence' }).fill(draft);
  await otherTab.getByRole('button', { name: 'Add to list' }).click();
  await confirm(otherTab, 'Add');
  await expect(editLink(otherTab, draft)).toBeVisible();

  await page.evaluate((setItem) => {
    Storage.prototype.setItem = setItem;
  }, storedSetItem);
  await storedSetItem.dispose();
  await page.bringToFront();
  await saveTags();
  await expect(page.getByText('Tags saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(subjectLabel).toHaveCount(1);
  await expect(save).toBeDisabled();
  await otherTab.bringToFront();
  await otherTab.reload();
  await expect(editLink(otherTab, draft)).toBeVisible();
  await expect(editLink(otherTab, savedSentence)).toBeVisible();
  await expect(editLink(otherTab, secondSentence)).toBeVisible();
});
