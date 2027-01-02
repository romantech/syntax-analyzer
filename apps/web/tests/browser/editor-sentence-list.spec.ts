import assert from 'node:assert/strict';
import { expect, type Locator, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

async function addSubjectTag(page: Page, isMobile: boolean) {
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  if (isMobile) {
    await page.getByRole('button', { name: 'Choose a tag' }).tap();
    await page
      .getByRole('dialog', { name: 'Choose a tag' })
      .getByRole('button', { name: 'Subject', exact: true })
      .tap();
    await structure.getByRole('button', { name: 'Word 1: Global' }).tap();
    await page.getByRole('button', { name: 'Apply', exact: true }).tap();
    return;
  }

  await page
    .getByRole('region', { name: /^General/ })
    .getByRole('button', { name: 'Subject', exact: true })
    .click();
  await structure.getByText('Global', { exact: true }).click();
}

for (const via of ['the Sentences link', 'browser back'] as const) {
  test(`leaving the editor via ${via} protects unsaved tags`, async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
    await page.goto('/analyzer');

    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    const editor = nav.getByRole('link', { name: 'Editor', exact: true });
    const sentences = nav.getByRole('link', { name: 'Analyze', exact: true });
    const save = page.getByRole('button', { name: 'Save tags', exact: true });
    const structure = page.getByRole('region', { name: 'Sentence structure' });
    const subjects = structure.locator('[data-constituent-label="subject"]');
    const confirmation = page.getByRole('alertdialog');
    const cancel = confirmation.getByRole('button', { name: 'Cancel', exact: true });
    const samplePath = `/editor/sample/${samples[0].id}`;
    const leave = () => (via === 'browser back' ? page.goBack() : sentences.click());

    await editor.click();
    await expect(page).toHaveURL(samplePath);
    await expect(save).toBeDisabled();
    await leave();
    await expect(page).toHaveURL('/analyzer');
    await expect(confirmation).toBeHidden();

    await editor.click();
    await expect(page).toHaveURL(samplePath);
    await expect(subjects).toHaveCount(1);
    await addSubjectTag(page, isMobile);
    await expect(subjects).toHaveCount(2);
    await expect(save).toBeEnabled();

    await leave();
    await expect(confirmation).toHaveAccessibleName('Leave the editor?');
    await expect(cancel).toBeFocused();
    await cancel.click();
    await expect(confirmation).toBeHidden();
    await expect(page).toHaveURL(samplePath);
    await expect(subjects).toHaveCount(2);
    await expect(save).toBeEnabled();

    await leave();
    await confirmation.getByRole('button', { name: 'Leave editor', exact: true }).click();
    await expect(page).toHaveURL('/analyzer');
    await expect(confirmation).toBeHidden();

    await editor.click();
    await expect(page).toHaveURL(samplePath);
    await expect(subjects).toHaveCount(1);
    await expect(save).toBeDisabled();
  });
}

test('opening the editor keeps the sentence region visible while the first sample loads', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const response = Promise.withResolvers<void>();
  await page.route('**/api/editor/samples', async (route) => {
    await response.promise;
    await route.fulfill({ json: samples });
  });
  await page.goto('/analyzer');
  await page.getByRole('link', { name: 'Editor', exact: true }).click();

  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const status = structure.getByRole('status').filter({ hasText: 'Loading sample sentences…' });
  await expect(status).toBeVisible();
  await expect(status).toHaveCSS('opacity', '1');
  const spinner = status.locator('[aria-hidden="true"]');
  await expect(spinner).toBeVisible();
  await expect(spinner).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(spinner).toHaveCSS('animation-name', 'spin');
  const loadingRegion = await structure.elementHandle();

  response.resolve();
  await expect(page).toHaveURL(`/editor/sample/${samples[0].id}`);
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await expect(status).toBeHidden();
  assert.equal(
    await loadingRegion.evaluate((region) => region.isConnected),
    true,
    'The editor should keep its sentence region mounted through the redirect',
  );
});

