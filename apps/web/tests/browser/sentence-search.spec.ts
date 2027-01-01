import assert from 'node:assert/strict';
import { expect, type Locator, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

async function visibleBounds(locator: Locator) {
  const bounds = await locator.boundingBox();
  assert(bounds, 'Expected a visible element with a bounding box');
  return bounds;
}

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

function makeSavedSentence(id: string, sentence: string[], isAnalyzedByGPT = false) {
  return {
    id,
    source: 'user' as const,
    sentence,
    createdAt: '2026-12-01T00:00:00.000Z',
    rootSegment: {
      id: 123456789,
      begin: 0,
      end: sentence.length,
      constituents: [],
      children: [],
    },
    isAnalyzedByGPT,
  };
}

test('analyzer searches the entire current tab, hides delete all, and leaves no stored or tracked query', async ({
  page,
}) => {
  const saved = Array.from({ length: 18 }, (_, index) =>
    makeSavedSentence(
      `saved-${index}`,
      index === 17
        ? ['Quiet', 'lanterns', ',', 'bright', 'enough', 'to', 'guide', 'the', 'ferry', '.']
        : ['Regular', 'practice', 'sentence', `number`, `${index}`, '.'],
    ),
  );
  const analyticsPayloads: string[] = [];
  await page.addInitScript((records) => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    localStorage.setItem('mock-analytics-consent', `stats:${crypto.randomUUID()}`);
    localStorage.setItem('userAnalysisList', JSON.stringify(records));
  }, saved);
  await page.route('**/api/mock-analytics', (route) => {
    analyticsPayloads.push(route.request().postData() ?? '');
    return route.abort();
  });
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 20 } }),
  );

  await page.goto('/analyzer');

  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const userPanel = page.getByRole('tabpanel', { name: 'My sentences' });
  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });
  const deleteAll = page.getByRole('button', { name: 'Delete all', exact: true });
  const openSearch = page.getByRole('button', { name: 'Search sentences', exact: true });
  const closeSearch = page.getByRole('button', { name: 'Close search', exact: true });
  const searchBox = page.getByRole('searchbox', { name: 'Search sentences', exact: true });

  await expect(userPanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(18);
  await expect(deleteAll).toBeVisible();
  await expect(openSearch).toHaveAttribute('aria-expanded', 'false');

  await openSearch.click();
  await expect(closeSearch).toHaveAttribute('aria-expanded', 'true');
  await expect(searchBox).toBeVisible();
  await expect(searchBox).toBeFocused();
  await expect(deleteAll).toBeHidden();

  // Search matches a sentence at the end of a long list with tokenJoiner punctuation and case/trim normalization.
  await searchBox.fill('  LANTERNS, bright  ');
  const rows = userPanel.getByRole('link', { name: /^Edit sentence:/ });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute('href', '/editor/user/saved-17');

  // Clear button inside the search input restores the full list and keeps focus in the input.
  await page.getByRole('search').getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(searchBox).toHaveValue('');
  await expect(searchBox).toBeFocused();
  await expect(rows).toHaveCount(18);

  // Switching tabs clears the search query and searches the newly active tab.
  await searchBox.fill('lanterns');
  await expect(rows).toHaveCount(1);
  await sampleTab.click();
  await expect(searchBox).toHaveValue('');
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(
    samples.length,
  );
  await searchBox.fill('  EATING, i  ');
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(1);
  await expect(
    samplePanel.getByRole('link', {
      name: 'Edit sentence: While eating, I noticed a bird flying by the window.',
    }),
  ).toBeVisible();

  // Escape closes search, clears query, and returns focus to the search button.
  await searchBox.press('Escape');
  await expect(searchBox).toBeHidden();
  await expect(openSearch).toBeFocused();
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(
    samples.length,
  );

  // Closing search restores Delete all on My sentences.
  await userTab.click();
  await expect(deleteAll).toBeVisible();
  await openSearch.click();
  await searchBox.fill('CanaryPrivateQuery');
  await expect(deleteAll).toBeHidden();

  // Query stays ephemeral: never written to URL, storage, or analytics.
  expect(new URL(page.url())).toMatchObject({ pathname: '/analyzer', search: '', hash: '' });
  const persisted = await page.evaluate(() => ({
    local: Object.entries(localStorage),
    session: Object.entries(sessionStorage),
  }));
  expect(JSON.stringify(persisted)).not.toContain('CanaryPrivateQuery');
  expect(analyticsPayloads.join('\n')).not.toContain('CanaryPrivateQuery');

  await closeSearch.click();
  await expect(searchBox).toBeHidden();
  await expect(deleteAll).toBeVisible();
  await expect(rows).toHaveCount(18);
});

