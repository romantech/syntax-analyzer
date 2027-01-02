import assert from 'node:assert/strict';
import { expect, type Locator, type Page, test } from '@playwright/test';
import editorSamples from '../../../api/data/editor-samples.json' with { type: 'json' };

async function visibleBounds(locator: Locator) {
  const bounds = await locator.boundingBox();
  assert(bounds, 'Expected a visible element with a bounding box');
  return bounds;
}

async function expectCenteredTouchActions(first: Locator, second: Locator) {
  const [firstTarget, secondTarget, firstIcon, secondIcon] = await Promise.all([
    visibleBounds(first),
    visibleBounds(second),
    visibleBounds(first.locator('svg')),
    visibleBounds(second.locator('svg')),
  ]);
  expect(firstTarget).toMatchObject({ width: 44, height: 44 });
  expect(secondTarget).toMatchObject({ width: 44, height: 44 });
  expect(secondTarget.x).toBeGreaterThanOrEqual(firstTarget.x + firstTarget.width);
  expect(firstIcon.x + firstIcon.width / 2).toBeCloseTo(firstTarget.x + firstTarget.width / 2, 0);
  expect(secondIcon.x + secondIcon.width / 2).toBeCloseTo(
    secondTarget.x + secondTarget.width / 2,
    0,
  );
}

test('composer actions stay grouped across languages and narrow widths', async ({ page }) => {
  await page.goto('/analyzer');
  for (const language of ['ko', 'en', 'ja', 'zh-Hans']) {
    await page.evaluate((lang) => localStorage.setItem('syntax-analyzer-language', lang), language);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    const form = page
      .locator('form')
      .filter({ has: page.getByRole('textbox') })
      .first();
    const buttons = form.getByRole('button');
    await expect(buttons).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 512, 528, 992, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const [trigger, save, analyze] = await Promise.all((await buttons.all()).map(visibleBounds));
      const input = await visibleBounds(form.getByRole('textbox'));
      for (const button of [trigger, save, analyze]) {
        expect(button.height).toBeGreaterThanOrEqual(44);
        expect(button.x).toBeGreaterThanOrEqual(input.x);
        expect(button.x + button.width).toBeLessThanOrEqual(input.x + input.width + 1);
      }
      expect(save.y).toBeCloseTo(analyze.y, 0);
      expect(save.x + save.width).toBeLessThanOrEqual(analyze.x);
      if (width === 320 && language === 'en') {
        expect(trigger.width).toBeCloseTo(input.width, 0);
        expect(trigger.y + trigger.height).toBeLessThanOrEqual(save.y);
      } else {
        expect(trigger.y).toBeCloseTo(save.y, 0);
        expect(trigger.x + trigger.width).toBeLessThanOrEqual(save.x);
      }
    }
  }
});

test('the generator label fits the composer at 200% text size', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/analyzer');
  const trigger = page.getByRole('button', { name: 'Random sentence generator', exact: true });
  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });
  await expect(trigger).toBeVisible();
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const [button, field] = await Promise.all([visibleBounds(trigger), visibleBounds(input)]);
    expect(button.x).toBeGreaterThanOrEqual(field.x);
    expect(button.x + button.width).toBeLessThanOrEqual(field.x + field.width + 1);
    expect(
      await trigger.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
      ),
    ).toBe(true);
  }
});