test('the Editor link remembers the last sample in the same tab', async ({ context, page }) => {
  await context.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first, second] = samples;
  let current = [first, second];
  await context.route('**/api/editor/samples', (route) => route.fulfill({ json: current }));
  const firstPath = `/editor/sample/${first.id}`;
  const secondPath = `/editor/sample/${second.id}`;
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const editor = nav.getByRole('link', { name: 'Editor', exact: true });
  const home = nav.getByRole('link', { name: 'Home', exact: true });
  const structure = page.getByRole('region', { name: 'Sentence structure' });

  await page.goto('/editor');
  await expect(page).toHaveURL(firstPath);
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();

  await page.goto('/editor/sample/1');
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
  await home.click();
  await expect(page).toHaveURL('/');
  await page.reload();
  await editor.click();
  await expect(page).toHaveURL(secondPath);
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();

  const otherTab = await context.newPage();
  await otherTab.goto('/editor');
  await expect(otherTab).toHaveURL(firstPath);
  await otherTab.close();

  await home.click();
  await expect(home).toHaveAttribute('aria-current', 'page');
  current = [first];
  await editor.click();
  await expect(page).toHaveURL(firstPath);
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
});

test('the Editor link reopens saved user tags and falls back after deletion', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first] = samples;
  const userPath = '/editor/user/climate';
  const sentence = 'Global warming is a significant issue that needs our immediate attention.';
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const editor = nav.getByRole('link', { name: 'Editor', exact: true });
  const sentences = nav.getByRole('link', { name: 'Analyze', exact: true });
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const subjects = structure.locator('[data-constituent-label="subject"]');
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const confirmation = page.getByRole('alertdialog');

  await page.goto('/analyzer');
  await page.evaluate(
    (analysis) => localStorage.setItem('userAnalysisList', JSON.stringify([analysis])),
    { ...first, source: 'user', id: 'climate' },
  );
  await page.goto('/editor/user/0');
  await expect(subjects).toHaveCount(1);
  await addSubjectTag(page, isMobile);
  await save.click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(save).toBeDisabled();

  await sentences.click();
  await expect(page).toHaveURL('/analyzer');
  await page.reload();
  await editor.click();
  await expect(page).toHaveURL(userPath);
  await expect(subjects).toHaveCount(2);
  await expect(save).toBeDisabled();
  if (isMobile) await page.getByRole('button', { name: 'Sentence list', exact: true }).tap();
  await expect(page.getByRole('tab', { name: 'My sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  if (isMobile) {
    await page
      .getByRole('dialog', { name: 'Sentence list' })
      .getByRole('button', { name: 'Close', exact: true })
      .tap();
  }

  await sentences.click();
  await page.getByRole('button', { name: `Delete sentence: ${sentence}` }).click();
  await confirmation.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('link', { name: `Edit sentence: ${sentence}` })).toBeHidden();
  await editor.click();
  await expect(page).toHaveURL(`/editor/sample/${first.id}`);
  await expect(subjects).toHaveCount(1);
});

test('sample URLs keep their original identity after the list changes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first, second] = samples;
  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: [first, second] }));

  await page.goto('/editor');
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${first.id}$`));
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Analyze' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Editor' })).toHaveAttribute('href', '/editor');
  const refresh = Promise.withResolvers<void>();
  await page.route('**/api/editor/samples', async (route) => {
    await refresh.promise;
    await route.fulfill({ json: [second] });
  });
  await nav.getByRole('link', { name: 'Editor' }).click();
  await expect(structure.getByRole('status')).toHaveText('Loading sample sentences…');
  await expect(page).toHaveURL('/editor');
  refresh.resolve();
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${second.id}$`));
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();

  for (const removed of [first.id, '0']) {
    await page.goto(`/editor/sample/${removed}`);
    await expect(structure.getByText('This sample sentence could not be found')).toBeVisible();
  }

  await page.goto('/editor/sample/1');
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
});