test('no-results state can clear the query and stays distinct from empty, loading, and error states', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const firstResponse = Promise.withResolvers<void>();
  let shouldFail = true;
  await page.route('**/api/editor/samples', async (route) => {
    await firstResponse.promise;
    await route.fulfill(shouldFail ? { status: 503, json: {} } : { json: samples });
  });

  await page.goto('/analyzer');

  const userTab = page.getByRole('tab', { name: 'My sentences' });
  const sampleTab = page.getByRole('tab', { name: 'Sample sentences' });
  const userPanel = page.getByRole('tabpanel', { name: 'My sentences' });
  const samplePanel = page.getByRole('tabpanel', { name: 'Sample sentences' });

  // Sample loading state stays visible while searching.
  await expect(sampleTab).toHaveAttribute('aria-selected', 'true');
  await expect(samplePanel.getByRole('status')).toHaveText('Loading sample sentences…');
  await page.getByRole('button', { name: 'Search sentences', exact: true }).click();
  const searchBox = page.getByRole('searchbox', { name: 'Search sentences', exact: true });
  await searchBox.fill('zzz-no-match');
  await expect(samplePanel.getByRole('status')).toHaveText('Loading sample sentences…');
  await expect(samplePanel.getByText('No matching sentences')).toBeHidden();

  // Sample error state stays visible while searching.
  firstResponse.resolve();
  await expect(samplePanel.getByRole('alert')).toHaveText("Couldn't load sample sentences");
  await expect(samplePanel.getByText('No matching sentences')).toBeHidden();

  // Retrying loads samples and then applies the active search query to show no-results.
  shouldFail = false;
  await samplePanel.getByRole('button', { name: 'Try again' }).click();
  await expect(samplePanel.getByRole('status')).toHaveText('No matching sentences');
  await samplePanel.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(searchBox).toHaveValue('');
  await expect(searchBox).toBeFocused();
  await expect(samplePanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(
    samples.length,
  );

  // Empty user list stays distinct from no-results even when a search query is typed.
  await userTab.click();
  await expect(userPanel.getByText("You haven't added any sentences yet")).toBeVisible();
  await searchBox.fill('anything');
  await expect(userPanel.getByText("You haven't added any sentences yet")).toBeVisible();
  await expect(userPanel.getByText('No matching sentences')).toBeHidden();
});

test('search preserves sample and user explanation badges using original indices', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(
    (record) => {
      localStorage.setItem('syntax-analyzer-language', 'ko');
      localStorage.setItem('userAnalysisList', JSON.stringify([record]));
    },
    makeSavedSentence(
      'user-ai-1',
      ['The', 'library', 'remained', 'quiet', 'all', 'evening', '.'],
      true,
    ),
  );

  // Open the 2nd sample (original index 1) so its explanation loads into React Query cache.
  await page.goto(`/editor/sample/${samples[1].id}`);
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: '문장 번역', exact: true }).click();
  await expect(region.getByText('그녀가 제안한 아이디어는 참신했다.')).toBeVisible();

  const sheet = page.getByRole('dialog', { name: '문장 목록' });
  const list = isMobile ? sheet : page;
  if (isMobile) await page.getByRole('button', { name: '문장 목록', exact: true }).tap();

  const samplePanel = list.getByRole('tabpanel', { name: '샘플 문장' });
  await list.getByRole('button', { name: '문장 검색', exact: true }).click();
  const searchBox = list.getByRole('searchbox', { name: '문장 검색', exact: true });

  // Filter so samples[1] is the only visible result (filtered index 0, original index 1).
  await searchBox.fill('innovative');
  const matchedSample = samplePanel.getByRole('link');
  await expect(matchedSample).toHaveCount(1);
  await expect(matchedSample).toHaveAttribute('aria-current', 'page');
  await expect(matchedSample.getByText('Explained', { exact: true })).toBeVisible();

  // Filter to samples[0] and ensure it does not inherit samples[1]'s badge.
  await searchBox.fill('Global warming');
  await expect(matchedSample).toHaveCount(1);
  await expect(matchedSample).not.toContainText(/Explained|Translated/);

  // Filter user sentence and verify AI badge stays attached.
  await list.getByRole('tab', { name: '추가한 문장' }).click();
  await searchBox.fill('library');
  const matchedUser = list.getByRole('tabpanel', { name: '추가한 문장' }).getByRole('link');
  await expect(matchedUser).toHaveCount(1);
  await expect(matchedUser.getByText('AI', { exact: true })).toBeVisible();
});

