import assert from 'node:assert/strict';
import { expect, type Page, test } from '@playwright/test';
import editorSamples from '../../../api/data/editor-samples.json' with { type: 'json' };

const sample = editorSamples[0];
const saved = {
  ...sample,
  id: 'untagged-sentence',
  source: 'user',
  isAnalyzedByGPT: false,
  rootSegment: { ...sample.rootSegment, constituents: [], children: [] },
};
const tooLong = {
  ...saved,
  id: 'long-sentence',
  sentence: [...Array<string>(48).fill('word'), '.'],
  rootSegment: { ...saved.rootSegment, end: 49 },
};
const result = { ...sample, id: 'api-result', source: 'user', isAnalyzedByGPT: true };
const editorUrl = `/editor/user/${saved.id}`;

const analyze = (page: Page) => page.getByRole('button', { name: 'Analyze with AI', exact: true });
const sentenceRegion = (page: Page) => page.getByRole('region', { name: 'Sentence structure' });
const tag = (page: Page, label: string) =>
  sentenceRegion(page).locator(`[data-constituent-label="${label}"]`);
const saveTags = (page: Page) => page.getByRole('button', { name: 'Save tags', exact: true });
const storedSentences = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('userAnalysisList') ?? '[]'));

async function startAnalysis(page: Page) {
  await analyze(page).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText('Analyzing this sentence will use one analysis credit.');
  await confirmation.getByRole('button', { name: 'Analyze', exact: true }).click();
}

async function tagFirstWord(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Choose a tag', exact: true }).tap();
    await page.getByRole('dialog').getByRole('button', { name: 'Subject', exact: true }).tap();
    await sentenceRegion(page).getByRole('button', { name: 'Word 1: Global' }).tap();
    await page.getByRole('button', { name: 'Apply', exact: true }).tap();
  } else {
    await page
      .getByRole('region', { name: /^General/ })
      .getByRole('button', { name: 'Subject', exact: true })
      .click();
    await sentenceRegion(page).getByText('Global', { exact: true }).click();
  }
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript(
    (records) => {
      if (!localStorage.getItem('syntax-analyzer-language')) {
        localStorage.setItem('syntax-analyzer-language', 'en');
      }
      if (!localStorage.getItem('userAnalysisList')) {
        localStorage.setItem('userAnalysisList', JSON.stringify(records));
      }
    },
    [saved, tooLong],
  );
});

test('the Korean AI button and remaining count fit side by side', async ({ page, isMobile }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
  );
  await page.goto(editorUrl);

  const button = page.getByRole('button', { name: 'AI로 분석하기', exact: true });
  const remaining = page.getByText('남은 분석 횟수 10회', { exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(button.locator('svg')).toBeVisible();
  await expect(remaining).toBeInViewport({ ratio: 1 });
  const [buttonBounds, remainingBounds] = await Promise.all([
    button.boundingBox(),
    remaining.boundingBox(),
  ]);
  assert(buttonBounds && remainingBounds);
  expect(remainingBounds.x).toBeGreaterThanOrEqual(buttonBounds.x + buttonBounds.width);
  expect(remainingBounds.y).toBeLessThan(buttonBounds.y + buttonBounds.height);
  if (isMobile) {
    const toggleLabel = await page.getByText('약칭', { exact: true }).boundingBox();
    expect(buttonBounds.x).toBeCloseTo(toggleLabel?.x ?? Number.NaN, 1);
  }
});

test('AI analysis auto-saves the same sentence and keeps undo and redo', async ({
  page,
  isMobile,
}) => {
  let remaining = 3;
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: remaining, random_sentence: 20 } }),
  );
  await page.route('**/api/analyzer', (route) => {
    remaining -= 1;
    return route.fulfill({ json: result });
  });

  await page.goto(editorUrl);
  await expect(sentenceRegion(page).getByText('Analyses remaining: 3')).toBeVisible();
  await analyze(page).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Analyses remaining: 3');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(analyze(page)).toBeFocused();
  const request = page.waitForRequest('**/api/analyzer');
  await startAnalysis(page);
  expect((await request).postDataJSON().sentence).toEqual(saved.sentence);
  await expect(tag(page, 'verb').first()).toBeVisible();
  await expect(analyze(page)).toBeHidden();
  await expect(saveTags(page)).toBeDisabled();
  const analyzed = await storedSentences(page);
  expect(analyzed).toEqual([
    { ...saved, rootSegment: expect.any(Object), isAnalyzedByGPT: true },
    tooLong,
  ]);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(tag(page, 'verb')).toHaveCount(0);
  await expect(saveTags(page)).toBeEnabled();
  expect(await storedSentences(page)).toEqual(analyzed);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(tag(page, 'verb').first()).toBeVisible();
  await expect(saveTags(page)).toBeDisabled();
  if (isMobile) await page.getByRole('button', { name: 'Sentence list', exact: true }).click();
  await expect(
    page.locator('a[aria-current="page"]').getByText('AI', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(tag(page, 'verb').first()).toBeVisible();
  await expect(analyze(page)).toBeHidden();
  const records = await storedSentences(page);
  expect(records).toHaveLength(2);
  expect(records[0]).toMatchObject({
    id: saved.id,
    createdAt: saved.createdAt,
    sentence: saved.sentence,
    isAnalyzedByGPT: true,
  });
});