test('a failed refresh on editor re-entry offers a retry instead of opening a cached sample', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first, second] = samples;
  await page.goto(`/editor/sample/${first.id}`);
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Analyze', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Editor', exact: true })).toHaveAttribute(
    'href',
    '/editor',
  );

  await page.route('**/api/editor/samples', (route) => route.fulfill({ status: 503, json: {} }));
  await page.getByRole('link', { name: 'Editor', exact: true }).click();
  await expect(structure.getByRole('alert')).toHaveText("Couldn't load sample sentences");
  await expect(page).toHaveURL('/editor');

  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: [second] }));
  await structure.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveURL(`/editor/sample/${second.id}`);
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
});

test('the editor can retry loading a sample after the API recovers', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  let available = false;
  await page.route('**/api/editor/samples', (route) =>
    available ? route.fulfill({ json: samples }) : route.fulfill({ status: 503, json: {} }),
  );
  await page.goto(`/editor/sample/${samples[0].id}`);

  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(structure.getByRole('alert')).toHaveText("Couldn't load sample sentences");
  available = true;
  await structure.getByRole('button', { name: 'Try again' }).click();
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
});

test('an open draft survives the removal of its sample from the list', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first, second] = samples;
  let current = [first, second];
  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: current }));
  await page.goto(`/editor/sample/${first.id}`);

  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const list = isMobile ? page.getByRole('dialog', { name: 'Sentence list' }) : page;
  const userTab = list.getByRole('tab', { name: 'My sentences' });
  const sampleTab = list.getByRole('tab', { name: 'Sample sentences' });
  const original = list.getByRole('link', { name: /^Global warming/ });
  const replacement = list.getByRole('link', { name: /^The idea that she proposed/ });
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await addSubjectTag(page, isMobile);
  await expect(save).toBeEnabled();

  if (isMobile) await page.getByRole('button', { name: 'Sentence list', exact: true }).tap();
  await expect(original).toBeVisible();
  await userTab.click();
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  current = [second];
  await sampleTab.click();
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await expect(replacement).toBeVisible();
  await expect(original).toHaveCount(0);
  await replacement.click();
  const confirmation = page.getByRole('alertdialog', { name: 'Switch sentences?' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  if (isMobile) await list.getByRole('button', { name: 'Close', exact: true }).tap();

  await expect(page).toHaveURL(`/editor/sample/${first.id}`);
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await expect(structure.locator('[data-constituent-label="subject"]')).toHaveCount(2);
  await expect(save).toBeEnabled();
});

test('saved sample tags only follow the original token sequence', async ({ page, isMobile }) => {
  // A mouse click can leave the pointer hovering a tag when the mobile drawer closes.
  const activate = (target: Locator) => (isMobile ? target.tap() : target.click());
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const [first, second] = samples;
  let current = [first, second];
  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: current }));
  await page.goto(`/editor/sample/${first.id}`);

  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const openList = page.getByRole('button', { name: 'Sentence list', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Sentence list' });
  const list = isMobile ? sheet : page;
  const userTab = list.getByRole('tab', { name: 'My sentences' });
  const sampleTab = list.getByRole('tab', { name: 'Sample sentences' });
  const original = list.getByRole('link', { name: /^Global warming/ });
  const secondLink = list.getByRole('link', { name: /^The idea that she proposed/ });
  const subjects = structure.locator('[data-constituent-label="subject"]');
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await activate(structure.getByRole('button', { name: 'Plain English', exact: true }));
  const translation = structure.getByText(
    'Global warming is a serious problem we need to deal with right away.',
  );
  await expect(translation).toBeVisible();
  await addSubjectTag(page, isMobile);
  await activate(save);
  await expect(page.getByRole('dialog')).toContainText(
    'Reloading the page restores the original tags.',
  );
  await activate(page.getByRole('button', { name: 'Save', exact: true }));
  await expect(save).toBeDisabled();
  await expect(page.getByRole('group', { name: 'Tagging tools', exact: true })).toBeFocused();
  await expect(translation).toBeVisible();

  if (isMobile) await openList.tap();
  await activate(secondLink);
  await expect(page).toHaveURL(`/editor/sample/${second.id}`);
  await expect(sheet).toBeHidden();
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
  if (isMobile) await openList.tap();
  await activate(original);
  await expect(page).toHaveURL(`/editor/sample/${first.id}`);
  await expect(sheet).toBeHidden();
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();
  await expect(subjects).toHaveCount(2);

  if (isMobile) await openList.tap();
  await activate(secondLink);
  await expect(page).toHaveURL(`/editor/sample/${second.id}`);
  await expect(sheet).toBeHidden();
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
  if (isMobile) await openList.tap();
  await activate(userTab);
  await expect(userTab).toHaveAttribute('aria-selected', 'true');
  current = [
    {
      ...first,
      sentence: ['Coastal', ...first.sentence.slice(1)],
      rootSegment: { ...first.rootSegment, constituents: [], children: [] },
    },
    second,
  ];
  await activate(sampleTab);
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await activate(list.getByRole('link', { name: /^Coastal warming/ }));
  await expect(structure.getByText('Coastal', { exact: true })).toBeVisible();
  await expect(subjects).toHaveCount(0);
});