test('generated sentences can be reviewed, saved without analysis, and reopened for tagging', async ({
  isMobile,
  page,
}) => {
  const draft = 'We kept the original draft.';
  const shortExample = 'We left.';
  const example = 'The train had left before we reached the station.';
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 7, random_sentence: 19 } }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) =>
    route.fulfill({ json: [shortExample, example] }),
  );

  const analysisRequests: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/analyzer') {
      analysisRequests.push(request.url());
    }
  });
  await page.goto('/analyzer');

  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });
  const generator = page.getByRole('button', { name: 'Random sentence generator', exact: true });
  const generate = page.getByRole('button', { name: /^Generate \d+ sentences?$/ });
  await expect(generate).toBeHidden();
  await input.fill(draft);
  await generator.click();
  await expect(generate).toHaveText('Generate 3 sentences');
  const decrease = page.getByRole('button', { name: 'Decrease sentence count' });
  await decrease.click();
  await expect(generate).toHaveText('Generate 2 sentences');
  const generationRequest = page.waitForRequest(
    (request) => new URL(request.url()).pathname === '/api/analyzer/random-sentences',
  );
  await generate.click();
  expect(new URL((await generationRequest).url()).searchParams.get('sent_count')).toBe('2');

  const shortResult = page.getByRole('listitem').filter({ hasText: shortExample });
  const longResult = page.getByRole('listitem').filter({ hasText: example });
  const useShortSentence = shortResult.getByRole('button', {
    name: `Use sentence: ${shortExample}`,
    exact: true,
  });
  const useSentence = longResult.getByRole('button', {
    name: `Use sentence: ${example}`,
    exact: true,
  });
  const copySentence = longResult.getByRole('button', { name: `Copy sentence: ${example}` });
  if (isMobile) {
    const textHeights = [];
    for (const [result, useButton] of [
      [shortResult, useShortSentence],
      [longResult, useSentence],
    ] as const) {
      const text = await visibleBounds(result.locator('[lang="en"]'));
      const action = await visibleBounds(useButton);
      expect(text.x + text.width).toBeLessThanOrEqual(action.x);
      expect(text.y + text.height / 2).toBeCloseTo(action.y + action.height / 2, 0);
      expect(action.height).toBeGreaterThanOrEqual(44);
      textHeights.push(text.height);
    }
    const [shortHeight, longHeight] = textHeights;
    expect(shortHeight).toBeLessThan(longHeight);
    const [useBounds, copyBounds, copyIcon] = await Promise.all([
      visibleBounds(useSentence),
      visibleBounds(copySentence),
      visibleBounds(copySentence.locator('svg')),
    ]);
    expect(copyBounds).toMatchObject({ width: 44, height: 44 });
    expect(copyBounds.x).toBeGreaterThanOrEqual(useBounds.x + useBounds.width);
    expect(copyIcon.x + copyIcon.width / 2).toBeCloseTo(copyBounds.x + copyBounds.width / 2, 0);
    await copySentence.tap({ position: { x: 4, y: 22 } });
    await expect(page.getByText('Copied to the clipboard', { exact: true })).toBeVisible();
    await expect(input).toHaveValue(draft);
    await input.selectText();
    await input.press('ControlOrMeta+v');
    await expect(input).toHaveValue(example);
    await input.fill(draft);
  }

  const dialog = page.getByRole('alertdialog');
  if (isMobile) await useSentence.tap();
  else await useSentence.click();
  await expect(dialog).toContainText(example);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(input).toHaveValue(draft);
  await useSentence.click();
  await dialog.getByRole('button', { name: 'Use sentence' }).click();
  await expect(input).toHaveValue(example);
  await expect(input).toBeFocused();
  await expect(page.getByText('In the input', { exact: true })).toBeVisible();

  await generator.click();
  await expect(generate).toBeHidden();
  await generator.click();
  await expect(page.getByText('In the input', { exact: true })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  await generator.click();
  await expect(generate).toBeHidden();
  await page.getByRole('tab', { name: 'Sample sentences' }).click();
  await page.getByRole('button', { name: 'Add to list' }).click();
  await expect(page.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const editSentence = page.getByRole('link', { name: `Edit sentence: ${example}` });
  await expect(editSentence).toBeVisible();
  await expect(editSentence).toHaveText('');
  expect(analysisRequests).toHaveLength(0);

  const deleteSentence = page.getByRole('button', { name: `Delete sentence: ${example}` });
  if (isMobile) {
    await expectCenteredTouchActions(editSentence, deleteSentence);
    await deleteSentence.tap({ position: { x: 4, y: 22 } });
  } else {
    await editSentence.hover();
    const tooltip = page.getByRole('tooltip', { name: 'Edit', exact: true });
    await expect(tooltip).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(tooltip).toBeHidden();
    await deleteSentence.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(editSentence).toBeFocused();
    await expect(tooltip).toBeVisible();
    await deleteSentence.click({ position: { x: 4, y: 22 } });
  }
  await expect(dialog.getByRole('heading', { name: 'Delete sentence' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.reload();
  if (isMobile) await editSentence.tap({ position: { x: 40, y: 22 } });
  else await editSentence.click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  await expect(page.getByRole('link', { name: 'Editor', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(structure.locator('p[lang="en"]')).toHaveText(example.replaceAll(' ', ''));
  await expect(structure.getByRole('button', { name: 'Analyze with AI' })).toBeVisible();
});

test('saved sentence URLs survive list changes across tabs', async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/analyzer');
  await page.evaluate(() => {
    localStorage.setItem(
      'userAnalysisList',
      JSON.stringify([
        {
          id: 'saved-fox',
          source: 'user',
          sentence: ['The', 'fox', 'left', '.'],
          createdAt: '2026-12-01T00:00:00.000Z',
          rootSegment: { id: 123456789, begin: 0, end: 4, constituents: [], children: [] },
          isAnalyzedByGPT: false,
        },
      ]),
    );
  });
  await page.reload();

  const original = 'The fox left.';
  const newer = 'The wolf stayed.';
  const savedPath = '/editor/user/saved-fox';
  const row = page.getByRole('link', { name: `Edit sentence: ${original}` });
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(row).toHaveAttribute('href', savedPath);
  await row.click();
  await expect(page).toHaveURL(savedPath);
  await expect(structure.getByText('fox', { exact: true })).toBeVisible();

  const list = await context.newPage();
  await list.goto('/analyzer');
  await list.getByRole('textbox', { name: 'English sentence' }).fill(newer);
  await list.getByRole('button', { name: 'Add to list' }).click();
  await expect(list.getByRole('link', { name: `Edit sentence: ${newer}` })).toBeVisible();

  await page.reload();
  await expect(structure.getByText('fox', { exact: true })).toBeVisible();
  const reopened = await context.newPage();
  const reopenedStructure = reopened.getByRole('region', { name: 'Sentence structure' });
  await reopened.goto(savedPath);
  await expect(reopenedStructure.getByText('fox', { exact: true })).toBeVisible();
  await reopened.goto('/editor/user/0');
  await expect(reopenedStructure.getByText('wolf', { exact: true })).toBeVisible();
  await reopened.close();

  for (const sentence of [newer, original]) {
    await list.getByRole('button', { name: `Delete sentence: ${sentence}` }).press('Enter');
    await list
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(list.getByRole('link', { name: `Edit sentence: ${sentence}` })).toHaveCount(0);
    await page.reload();
    if (sentence === newer) {
      await expect(structure.getByText('fox', { exact: true })).toBeVisible();
    } else {
      await expect(structure.getByRole('status')).toHaveText(
        'This saved sentence could not be found',
      );
    }
  }
});

test('delete all confirms before removing only added sentences and persists after reload', async ({
  isMobile,
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/analyzer');
  await page.evaluate(() => {
    const sentences = [
      ['We', 'left', '.'],
      ['I', 'stayed', '.'],
    ].map((sentence, index) => ({
      id: `saved-${index}`,
      source: 'user',
      sentence,
      createdAt: '2026-12-01T00:00:00.000Z',
      rootSegment: { id: index, begin: 0, end: sentence.length, constituents: [], children: [] },
      isAnalyzedByGPT: false,
    }));
    localStorage.setItem('userAnalysisList', JSON.stringify(sentences));
  });
  await page.reload();

  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const userList = page.getByRole('tabpanel', { name: 'My sentences' });
  const deleteAll = page.getByRole('main').getByRole('button', { name: 'Delete all', exact: true });
  const searchButton = page
    .getByRole('main')
    .getByRole('button', { name: 'Search sentences', exact: true });
  const dialog = page.getByRole('alertdialog', { name: 'Delete all added sentences' });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const sentences = userList.getByRole('link', { name: /^Edit sentence:/ });

  await expect(sentences).toHaveCount(2);
  const [tabs, button, search] = await Promise.all([
    visibleBounds(page.getByRole('tablist', { name: 'Sentence list' })),
    visibleBounds(deleteAll),
    visibleBounds(searchButton),
  ]);
  if (isMobile) {
    const [user, sample] = await Promise.all([visibleBounds(userTab), visibleBounds(sampleTab)]);
    expect(sample.y).toBeCloseTo(user.y, 0);
    expect(button.y).toBeGreaterThanOrEqual(tabs.y + tabs.height);
    expect(search.y).toBeCloseTo(button.y, 0);
    expect(search.x).toBeGreaterThanOrEqual(button.x + button.width);
    expect(search.x + search.width).toBeCloseTo(tabs.x + tabs.width, 0);
  } else {
    expect(button.y).toBeCloseTo(tabs.y, 0);
    expect(search.y).toBeCloseTo(tabs.y, 0);
    expect(button.x).toBeGreaterThanOrEqual(tabs.x + tabs.width);
    expect(search.x).toBeGreaterThanOrEqual(button.x + button.width);
  }
  await deleteAll.click();
  await expect(dialog).toHaveAccessibleDescription(/This action cannot be undone/);
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(deleteAll).toBeFocused();
  await expect(sentences).toHaveCount(2);

  await deleteAll.click();
  await dialog.getByRole('button', { name: 'Delete all', exact: true }).click();
  await expect(userTab).toBeFocused();
  await expect(deleteAll).toBeDisabled();
  await expect(sentences).toHaveCount(0);
  await expect(page.getByText("You haven't added any sentences yet")).toBeVisible();
  await page.reload();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await expect(deleteAll).toBeHidden();
  await userTab.click();
  await expect(deleteAll).toBeDisabled();
  await expect(page.getByText("You haven't added any sentences yet")).toBeVisible();

  await sampleTab.click();
  await expect(deleteAll).toBeHidden();
  const samples = page.getByRole('tabpanel', { name: 'Sample sentences' });
  await samples
    .getByRole('link', { name: /^Edit sentence:/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${editorSamples[0].id}$`));
});

test('the editor entry opens a sample and the generator link expands the unified composer', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/editor');
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${editorSamples[0].id}$`));
  await expect(page.getByRole('link', { name: 'Editor', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.goto('/analyzer?generate=1');
  await expect(
    page.getByRole('button', { name: 'Generate 3 sentences', exact: true }),
  ).toBeVisible();
});

async function prepareAnalysis(page: Page) {
  const sentence = 'Global warming is a significant issue that needs our immediate attention.';
  const analysisResponse = Promise.withResolvers<{ status?: number; json: unknown }>();
  const requests: string[] = [];
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 7, random_sentence: 20 } }),
  );
  await page.route('**/api/analyzer', async (route) => {
    requests.push(route.request().method());
    await route.fulfill(await analysisResponse.promise);
  });
  await page.goto('/analyzer');

  await page.getByRole('textbox', { name: 'English sentence' }).fill(sentence);
  const analyze = page.getByRole('button', { name: 'Analyze', exact: true });
  await expect(analyze).toBeEnabled();
  const submit = async () => {
    await analyze.click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Analyze', exact: true })
      .click();
  };
  const progress = page.getByRole('status').filter({ hasText: 'Analyzing the sentence' });
  return { sentence, submit, progress, requests, respond: analysisResponse.resolve };
}

async function startDelayedAnalysis(page: Page) {
  const analysis = await prepareAnalysis(page);
  const analysisRequest = page.waitForRequest('**/api/analyzer');
  await analysis.submit();
  await analysisRequest;
  await expect(analysis.progress).toBeVisible();
  return analysis;
}

test('an offline analysis waits for reconnection and sends the sentence once', async ({
  page,
  context,
}) => {
  const { submit, progress, requests, respond } = await prepareAnalysis(page);
  await context.setOffline(true);
  await submit();
  const waiting = page.getByRole('status').filter({ hasText: 'You’re offline' });
  await expect(waiting).toContainText(
    'We’ll send your sentence automatically when you’re back online.',
  );
  await expect(waiting).toBeInViewport();
  await expect(progress).toBeHidden();
  await expect(page.getByText('5 seconds')).toBeHidden();
  expect(requests).toEqual([]);

  await context.setOffline(false);
  await expect.poll(() => requests).toEqual(['POST']);
  await expect(waiting).toBeHidden();
  await expect(progress.getByText('5 seconds')).toBeVisible();
  respond({ json: { ...editorSamples[0], source: 'user', isAnalyzedByGPT: true } });
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  expect(requests).toEqual(['POST']);
});

test('a failed analysis restores the scrollable draft on a short screen', async ({ page }) => {
  const { sentence, progress, respond } = await startDelayedAnalysis(page);
  await page.setViewportSize({ width: 320, height: 240 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '150%';
  });
  const scrollHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
  await expect.poll(scrollHeight).toBeGreaterThan(240);
  const message = progress.getByText('5 seconds');
  await message.scrollIntoViewIfNeeded();
  await expect(message).toBeInViewport();
  respond({ status: 500, json: { message: 'Analysis failed' } });
  await expect(progress).toBeHidden();
  const input = page.getByRole('textbox', { name: 'English sentence' });
  await expect(input).toHaveValue(sentence);
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toHaveText(
    'A server error prevented the analysis. Select Analyze again in a moment.',
  );
  await expect(page.getByRole('button', { name: 'Analyze', exact: true })).toBeEnabled();
  await expect.poll(scrollHeight).toBeGreaterThan(240);
  await input.scrollIntoViewIfNeeded();
  await expect(input).toBeInViewport();
  await input.fill('A different sentence.');
  await expect(alert).toBeHidden();
});

test('a failed analysis can be retried after returning to the analyzer', async ({ page }) => {
  const { sentence, respond, requests } = await startDelayedAnalysis(page);
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Home', exact: true })
    .click();
  await expect(page).toHaveURL('/');
  await page.goBack();
  await expect(page).toHaveURL('/analyzer');
  respond({ status: 500, json: { message: 'Analysis failed' } });
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toContainText('Select Analyze again');
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toHaveValue(sentence);
  expect(requests).toEqual(['POST']);

  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...editorSamples[0], source: 'user', isAnalyzedByGPT: true } }),
  );
  // Retrying the same failed draft submits directly without re-opening the confirm dialog.
  await page.getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
});

for (const scenario of [
  { name: 'stay on the analyzer', leave: false, returnBeforeResponse: false },
  { name: 'move to Home', leave: true, returnBeforeResponse: false },
  { name: 'move to Home and go back', leave: true, returnBeforeResponse: true },
]) {
  test(`a delayed analysis saves its result when users ${scenario.name}`, async ({ page }) => {
    const { sentence, progress, respond } = await startDelayedAnalysis(page);
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    const sentences = navigation.getByRole('link', { name: 'Analyze', exact: true });
    const structure = page.getByRole('region', { name: 'Sentence structure' });
    const editSentence = page.getByRole('link', { name: `Edit sentence: ${sentence}` });

    if (!scenario.leave) {
      const header = await visibleBounds(page.getByRole('banner'));
      const viewport = page.viewportSize();
      assert(viewport);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollHeight))
        .toBe(viewport.height);
      const bounds = await visibleBounds(progress);
      const center = (header.y + header.height + viewport.height) / 2;
      if (viewport.width < viewport.height) {
        const bottom = await visibleBounds(
          progress.getByRole('button', { name: 'Cancel', exact: true }),
        );
        const contentCenter = (bounds.y + bottom.y + bottom.height) / 2;
        expect(center - contentCenter).toBeCloseTo(Math.min(viewport.height * 0.09, 76), 0);
      } else {
        expect(bounds.y + bounds.height / 2).toBeCloseTo(center, 0);
      }
    }

    if (scenario.leave) {
      await navigation.getByRole('link', { name: 'Home', exact: true }).click();
      await expect(page).toHaveURL('/');
      if (scenario.returnBeforeResponse) {
        await page.goBack();
        await expect(page).toHaveURL('/analyzer');
        await expect(progress).toBeVisible();
      }
    }

    respond({ json: { ...editorSamples[0], source: 'user', isAnalyzedByGPT: true } });
    await expect(page.getByText('Sentence analyzed', { exact: true })).toBeVisible();
    await expect(progress).toBeHidden();
    const editorURL = /\/editor\/user\/[\w-]{21}$/;
    if (scenario.leave) {
      await expect(page).toHaveURL(scenario.returnBeforeResponse ? '/analyzer' : '/');
    } else {
      await expect(page).toHaveURL(editorURL);
      await expect(structure.getByText('warming', { exact: true })).toBeVisible();
    }

    if (!scenario.returnBeforeResponse) await sentences.click();
    await expect(page.getByRole('textbox', { name: 'English sentence' })).toHaveValue('');
    await expect(page.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(editSentence).toBeVisible();
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'English sentence' })).toHaveValue('');
    await editSentence.click();
    await expect(page).toHaveURL(editorURL);
    await expect(structure.getByText('warming', { exact: true })).toBeVisible();
    await expect(structure.locator('[data-constituent-label="subject"]').first()).toBeVisible();
  });
}