test('a delayed analysis preserves manual tags added while it was running', async ({
  page,
  isMobile,
}) => {
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 3, random_sentence: 20 } }),
  );
  const { promise, resolve: finishAnalysis } = Promise.withResolvers<void>();
  await page.route('**/api/analyzer', async (route) => {
    await promise;
    await route.fulfill({ json: result });
  });

  await page.goto(editorUrl);
  await startAnalysis(page);
  try {
    await expect(
      sentenceRegion(page).getByRole('button', { name: 'Analyzing the sentence' }),
    ).toBeDisabled();
    await tagFirstWord(page, isMobile);
    await expect(tag(page, 'subject')).toHaveCount(1);
  } finally {
    finishAnalysis();
  }
  await expect(
    page.getByText('The sentence changed, so the analysis could not be applied.'),
  ).toBeVisible();
  await expect(tag(page, 'verb')).toHaveCount(0);
  await expect(tag(page, 'subject')).toHaveCount(1);
  await expect(saveTags(page)).toBeEnabled();
  expect(await storedSentences(page)).toEqual([saved, tooLong]);
});

test('failed auto-save leaves the AI result editable for a manual retry', async ({ page }) => {
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 3 } }),
  );
  await page.route('**/api/analyzer', (route) => route.fulfill({ json: result }));
  await page.goto(editorUrl);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'userAnalysisList') {
        Storage.prototype.setItem = setItem;
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
  });
  await startAnalysis(page);
  await expect(page.getByText(/Couldn't save changes to your sentences/)).toBeVisible();
  await expect(tag(page, 'verb').first()).toBeVisible();
  expect(await storedSentences(page)).toEqual([saved, tooLong]);
  await saveTags(page).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Tags saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(tag(page, 'verb').first()).toBeVisible();
});

for (const action of ['changed', 'deleted']) {
  test(`a delayed analysis skips a sentence ${action} in another tab`, async ({
    context,
    page,
  }) => {
    await page.route('**/api/analyzer/remaining-counts', (route) =>
      route.fulfill({ json: { analysis: 3 } }),
    );
    const { promise, resolve: finishAnalysis } = Promise.withResolvers<void>();
    await page.route('**/api/analyzer', async (route) => {
      await promise;
      await route.fulfill({ json: result });
    });
    const otherTab = await context.newPage();
    await otherTab.goto('/analyzer');
    await page.bringToFront();
    await page.goto(editorUrl);
    const request = page.waitForRequest('**/api/analyzer');
    await startAnalysis(page);
    await request;
    const latest =
      action === 'deleted' ? [tooLong] : [{ ...saved, rootSegment: sample.rootSegment }, tooLong];
    try {
      await otherTab.evaluate(
        (records) => localStorage.setItem('userAnalysisList', JSON.stringify(records)),
        latest,
      );
      // Deliver the delayed response only after the editing tab can read the change.
      await expect.poll(() => storedSentences(page)).toEqual(latest);
    } finally {
      finishAnalysis();
    }
    await expect(
      page.getByText('The sentence changed, so the analysis could not be applied.'),
    ).toBeVisible();
    await expect(tag(page, 'verb')).toHaveCount(0);
    expect(await storedSentences(page)).toEqual(latest);
  });
}

test('manual edits cannot overwrite AI analysis saved in another tab', async ({
  page,
  context,
  isMobile,
}) => {
  await context.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 3 } }),
  );
  await page.goto(editorUrl);
  await tagFirstWord(page, isMobile);
  await expect(saveTags(page)).toBeEnabled();
  const otherTab = await context.newPage();
  await otherTab.route('**/api/analyzer', (route) => route.fulfill({ json: result }));
  await otherTab.goto(editorUrl);
  await startAnalysis(otherTab);
  await expect(tag(otherTab, 'verb').first()).toBeVisible();
  await page.bringToFront();
  await saveTags(page).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/This sentence was changed in another tab/)).toBeVisible();
  await expect(tag(page, 'subject')).toHaveCount(1);
  await expect(saveTags(page)).toBeEnabled();
  expect((await storedSentences(page))[0].isAnalyzedByGPT).toBe(true);
});

test('zero remaining analyses and long saved sentences explain why analysis is unavailable', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 900 });
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 0, random_sentence: 20 } }),
  );
  await page.goto(editorUrl);
  await expect(analyze(page)).toBeDisabled();
  await expect(sentenceRegion(page).getByText('Analyses remaining: 0')).toBeVisible();
  await expect(sentenceRegion(page).getByText(/reached today's analysis limit/)).toBeVisible();
  await page.goto(`/editor/user/${tooLong.id}`);
  await expect(analyze(page)).toBeDisabled();
  await expect(
    sentenceRegion(page).getByText('Use at most 48 words and punctuation marks combined'),
  ).toBeInViewport();
});

test('using the last analysis in the editor offers statistics after saving and reports the new balance', async ({
  page,
}) => {
  let calls = 0;
  await page.addInitScript(() => localStorage.setItem('mock-analytics-consent', 'off'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({
      json: route.request().headers()['x-analyzer-statistics']
        ? {
            analysis: 4,
            random_sentence: 30,
            explanation: 20,
            limits: { analysis: 20, random_sentence: 30, explanation: 20 },
          }
        : {
            analysis: 1 - calls,
            random_sentence: 20,
            explanation: 10,
            sharingAvailable: calls ? ['analysis'] : [],
          },
    }),
  );
  await page.route('**/api/analyzer', (route) => {
    calls++;
    return route.fulfill({ json: result });
  });
  await page.goto(editorUrl);
  await startAnalysis(page);
  await expect(analyze(page)).toBeHidden();
  await expect(tag(page, 'verb').first()).toBeVisible();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('You’ve used all your analyses');
  const beforeSharing = await storedSentences(page);
  await dialog.getByRole('checkbox', { name: /transfer usage statistics/ }).press('Space');
  await dialog.getByRole('button', { name: 'Share usage statistics' }).click();
  await expect(page.getByText('Analyses remaining: 4')).toBeVisible();
  expect(await storedSentences(page)).toEqual(beforeSharing);
  expect(calls).toBe(1);
});