test('long saved sentences fit their rows and scroll beside the list', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    const saved = Array.from({ length: 16 }, (_, index) => {
      const sentence = [
        ...`The museum opens early on quiet winter mornings before visitor ${index} arrives.`.split(
          ' ',
        ),
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(4),
      ];
      return {
        id: `museum-${index}`,
        source: 'user',
        sentence,
        createdAt: '2026-12-01T00:00:00.000Z',
        rootSegment: {
          id: 123456789,
          begin: 0,
          end: sentence.length,
          constituents: [],
          children: [],
        },
        isAnalyzedByGPT: false,
      };
    });
    localStorage.setItem('userAnalysisList', JSON.stringify(saved));
  });
  await page.goto('/editor/sample/0');
  if (isMobile) await page.getByRole('button', { name: 'Sentence list', exact: true }).tap();

  await page.getByRole('tab', { name: 'My sentences' }).click();

  const saved = page.getByRole('tabpanel', { name: 'My sentences' });
  const rows = saved.getByRole('link');
  await expect(rows).toHaveCount(16);
  await expect
    .poll(() =>
      rows.evaluateAll((links) =>
        links.every(
          (link) =>
            link.scrollHeight <= link.clientHeight + 1 && link.scrollWidth <= link.clientWidth + 1,
        ),
      ),
    )
    .toBe(true);
  if (isMobile) {
    await expect
      .poll(() => saved.evaluate((panel) => panel.scrollHeight > panel.clientHeight))
      .toBe(true);
    const rowRight = await rows.first().evaluate((row) => row.getBoundingClientRect().right);
    const panelRight = await saved.evaluate((panel) => panel.getBoundingClientRect().right);
    expect(panelRight - rowRight).toBeGreaterThanOrEqual(12);
  } else {
    const scrollbar = saved.locator('[data-part="scrollbar"]');
    const viewport = saved.locator('[data-part="viewport"]');
    await expect(scrollbar).toBeVisible();
    const track = await scrollbar.boundingBox();
    const row = await rows.first().boundingBox();
    const card = await page.locator('.chakra-card__root').filter({ has: saved }).boundingBox();
    assert(track && row && card);
    expect(track.x).toBeGreaterThanOrEqual(row.x + row.width);
    expect(track.x + track.width).toBeLessThan(card.x + card.width);
    expect(row.x - card.x).toBeCloseTo(card.x + card.width - row.x - row.width, 0);
    await page.getByRole('tab', { name: 'My sentences' }).press('Tab');
    await expect(page.getByRole('button', { name: 'Search sentences', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(viewport).toBeFocused();
    await viewport.press('PageDown');
    await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  }
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('tab', { name: 'My sentences' })).toBeInViewport();
});