test('a slow quota lookup leaves the composer and sentence list usable', async ({ page }) => {
  const quotaResponse = Promise.withResolvers<void>();
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', async (route) => {
    await quotaResponse.promise;
    await route.fulfill({ json: { analysis: 7, random_sentence: 20 } });
  });
  await page.goto('/analyzer');

  const input = page.getByRole('textbox', { name: 'English sentence' });
  const analyze = page.getByRole('button', { name: 'Analyze', exact: true });
  const sentence = 'The composer is ready before the counts arrive.';
  await expect(page.getByText('Remaining analysis count')).toBeVisible();
  await expect(page.getByText('Remaining generation count')).toBeVisible();
  await expect(page.getByText('— of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('— of 20', { exact: true })).toBeVisible();
  await expect(page.getByText('Used up today')).toHaveCount(0);
  await expect(analyze).toBeVisible();
  await expect(analyze).toBeDisabled();

  await page.getByRole('button', { name: 'Random sentence generator' }).click();
  const generate = page.getByRole('button', { name: 'Generate 3 sentences' });
  await expect(generate).toBeVisible();
  await expect(generate).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'English keyword (optional)' })).toBeEditable();

  await input.fill(sentence);
  await page.getByRole('button', { name: 'Add to list' }).click();
  await expect(page.getByRole('link', { name: `Edit sentence: ${sentence}` })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const loadingBounds = await visibleBounds(input);

  quotaResponse.resolve();
  await expect(page.getByText('7 of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('20 of 20', { exact: true })).toBeVisible();
  await expect(analyze).toBeEnabled();
  await expect(generate).toBeEnabled();
  expect(await visibleBounds(input)).toEqual(loadingBounds);
});

test('a failed quota lookup can be retried without losing the draft', async ({ page }) => {
  let shouldFail = true;
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    shouldFail
      ? route.fulfill({ status: 500, json: { message: 'Quota lookup failed' } })
      : route.fulfill({ json: { analysis: 7, random_sentence: 19 } }),
  );
  await page.goto('/analyzer?generate=1');

  const input = page.getByRole('textbox', { name: 'English sentence' });
  const analyze = page.getByRole('button', { name: 'Analyze', exact: true });
  const generate = page.getByRole('button', { name: 'Generate 3 sentences' });
  const sentence = 'I kept writing while the quota request failed.';
  await expect(page.getByText("Couldn't load the remaining counts.")).toBeVisible();
  await expect(page.getByText('— of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('Used up today')).toHaveCount(0);
  await expect(analyze).toBeDisabled();
  await expect(generate).toBeDisabled();
  await input.fill(sentence);

  shouldFail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('7 of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('19 of 20', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
  await expect(input).toHaveValue(sentence);
  await expect(generate).toBeEnabled();
  await analyze.click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  await expect(
    page.getByRole('region', { name: 'Sentence structure' }).locator('p[lang="en"]'),
  ).toHaveText(sentence.replaceAll(' ', ''));
});

test('generation reports a failed request and only retries on another click', async ({ page }) => {
  const example = 'The train arrived just before sunset.';
  let requests = 0;
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 500, json: { status: 'error' } });
    return route.fulfill({ json: [example] });
  });
  await page.goto('/analyzer');
  await page.getByRole('button', { name: 'Random sentence generator', exact: true }).click();
  const generate = page.getByRole('button', { name: 'Generate 3 sentences', exact: true });

  await generate.click();
  await expect(
    page.getByRole('alert').filter({
      hasText: 'A server error prevented generating sentences. Please try again in a moment.',
    }),
  ).toBeVisible();
  await expect(generate).toBeEnabled();
  expect(requests).toBe(1);

  await generate.click();
  await expect(page.getByText(example, { exact: true })).toBeVisible();
  expect(requests).toBe(2);
});