test('editing and deleting from filtered results apply only to the selected sentence ID', async ({
  page,
}) => {
  const saved = [
    makeSavedSentence('alpha-id', ['Alpha', 'waves', 'calm', 'the', 'mind', '.']),
    makeSavedSentence('beta-id', ['Beta', 'testing', 'caught', 'the', 'edge', 'case', '.']),
    makeSavedSentence('gamma-id', ['Gamma', 'rays', 'travel', 'across', 'space', '.']),
  ];
  await page.addInitScript((records) => {
    localStorage.setItem('syntax-analyzer-language', 'en');
    localStorage.setItem('userAnalysisList', JSON.stringify(records));
  }, saved);

  await page.goto('/analyzer');
  const userPanel = page.getByRole('tabpanel', { name: 'My sentences' });
  await page.getByRole('button', { name: 'Search sentences', exact: true }).click();
  const searchBox = page.getByRole('searchbox', { name: 'Search sentences', exact: true });

  await searchBox.fill('beta');
  await expect(userPanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(1);
  await userPanel
    .getByRole('button', { name: 'Delete sentence: Beta testing caught the edge case.' })
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();

  await expect(userPanel.getByRole('status')).toHaveText('No matching sentences');
  await userPanel.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(userPanel.getByRole('link', { name: /^Edit sentence:/ })).toHaveCount(2);
  await expect(userPanel.getByText('Alpha waves calm the mind.')).toBeVisible();
  await expect(userPanel.getByText('Gamma rays travel across space.')).toBeVisible();

  await searchBox.fill('gamma');
  await userPanel
    .getByRole('link', { name: 'Edit sentence: Gamma rays travel across space.' })
    .click();
  await expect(page).toHaveURL('/editor/user/gamma-id');
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Gamma');
});

test('searching in the editor keeps the active sentence and unsaved tags intact and preserves switch confirmation', async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  await page.goto(`/editor/sample/${samples[0].id}`);

  const structure = page.getByRole('region', { name: 'Sentence structure' });
  const save = page.getByRole('button', { name: 'Save tags', exact: true });
  const subjects = structure.locator('[data-constituent-label="subject"]');
  const openList = page.getByRole('button', { name: 'Sentence list', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Sentence list' });
  const list = isMobile ? sheet : page;

  await expect(subjects).toHaveCount(1);
  await addSubjectTag(page, isMobile);
  await expect(subjects).toHaveCount(2);
  await expect(save).toBeEnabled();

  if (isMobile) await openList.tap();
  await list.getByRole('button', { name: 'Search sentences', exact: true }).click();
  const searchBox = list.getByRole('searchbox', { name: 'Search sentences', exact: true });
  await expect(searchBox).toBeFocused();
  await searchBox.fill('innovative');

  // Filtering out the active sentence does not change the route or unsaved tags.
  await expect(page).toHaveURL(`/editor/sample/${samples[0].id}`);
  if (!isMobile) {
    await expect(subjects).toHaveCount(2);
    await expect(save).toBeEnabled();
  }

  const targetLink = list.getByRole('link', {
    name: 'The idea that she proposed was innovative.',
  });
  await expect(targetLink).toBeVisible();
  await targetLink.click();

  const confirmation = page.getByRole('alertdialog', { name: 'Switch sentences?' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(confirmation).toBeHidden();
  await expect(page).toHaveURL(`/editor/sample/${samples[0].id}`);
  if (isMobile) {
    await sheet.getByRole('button', { name: 'Close', exact: true }).tap();
    await expect(sheet).toBeHidden();
  }
  await expect(subjects).toHaveCount(2);
  await expect(save).toBeEnabled();

  if (isMobile) {
    await openList.tap();
    await expect(sheet).toBeVisible();
    await list.getByRole('button', { name: 'Search sentences', exact: true }).tap();
    await list.getByRole('searchbox', { name: 'Search sentences', exact: true }).fill('innovative');
  }
  await targetLink.click();
  await confirmation.getByRole('button', { name: 'Switch sentence', exact: true }).click();
  await expect(page).toHaveURL(`/editor/sample/${samples[1].id}`);
  await expect(structure.getByText('innovative', { exact: true })).toBeVisible();
  await expect(save).toBeDisabled();

  // Reopening the mobile drawer resets search state.
  if (isMobile) {
    await expect(sheet).toBeHidden();
    await openList.tap();
    await expect(sheet.getByRole('searchbox')).toHaveCount(0);
    await expect(
      sheet.getByRole('tabpanel', { name: 'Sample sentences' }).getByRole('link'),
    ).toHaveCount(samples.length);
  }
});

test('all four locales keep tabs, search, and close buttons unobstructed on desktop and mobile drawer', async ({
  page,
  isMobile,
}) => {
  const locales = [
    {
      language: 'ko',
      openList: '문장 목록',
      userTab: '추가한 문장',
      sampleTab: '샘플 문장',
      openSearch: '문장 검색',
      closeSearch: '검색 닫기',
      closeDrawer: '닫기',
    },
    {
      language: 'en',
      openList: 'Sentence list',
      userTab: 'My sentences',
      sampleTab: 'Sample sentences',
      openSearch: 'Search sentences',
      closeSearch: 'Close search',
      closeDrawer: 'Close',
    },
    {
      language: 'ja',
      openList: '英文の一覧',
      userTab: '追加した英文',
      sampleTab: 'サンプル英文',
      openSearch: '英文を検索',
      closeSearch: '検索を閉じる',
      closeDrawer: '閉じる',
    },
    {
      language: 'zh-Hans',
      openList: '句子列表',
      userTab: '我的句子',
      sampleTab: '示例句子',
      openSearch: '搜索句子',
      closeSearch: '关闭搜索',
      closeDrawer: '关闭',
    },
  ] as const;

  await page.goto(`/editor/sample/${samples[0].id}`);

  for (const locale of locales) {
    await page.evaluate(
      (lang) => localStorage.setItem('syntax-analyzer-language', lang),
      locale.language,
    );
    await page.reload();

    const sheet = page.getByRole('dialog', { name: locale.openList });
    const list = isMobile ? sheet : page;
    if (isMobile) {
      await page.getByRole('button', { name: locale.openList, exact: true }).tap();
      await expect(sheet).toBeVisible();
      await sheet.evaluate((el) =>
        Promise.all(el.getAnimations().map((animation) => animation.finished)),
      );
    }

    const userTab = list.getByRole('tab', { name: locale.userTab, exact: true });
    const sampleTab = list.getByRole('tab', { name: locale.sampleTab, exact: true });
    const searchBtn = list.getByRole('button', { name: locale.openSearch, exact: true });
    const closeBtn = sheet.getByRole('button', { name: locale.closeDrawer, exact: true });

    await expect(userTab).toBeInViewport({ ratio: 1 });
    await expect(sampleTab).toBeInViewport({ ratio: 1 });
    await expect(searchBtn).toBeInViewport({ ratio: 1 });
    if (isMobile) await expect(closeBtn).toBeInViewport({ ratio: 1 });

    const [userBox, sampleBox, searchBox, closeBox] = await Promise.all([
      visibleBounds(userTab),
      visibleBounds(sampleTab),
      visibleBounds(searchBtn),
      isMobile ? visibleBounds(closeBtn) : Promise.resolve(null),
    ]);
    expect(Math.abs(userBox.y - sampleBox.y)).toBeLessThan(2);
    expect(Math.abs(userBox.y - searchBox.y)).toBeLessThan(2);
    expect(sampleBox.x).toBeGreaterThanOrEqual(userBox.x + userBox.width - 1);
    expect(searchBox.x).toBeGreaterThanOrEqual(sampleBox.x + sampleBox.width - 1);
    if (closeBox) {
      expect(searchBox.width).toBeGreaterThanOrEqual(44);
      expect(searchBox.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(userBox.y - closeBox.y)).toBeLessThan(2);
      expect(closeBox.x).toBeGreaterThanOrEqual(searchBox.x + searchBox.width - 1);
      expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }

    // Open search via touch/keyboard and confirm tabs & close button remain unobstructed above input.
    if (isMobile) {
      await searchBtn.tap();
    } else {
      await searchBtn.focus();
      await searchBtn.press('Enter');
    }
    const input = list.getByRole('searchbox', { name: locale.openSearch, exact: true });
    const closeSearchBtn = list.getByRole('button', { name: locale.closeSearch, exact: true });
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
    await expect(closeSearchBtn).toHaveAttribute('aria-expanded', 'true');

    const [openUserBox, openSampleBox, openCloseBox, inputBox] = await Promise.all([
      visibleBounds(userTab),
      visibleBounds(sampleTab),
      isMobile ? visibleBounds(closeBtn) : Promise.resolve(null),
      visibleBounds(input),
    ]);
    expect(inputBox.y).toBeGreaterThanOrEqual(openUserBox.y + openUserBox.height - 1);
    expect(inputBox.y).toBeGreaterThanOrEqual(openSampleBox.y + openSampleBox.height - 1);
    if (openCloseBox) {
      expect(inputBox.y).toBeGreaterThanOrEqual(openCloseBox.y + openCloseBox.height - 1);
    }

    // Escape closes only the search bar without closing the mobile drawer.
    await input.press('Escape');
    await expect(input).toBeHidden();
    await expect(searchBtn).toBeFocused();
    if (isMobile) {
      await expect(sheet).toBeVisible();
      await closeBtn.tap();
      await expect(sheet).toBeHidden();
    }
  }
});