test('the sentence list keeps its size while samples load and when switching tabs', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const response = Promise.withResolvers<void>();
  await page.route('**/api/editor/samples', async (route) => {
    await response.promise;
    await route.fulfill({ json: samples });
  });
  await page.goto('/editor/sample/0');
  if (isMobile) await page.getByRole('button', { name: 'Sentence list', exact: true }).tap();

  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });
  await expect(samplePanel.getByRole('status')).toHaveText('Loading sample sentences…');
  const loadingSize = await samplePanel.evaluate((panel) => ({
    width: panel.clientWidth,
    height: panel.clientHeight,
  }));
  response.resolve();
  await expect(samplePanel.getByRole('link')).toHaveCount(samples.length);
  await expect(samplePanel.getByRole('link').first()).toBeInViewport();
  await expect(samplePanel).toHaveJSProperty('clientHeight', loadingSize.height);
  await expect(samplePanel).toHaveJSProperty('clientWidth', loadingSize.width);

  const divider = await page.getByTestId('sentence-tab-divider').boundingBox();
  const firstRow = await samplePanel.getByRole('link').first().boundingBox();
  assert(divider && firstRow);
  expect(divider.x).toBeCloseTo(firstRow.x, 0);
  expect(divider.width).toBeCloseTo(firstRow.width, 0);

  if (isMobile) {
    const drawer = page.getByRole('dialog', { name: 'Sentence list' });
    const close = await drawer.getByRole('button', { name: 'Close', exact: true }).boundingBox();
    assert(close);
    expect(divider.x + divider.width).toBeGreaterThan(close.x + close.width / 2);
    expect(divider.y).toBeGreaterThanOrEqual(close.y + close.height);
  } else {
    const card = await page
      .locator('.chakra-card__root')
      .filter({ has: samplePanel })
      .boundingBox();
    assert(card);
    expect(firstRow.x - card.x).toBeCloseTo(card.x + card.width - firstRow.x - firstRow.width, 0);
  }

  await page.getByRole('tab', { name: 'My sentences' }).click();
  const empty = page.getByRole('tabpanel', { name: 'My sentences' });
  await expect(empty.getByText("You haven't added any sentences yet")).toBeVisible();
  await expect(empty).toHaveJSProperty('clientHeight', loadingSize.height);
  await expect(empty).toHaveJSProperty('clientWidth', loadingSize.width);

  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 300 });
    await page.getByRole('tab', { name: 'Sample sentences' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sentence list' });
    await expect(dialog).toBeInViewport({ ratio: 1 });
    const lastSample = samplePanel.getByRole('link').last();
    await lastSample.scrollIntoViewIfNeeded();
    await expect(lastSample).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
  }
});

test('switching sentences confirms unsaved tags and keeps them when cancelled', async ({
  page,
  isMobile,
}) => {
  const userSentence = 'We practice every day.';
  const firstSample = 'Global warming is a significant issue that needs our immediate attention.';
  const secondSample = 'The idea that she proposed was innovative.';
  await page.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    localStorage.setItem(
      'userAnalysisList',
      JSON.stringify([
        {
          id: 'practice',
          source: 'user',
          sentence: ['We', 'practice', 'every', 'day', '.'],
          createdAt: '2026-12-01T00:00:00.000Z',
          rootSegment: { id: 123456789, begin: 0, end: 5, constituents: [], children: [] },
          isAnalyzedByGPT: false,
        },
      ]),
    );
  });
  await page.goto('/editor/sample/0');

  const region = page.getByRole('region', { name: 'Sentence structure' });
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const openList = page.getByRole('button', { name: 'Sentence list', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Sentence list' });
  const list = isMobile ? sheet : page;
  const confirmation = page.getByRole('alertdialog', { name: 'Switch sentences?' });
  const firstRow = list.getByRole('link', { name: firstSample });
  const sampleTab = list.getByRole('tab', { name: 'Sample sentences' });
  const userTab = list.getByRole('tab', { name: 'My sentences' });
  const userRow = list.getByRole('link', { name: userSentence });
  const close = sheet.getByRole('button', { name: 'Close', exact: true });

  await addSubjectTag(page, isMobile);
  if (isMobile) await openList.tap();

  await expect(firstRow).toHaveAttribute('aria-current', 'page');
  await firstRow.click();
  await expect(confirmation).toBeHidden();
  if (isMobile) {
    await expect
      .poll(async () => {
        const [first, second, button] = await Promise.all([
          userTab.boundingBox(),
          sampleTab.boundingBox(),
          close.boundingBox(),
        ]);
        return (
          !!first &&
          !!second &&
          !!button &&
          Math.abs(first.y - second.y) < 2 &&
          Math.abs(first.y - button.y) < 2 &&
          button.x >= second.x + second.width
        );
      })
      .toBe(true);
    await close.tap();
    await expect(sheet).toBeHidden();
    await expect(openList).toBeFocused();
    await expect(save).toBeEnabled();
    await openList.tap();
  }

  await userTab.click();
  await userRow.click();
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).toBeHidden();
  await expect(page).toHaveURL(/\/editor\/sample\/0$/);
  await expect(userRow).toBeVisible();
  if (isMobile) {
    await close.tap();
    await expect(sheet).toBeHidden();
  }
  await expect(region.getByText('Global', { exact: true })).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(region.locator('[data-constituent-label="subject"]')).toHaveCount(2);

  if (isMobile) await openList.tap();
  await userRow.click();
  await confirmation.getByRole('button', { name: 'Switch sentence', exact: true }).click();
  await expect(page).toHaveURL('/editor/user/practice');
  await expect(sheet).toBeHidden();
  await expect(region.getByText('practice', { exact: true })).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();

  if (isMobile) await openList.tap();
  await expect(userRow).toHaveAttribute('aria-current', 'page');
  await sampleTab.click();
  await list.getByRole('link', { name: secondSample }).click();
  await expect(page).toHaveURL(new RegExp(`/editor/sample/${samples[1].id}$`));
  await expect(sheet).toBeHidden();
  await expect(region.getByText('innovative', { exact: true })).toBeVisible();
});