test('generation highlights submitted topics after the current topics change', async ({ page }) => {
  const example = 'The train arrived just before sunset.';
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) =>
    route.fulfill({ json: [example] }),
  );
  await page.goto('/analyzer');
  await page.getByRole('button', { name: 'Random sentence generator', exact: true }).click();
  const topic = page.getByRole('textbox', { name: 'English keyword (optional)', exact: true });
  const addTopic = page.getByRole('button', { name: 'Add topic', exact: true });
  const generate = page.getByRole('button', { name: 'Generate 3 sentences', exact: true });
  const highlights = page.getByRole('listitem').filter({ hasText: example }).locator('mark');

  await topic.fill('train');
  await addTopic.click();
  await generate.click();
  await expect(highlights).toHaveText(['train']);

  await page.getByRole('button', { name: 'Remove topic: train', exact: true }).click();
  await topic.fill('sunset');
  await addTopic.click();
  await expect(
    page.getByRole('button', { name: 'Remove topic: sunset', exact: true }),
  ).toBeVisible();
  await expect(highlights).toHaveText(['train']);

  await generate.click();
  await expect(highlights).toHaveText(['sunset']);
});

for (const { width, height, fontSize } of [
  { width: 320, height: 667, fontSize: '200%' },
  { width: 375, height: 667, fontSize: '200%' },
  // A 200% page zoom halves the layout viewport.
  { width: 160, height: 334, fontSize: '100%' },
  { width: 187, height: 334, fontSize: '100%' },
]) {
  test(`Korean quotas and analysis controls fit at ${width}px with ${fontSize} text`, async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
    await page.route('**/api/analyzer/remaining-counts', (route) =>
      route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
    );
    await page.goto('/analyzer');
    await page.addStyleTag({ content: `html { font-size: ${fontSize} }` });
    const quotas = page.locator('dd');
    await expect(quotas).toHaveText(['10 / 10회', '20 / 20회']);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    for (const quota of await quotas.all()) {
      expect(await quota.evaluate((item) => item.scrollWidth <= item.clientWidth)).toBe(true);
    }

    await page.getByRole('textbox').fill('I like apples.');
    await page.getByRole('button', { name: '분석', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    const cancel = dialog.getByRole('button', { name: '취소' });
    const confirm = dialog.getByRole('button', { name: '분석' });
    await expect(cancel).toBeFocused();
    await expect(cancel).toBeInViewport({ ratio: 1 });
    await expect(confirm).toBeInViewport({ ratio: 1 });
    const title = await visibleBounds(dialog.getByText('문장 분석 요청'));
    const close = await visibleBounds(dialog.getByRole('button', { name: '닫기' }));
    expect(title.x + title.width).toBeLessThanOrEqual(close.x);
    // WebKit skips ordinary buttons with Tab unless full keyboard access is enabled.
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(tab);
    await expect(confirm).toBeFocused();
    await page.keyboard.press(`Shift+${tab}`);
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  });
}

test('both quotas stay visible and generation updates its own remaining count', async ({
  page,
}) => {
  let generationsRemaining = 1;
  const refreshedQuota = Promise.withResolvers<void>();
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', async (route) => {
    if (generationsRemaining === 0) await refreshedQuota.promise;
    await route.fulfill({ json: { analysis: 0, random_sentence: generationsRemaining } });
  });
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    generationsRemaining--;
    return route.fulfill({ json: ['The train had left before we reached the station.'] });
  });
  await page.goto('/analyzer');
  const generate = page.getByRole('button', { name: 'Generate 3 sentences', exact: true });
  await expect(generate).toBeHidden();
  await expect(page.getByText('0 of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();
  await expect(page.getByText('Used up today', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Analyze', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: 'Random sentence generator', exact: true }).click();
  const quotaRefresh = page.waitForRequest('**/api/analyzer/remaining-counts');
  await generate.click();
  await quotaRefresh;
  await expect(page.getByText('1 of 20', { exact: true })).toBeVisible();
  refreshedQuota.resolve();
  await expect(page.getByText('0 of 20', { exact: true })).toBeVisible();
  await expect(page.getByText('0 of 10', { exact: true })).toBeVisible();
  await expect(page.getByText('Used up today', { exact: true })).toHaveCount(2);
  await expect(generate).toBeDisabled();
});

test('going back keeps the latest draft and tab when session storage writes fail', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto('/analyzer');
  const input = page.getByRole('textbox', { name: 'English sentence' });
  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  await input.fill('This draft is outdated.');
  await sampleTab.click();
  const restoreWrites = await page.evaluateHandle(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === sessionStorage) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
    return () => {
      Storage.prototype.setItem = setItem;
    };
  });

  const draft = 'Keep my latest changes.';
  await input.fill(draft);
  await userTab.click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Editor', exact: true })
    .click();
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toBeVisible();
  await page.goBack();
  await expect(input).toHaveValue(draft);
  await expect(userTab).toHaveAttribute('aria-selected', 'true');

  await restoreWrites.evaluate((restore) => restore());
  await input.fill('Saving works again.');
  await page.reload();
  await expect(input).toHaveValue('Saving works again.');
});