test('mobile sentence list button shows a leading icon without breaking narrow toolbar layouts', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile sentence list trigger');
  const locales = [
    {
      language: 'ko',
      button: '문장 목록',
      switches: ['약칭', '태그 설명'],
      singleRow: true,
    },
    {
      language: 'ja',
      button: '英文の一覧',
      switches: ['略称', 'タグの説明'],
      singleRow: true,
    },
    {
      language: 'zh-Hans',
      button: '句子列表',
      switches: ['缩写', '标签说明'],
      singleRow: true,
    },
    {
      language: 'en',
      button: 'Sentence list',
      switches: ['Abbreviations', 'Tag descriptions'],
      singleRow: false,
    },
  ] as const;

  await page.goto(`/editor/sample/${samples[0].id}`);

  for (const { language, button, switches, singleRow } of locales) {
    await page.evaluate((lang) => localStorage.setItem('syntax-analyzer-language', lang), language);
    await page.reload();

    const trigger = page.getByRole('button', { name: button, exact: true });
    const icon = trigger.locator('svg');
    await expect(trigger).toBeInViewport({ ratio: 1 });
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute('aria-hidden', 'true');

    const [iconBox, triggerBox, labelBox, firstSwitch, secondSwitch, hasOverflow] =
      await Promise.all([
        icon.boundingBox(),
        trigger.boundingBox(),
        trigger.evaluate((element) => {
          const textNode = Array.from(element.childNodes).find(
            (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          );
          if (!textNode) return null;
          const range = document.createRange();
          range.selectNodeContents(textNode);
          const rect = range.getBoundingClientRect();
          return { x: rect.x, width: rect.width };
        }),
        page.getByRole('switch', { name: switches[0], exact: true }).locator('..').boundingBox(),
        page.getByRole('switch', { name: switches[1], exact: true }).locator('..').boundingBox(),
        page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        ),
      ]);

    assert(iconBox && triggerBox && labelBox && firstSwitch && secondSwitch);
    expect(hasOverflow).toBe(false);
    expect(iconBox.x + iconBox.width).toBeLessThan(labelBox.x);
    expect(triggerBox.x).toBeGreaterThanOrEqual(firstSwitch.x + firstSwitch.width);
    expect(triggerBox.x).toBeGreaterThanOrEqual(secondSwitch.x + secondSwitch.width);
    if (singleRow) {
      expect(Math.abs(firstSwitch.y - secondSwitch.y)).toBeLessThan(2);
      expect(Math.abs(firstSwitch.y - triggerBox.y)).toBeLessThan(2);
    }
  }
});