test('going back from sample and saved editors restores the draft and selected list tab in the same tab', async ({
  context,
  page,
}) => {
  const sampleFlowDraft = 'I want to keep this draft.';
  const savedFlowDraft = 'Keep this draft while checking a saved sentence.';
  await context.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await context.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 7, random_sentence: 20 } }),
  );
  await page.goto('/analyzer');

  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });
  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const dialog = page.getByRole('alertdialog');

  await input.fill(sampleFlowDraft);
  await sampleTab.click();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  expect(new URL(page.url())).toMatchObject({ pathname: '/analyzer', search: '', hash: '' });

  await samplePanel
    .getByRole('link', { name: /^Edit sentence:/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${editorSamples[0].id}$`));
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/analyzer$/);
  expect(new URL(page.url())).toMatchObject({ pathname: '/analyzer', search: '', hash: '' });
  await expect(input).toHaveValue(sampleFlowDraft);
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(input).toHaveValue(sampleFlowDraft);
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');

  await userTab.click();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');

  const otherTab = await context.newPage();
  await otherTab.goto('/analyzer');
  await expect(
    otherTab.getByRole('textbox', { name: 'English sentence', exact: true }),
  ).toHaveValue('');
  await expect(otherTab.getByRole('tab', { name: 'Sample sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await otherTab.close();

  await sampleTab.click();
  await page.getByRole('button', { name: 'Add to list', exact: true }).click();
  await expect(input).toHaveValue('');
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  const savedSentenceLink = page.getByRole('link', {
    name: `Edit sentence: ${sampleFlowDraft}`,
  });
  await expect(savedSentenceLink).toBeVisible();

  await savedSentenceLink.click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  await expect(structure.locator('p[lang="en"]')).toHaveText(sampleFlowDraft.replaceAll(' ', ''));
  await page.goBack();
  await expect(page).toHaveURL(/\/analyzer$/);
  await expect(input).toHaveValue('');
  await expect(userTab).toHaveAttribute('aria-selected', 'true');

  await input.fill(savedFlowDraft);
  await savedSentenceLink.click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  await expect(structure.locator('p[lang="en"]')).toHaveText(sampleFlowDraft.replaceAll(' ', ''));
  await page.goBack();
  await expect(page).toHaveURL(/\/analyzer$/);
  expect(new URL(page.url())).toMatchObject({ pathname: '/analyzer', search: '', hash: '' });
  await expect(input).toHaveValue(savedFlowDraft);
  await expect(userTab).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('button', { name: 'Analyze', exact: true }).click();
  await dialog.getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\/[\w-]{21}$/);
  await expect(structure.locator('p[lang="en"]')).toHaveText(savedFlowDraft.replaceAll(' ', ''));
  await page.goBack();
  await expect(page).toHaveURL(/\/analyzer$/);
  await expect(input).toHaveValue('');
});

test('initial list tab follows saved sentence count without persisting auto-defaults or disrupting active tabs', async ({
  context,
  page,
}) => {
  const sampleRequests: string[] = [];
  const sentence = 'Birds sang at dawn.';
  const trackSamples = (target: Page) => {
    target.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/editor/samples') {
        sampleRequests.push(request.url());
      }
    });
  };
  await context.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  trackSamples(page);

  await page.goto('/analyzer');
  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });
  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });

  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(
    editorSamples.length,
  );
  expect(await page.evaluate(() => sessionStorage.getItem('syntax-analyzer-list-tab'))).toBeNull();

  await page.evaluate(() => sessionStorage.setItem('syntax-analyzer-list-tab', 'invalid'));
  await page.reload();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');

  // Failing to save keeps the current sample tab.
  await input.fill(sentence);
  const restoreWrites = await page.evaluateHandle(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key === 'userAnalysisList') {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
      return setItem.call(this, key, value);
    };
    return () => {
      Storage.prototype.setItem = setItem;
    };
  });
  await page.getByRole('button', { name: 'Add to list', exact: true }).click();
  await expect(
    page.getByText("Couldn't save changes to your sentences in this browser.", { exact: true }),
  ).toBeVisible();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await restoreWrites.evaluate((restore) => restore());

  // Cross-tab additions do not switch the currently open tab.
  const otherTab = await context.newPage();
  trackSamples(otherTab);
  await otherTab.goto('/analyzer');
  await expect(otherTab.getByRole('tab', { name: 'Sample sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await otherTab.getByRole('textbox', { name: 'English sentence', exact: true }).fill(sentence);
  await otherTab.getByRole('button', { name: 'Add to list', exact: true }).click();
  await expect(otherTab.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(otherTab.getByRole('link', { name: `Edit sentence: ${sentence}` })).toBeVisible();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');

  // A fresh tab with saved sentences opens My sentences without requesting samples.
  sampleRequests.length = 0;
  const freshWithSaved = await context.newPage();
  trackSamples(freshWithSaved);
  await freshWithSaved.goto('/analyzer');
  await expect(freshWithSaved.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    freshWithSaved.getByRole('link', { name: `Edit sentence: ${sentence}` }),
  ).toBeVisible();
  expect(
    await freshWithSaved.evaluate(() => sessionStorage.getItem('syntax-analyzer-list-tab')),
  ).toBeNull();
  expect(sampleRequests).toEqual([]);

  // Invalid stored tab also falls back to My sentences when saved sentences exist.
  await freshWithSaved.evaluate(() => sessionStorage.setItem('syntax-analyzer-list-tab', 'bogus'));
  await freshWithSaved.reload();
  await expect(freshWithSaved.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(sampleRequests).toEqual([]);

  // Explicit Sample sentences selection is restored even when saved sentences exist.
  await freshWithSaved.getByRole('tab', { name: 'Sample sentences' }).click();
  await expect(freshWithSaved.getByRole('tab', { name: 'Sample sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await freshWithSaved.reload();
  await expect(freshWithSaved.getByRole('tab', { name: 'Sample sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // Deleting the last sentence in another tab keeps the viewer on My sentences.
  await otherTab.getByRole('button', { name: `Delete sentence: ${sentence}` }).click();
  await otherTab
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(otherTab.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(otherTab.getByText("You haven't added any sentences yet")).toBeVisible();
  await freshWithSaved.getByRole('tab', { name: 'My sentences' }).click();
  await expect(freshWithSaved.getByText("You haven't added any sentences yet")).toBeVisible();

  // Directly selecting My sentences when empty persists across reload in the same tab.
  await userTab.click();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText("You haven't added any sentences yet")).toBeVisible();
  await page.reload();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');

  await otherTab.close();
  await freshWithSaved.close();
});

test('slow or failed default sample loading keeps composer and tab switching usable with retry', async ({
  page,
}) => {
  let shouldFail = true;
  let heldInitial = false;
  const firstResponse = Promise.withResolvers<void>();
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/editor/samples', async (route) => {
    if (!heldInitial) {
      heldInitial = true;
      await firstResponse.promise;
    }
    if (shouldFail) {
      await route.fulfill({ status: 500, json: { message: 'Samples unavailable' } });
      return;
    }
    await route.fulfill({ json: editorSamples });
  });

  await page.goto('/analyzer');
  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });
  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });

  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await expect(samplePanel.getByRole('status')).toHaveText('Loading sample sentences…');

  // Composer and tab switching remain usable while samples load.
  await input.fill('The sky cleared.');
  await expect(input).toHaveValue('The sky cleared.');
  await userTab.click();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText("You haven't added any sentences yet")).toBeVisible();
  await sampleTab.click();

  firstResponse.resolve();
  await expect(samplePanel.getByRole('alert')).toHaveText("Couldn't load sample sentences");
  const retry = samplePanel.getByRole('button', { name: 'Try again', exact: true });
  await expect(retry).toBeVisible();

  // Composer and tab switching remain usable after a load failure.
  await input.fill('The wind stopped.');
  await expect(input).toHaveValue('The wind stopped.');
  await userTab.click();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  await sampleTab.click();
  await expect(retry).toBeVisible();

  shouldFail = false;
  await retry.click();
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(
    editorSamples.length,
  );
  await expect(input).toHaveValue('The wind stopped.');
});

test('blocked localStorage falls back cleanly to Sample sentences', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.goto('/analyzer');
  await expect(page.getByRole('tab', { name: /Sample sentences|샘플 문장/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page
      .getByRole('tabpanel', { name: /Sample sentences|샘플 문장/ })
      .getByRole('link', { name: /^(Edit sentence|문장 편집):/ }),
  ).toHaveCount(editorSamples.length);
});

test('offline queued analysis can be canceled without sending on reconnect', async ({
  page,
  context,
}) => {
  const { sentence, submit, requests } = await prepareAnalysis(page);
  await context.setOffline(true);
  await submit();
  const waiting = page.getByRole('status').filter({ hasText: 'You’re offline' });
  await expect(waiting).toBeVisible();
  await expect(waiting).toContainText(sentence);
  await waiting.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(waiting).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toHaveValue(sentence);

  await context.setOffline(false);
  await page.waitForTimeout(200);
  expect(requests).toEqual([]);
});

test('offline analysis queued in the editor can also be canceled from the analyzer', async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  await page.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    localStorage.setItem(
      'userAnalysisList',
      JSON.stringify([
        {
          id: 'offline-editor-1',
          source: 'user',
          sentence: ['The', 'fox', 'left', '.'],
          createdAt: '2026-12-01T00:00:00.000Z',
          rootSegment: { id: 1, begin: 0, end: 4, constituents: [], children: [] },
          isAnalyzedByGPT: false,
        },
      ]),
    );
  });
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 7, random_sentence: 20 } }),
  );
  await page.route('**/api/analyzer', (route) => {
    requests.push(route.request().method());
    return route.fulfill({ json: { ...editorSamples[0], source: 'user', isAnalyzedByGPT: true } });
  });

  await page.goto('/editor/user/offline-editor-1');
  const analyzeInEditor = page.getByRole('button', { name: 'Analyze with AI', exact: true });
  await expect(analyzeInEditor).toBeEnabled();
  await context.setOffline(true);
  await analyzeInEditor.click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Analyze', exact: true }).click();

  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Analyze', exact: true })
    .click();
  const waiting = page.getByRole('status').filter({ hasText: 'You’re offline' });
  await expect(waiting).toBeVisible();
  await waiting.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(waiting).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'English sentence', exact: true })).toBeVisible();

  await context.setOffline(false);
  await page.waitForTimeout(200);
  expect(requests).toEqual([]);
});

test('pasted typographic punctuation and empty validation errors behave predictably', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
  );
  await page.goto('/analyzer?generate=1');

  const input = page.getByRole('textbox', { name: 'English sentence', exact: true });
  await input.fill('go '.repeat(49).trim());
  await expect(
    page.getByText(
      'This sentence has 50 words and punctuation marks. AI analysis supports up to 48, but you can still use Add to list for manual tagging.',
      { exact: true },
    ),
  ).toBeVisible();
  await input.fill('');

  await page.getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(page.getByText('Enter an English sentence', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add topic', exact: true }).click();
  await expect(page.getByText('Enter an English keyword', { exact: true })).toBeVisible();

  await input.fill('“Don’t\nstop”—she said…');
  await page.getByRole('button', { name: 'Add to list', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page.getByRole('link', { name: 'Edit sentence: "Do not stop"-she said...' }),
  ).toBeVisible();
});
