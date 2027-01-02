import assert from 'node:assert/strict';
import { expect, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

const SAMPLE_PATH = `/editor/sample/${samples[0].id}`;

test.beforeEach(async ({ page }) => {
  // Dev-only devtools launchers overlap the bottom toolbar corners at mobile viewports.
  await page.addInitScript(() => {
    const style = document.createElement('style');
    style.textContent = '#jotai-devtools-root, .tsqd-parent-container { display: none !important }';
    document.addEventListener('DOMContentLoaded', () => document.head.append(style));
  });
});

async function setLanguage(page: Page, language: 'ko' | 'en' | 'ja' | 'zh-Hans') {
  await page.addInitScript(
    (lang) => localStorage.setItem('syntax-analyzer-language', lang),
    language,
  );
}

test('mobile toolbar starts expanded, collapses to a full-width slim bar keeping the chevron aligned, and resets on reload or re-entry', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap toolbar');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const scrollViewport = page.locator('[data-sentence-scroll]');
  const picker = toolbar.getByRole('button', { name: /^태그 선택/ });
  const collapseButton = toolbar.getByRole('button', { name: '태깅 도구막대 접기', exact: true });
  const expandButton = toolbar.getByRole('button', { name: /태깅 도구막대 펼치기/ });

  await expect(picker).toBeVisible();
  await expect(collapseButton).toBeVisible();
  await expect(collapseButton).toHaveAttribute('aria-expanded', 'true');

  const [expandedToolbarBox, expandedButtonBox, expandedChevronBox, expandedScrollBox] =
    await Promise.all([
      toolbar.boundingBox(),
      collapseButton.boundingBox(),
      collapseButton.locator('svg').boundingBox(),
      scrollViewport.boundingBox(),
    ]);
  assert(expandedToolbarBox && expandedButtonBox && expandedChevronBox && expandedScrollBox);
  expect(expandedButtonBox.width).toBeGreaterThanOrEqual(44);
  expect(expandedButtonBox.height).toBeGreaterThanOrEqual(44);

  await collapseButton.tap();

  await expect(picker).toBeHidden();
  const summaryLabel = toolbar.getByText('태깅 도구', { exact: true });
  await expect(summaryLabel).toBeVisible();
  await expect(expandButton).toBeVisible();
  await expect(expandButton).toHaveAttribute('aria-expanded', 'false');

  const [collapsedToolbarBox, collapsedButtonBox, collapsedChevronBox, collapsedScrollBox] =
    await Promise.all([
      toolbar.boundingBox(),
      expandButton.boundingBox(),
      expandButton.locator('svg').last().boundingBox(),
      scrollViewport.boundingBox(),
    ]);
  assert(collapsedToolbarBox && collapsedButtonBox && collapsedChevronBox && collapsedScrollBox);
  expect(collapsedButtonBox.width).toBeGreaterThanOrEqual(collapsedToolbarBox.width - 1);
  expect(collapsedButtonBox.height).toBeGreaterThanOrEqual(44);
  expect(
    Math.abs(
      collapsedChevronBox.x +
        collapsedChevronBox.width / 2 -
        (expandedChevronBox.x + expandedChevronBox.width / 2),
    ),
  ).toBeLessThan(1.5);
  expect(collapsedToolbarBox.height).toBeLessThan(expandedToolbarBox.height);
  expect(collapsedScrollBox.height).toBeGreaterThan(expandedScrollBox.height);

  // Tapping the summary text on the left side of the collapsed bar expands it.
  await summaryLabel.tap();
  await expect(picker).toBeVisible();
  await expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
  const reopenedChevronBox = await collapseButton.locator('svg').boundingBox();
  assert(reopenedChevronBox);
  expect(
    Math.abs(
      reopenedChevronBox.x +
        reopenedChevronBox.width / 2 -
        (expandedChevronBox.x + expandedChevronBox.width / 2),
    ),
  ).toBeLessThan(1.5);

  await collapseButton.tap();
  await expect(expandButton).toBeVisible();
  await page.reload();
  await expect(picker).toBeVisible();
  await expect(collapseButton).toHaveAttribute('aria-expanded', 'true');

  await collapseButton.tap();
  await expect(expandButton).toBeVisible();
  const nav = page.getByRole('navigation', { name: '주 메뉴' });
  await nav.getByRole('link', { name: '분석', exact: true }).tap();
  await expect(page).toHaveURL('/analyzer');
  await nav.getByRole('link', { name: '편집기', exact: true }).tap();
  await expect(page).toHaveURL(SAMPLE_PATH);
  await expect(picker).toBeVisible();
  await expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
});

test('collapsed slim bar summarizes selected tag, pending range, delete mode, and unsaved changes', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap toolbar');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const region = page.getByRole('region', { name: '구문 문장' });
  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const picker = toolbar.getByRole('button', { name: /^태그 선택/ });
  const apply = toolbar.getByRole('button', { name: '적용', exact: true });
  const deleteButton = toolbar.getByRole('button', { name: '태그 삭제', exact: true });
  const undoButton = toolbar.getByRole('button', { name: '실행 취소', exact: true });
  const collapseButton = toolbar.getByRole('button', { name: '태깅 도구막대 접기', exact: true });
  const expandButton = toolbar.getByRole('button', { name: /태깅 도구막대 펼치기/ });

  await picker.tap();
  await page.getByRole('dialog').getByRole('button', { name: '동사', exact: true }).tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('v', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('동사', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('미저장', { exact: true })).toBeHidden();

  // Selecting a word before collapsing shows the pending range and lets Escape cancel it.
  await expandButton.tap();
  await region.getByRole('button', { name: '1번째 단어: Global' }).tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('1번째 단어', { exact: true })).toBeVisible();
  await expandButton.focus();
  await page.keyboard.press('Escape');
  await expect(toolbar.getByText('1번째 단어', { exact: true })).toBeHidden();

  await expandButton.tap();
  await region.getByRole('button', { name: '1번째 단어: Global' }).tap();
  await apply.tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('v', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('동사', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('미저장', { exact: true })).toBeVisible();

  await expandButton.tap();
  await deleteButton.tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('삭제 모드', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('미저장', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('동사', { exact: true })).toBeHidden();

  await expandButton.tap();
  await deleteButton.tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('태깅 도구', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('미저장', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('삭제 모드', { exact: true })).toBeHidden();

  await expandButton.tap();
  await undoButton.tap();
  await collapseButton.tap();
  await expect(toolbar.getByText('태깅 도구', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('미저장', { exact: true })).toBeHidden();
});

test('320px viewport keeps all six action-row buttons on one row, truncates long summaries cleanly, and avoids clipping at 200% text scaling', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap toolbar');
  await setLanguage(page, 'en');
  await page.goto(SAMPLE_PATH);

  const region = page.getByRole('region', { name: 'Sentence structure' });
  const toolbar = page.getByRole('region', { name: 'Tagging toolbar' });
  const pickerRowButtons = [
    toolbar.getByRole('button', { name: /^Choose a tag/ }),
    toolbar.getByRole('button', { name: 'Apply', exact: true }),
    toolbar.getByRole('button', { name: 'Clear selection', exact: true }),
  ];
  const pickerRowBoxes = (
    await Promise.all(pickerRowButtons.map((button) => button.boundingBox()))
  ).map((box) => {
    assert(box);
    return box;
  });
  const label = pickerRowButtons[0].getByText('Choose a tag', { exact: true });
  expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  for (const box of pickerRowBoxes) {
    expect(Math.abs(box.y - pickerRowBoxes[0].y)).toBeLessThan(2);
    expect(box.x + box.width).toBeLessThanOrEqual(320.5);
  }

  const rowButtons = [
    toolbar.getByRole('button', { name: 'Delete tag', exact: true }),
    toolbar.getByRole('button', { name: 'Reset to saved state', exact: true }),
    toolbar.getByRole('button', { name: 'Undo', exact: true }),
    toolbar.getByRole('button', { name: 'Redo', exact: true }),
    toolbar.getByRole('button', { name: 'Save tags', exact: true }),
    toolbar.getByRole('button', { name: 'Collapse tagging toolbar', exact: true }),
  ];

  const rawBoxes = await Promise.all(rowButtons.map((button) => button.boundingBox()));
  const boxes = rawBoxes.map((box) => {
    assert(box);
    return box;
  });
  const firstBox = boxes[0];
  assert(firstBox);
  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(box.y - firstBox.y)).toBeLessThan(2);
    expect(box.x + box.width).toBeLessThanOrEqual(320.5);
  }
  for (let index = 1; index < boxes.length; index++) {
    const previous = boxes[index - 1];
    const current = boxes[index];
    assert(previous && current);
    expect(current.x).toBeGreaterThanOrEqual(previous.x + previous.width);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ).toBe(false);

  const collapseButton = rowButtons[rowButtons.length - 1];
  const expandButton = toolbar.getByRole('button', { name: /Expand tagging toolbar/ });
  await collapseButton.tap();
  const idleHeight = (await toolbar.boundingBox())?.height;
  assert(idleHeight);

  await expandButton.tap();
  await toolbar.getByRole('button', { name: /^Choose a tag/ }).tap();
  const dialog = page.getByRole('dialog', { name: 'Choose a tag' });
  await dialog.getByRole('tab', { name: 'Phrases' }).tap();
  await dialog.getByRole('button', { name: 'Prepositional phrase', exact: true }).tap();
  await region.getByRole('button', { name: 'Word 1: Global' }).tap();
  await toolbar.getByRole('button', { name: 'Apply', exact: true }).tap();
  await collapseButton.tap();

  await expect(toolbar.getByText('prp.phr', { exact: true })).toBeVisible();
  await expect(toolbar.getByText('Unsaved', { exact: true })).toBeVisible();
  const [summaryToolbarBox, unsavedBox, chevronBox, hasOverflow] = await Promise.all([
    toolbar.boundingBox(),
    toolbar.getByText('Unsaved', { exact: true }).boundingBox(),
    expandButton.locator('svg').last().boundingBox(),
    page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ]);
  assert(summaryToolbarBox && unsavedBox && chevronBox);
  expect(hasOverflow).toBe(false);
  expect(Math.abs(summaryToolbarBox.height - idleHeight)).toBeLessThan(2);
  expect(unsavedBox.x + unsavedBox.width).toBeLessThanOrEqual(chevronBox.x);

  // At 200% text scaling on 375px, the tag picker wraps cleanly instead of hiding its label
  // and icon buttons keep balanced square proportions.
  await expandButton.tap();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const pickerButton = toolbar.getByRole('button', { name: /^Choose a tag/ });
  const [pickerBox, pickerIconBox, scaledCollapseBox, scaledOverflow] = await Promise.all([
    pickerButton.boundingBox(),
    pickerButton.locator('svg').boundingBox(),
    collapseButton.boundingBox(),
    page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ]);
  assert(pickerBox && pickerIconBox && scaledCollapseBox);
  expect(scaledOverflow).toBe(false);
  const list = await page.getByRole('button', { name: 'Sentence list', exact: true }).boundingBox();
  const descriptions = await page.getByText('Tag descriptions', { exact: true }).boundingBox();
  assert(list && descriptions);
  expect(list.y).toBeGreaterThanOrEqual(descriptions.y + descriptions.height - 1);
  const apply = toolbar.getByRole('button', { name: 'Apply', exact: true });
  const clear = toolbar.getByRole('button', { name: 'Done', exact: true });
  const deleteTag = rowButtons[0];
  const [applyBox, clearBox, deleteBox] = await Promise.all([
    apply.boundingBox(),
    clear.boundingBox(),
    deleteTag.boundingBox(),
  ]);
  assert(applyBox && clearBox && deleteBox);
  expect(deleteBox.y).toBeGreaterThanOrEqual(
    Math.max(applyBox.y + applyBox.height, clearBox.y + clearBox.height) - 1,
  );
  await collapseButton.tap();
  await expect(expandButton).toBeInViewport({ ratio: 1 });
  expect(pickerBox.width).toBeGreaterThanOrEqual(200);
  expect(pickerIconBox.x + pickerIconBox.width).toBeLessThanOrEqual(pickerBox.x + pickerBox.width);
  expect(Math.abs(scaledCollapseBox.width - scaledCollapseBox.height)).toBeLessThanOrEqual(2);
});

test('collapsing preserves sentence scrolling, vertical scrollbar, and short-viewport layout', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap toolbar');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const scrollViewport = page.locator('[data-sentence-scroll]');
  const scrollbar = scrollViewport
    .locator('..')
    .locator('> [data-part="scrollbar"][data-orientation="vertical"]');
  const thumb = scrollbar.locator('[data-part="thumb"]');
  const collapseButton = toolbar.getByRole('button', { name: '태깅 도구막대 접기', exact: true });
  const expandButton = toolbar.getByRole('button', { name: /태깅 도구막대 펼치기/ });

  await page.getByRole('button', { name: '해설', exact: true }).tap();
  await expect
    .poll(() => scrollViewport.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);

  const beforeHeight = (await scrollViewport.boundingBox())?.height;
  assert(beforeHeight);

  await collapseButton.tap();
  await expect(toolbar).toBeInViewport({ ratio: 1 });
  const afterHeight = (await scrollViewport.boundingBox())?.height;
  assert(afterHeight);
  expect(afterHeight).toBeGreaterThan(beforeHeight);

  await expect(scrollbar).toBeVisible();
  const thumbBefore = await thumb.boundingBox();
  assert(thumbBefore);
  await scrollViewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect.poll(() => scrollViewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect.poll(async () => (await thumb.boundingBox())?.y ?? 0).toBeGreaterThan(thumbBefore.y);

  const buttonPaddingBottom = await expandButton.evaluate((el) =>
    Number.parseFloat(getComputedStyle(el).paddingBottom),
  );
  expect(buttonPaddingBottom).toBeGreaterThanOrEqual(8);

  await page.setViewportSize({ width: 667, height: 320 });
  const [shortScrollBox, shortToolbarBox, hasOverflow] = await Promise.all([
    scrollViewport.boundingBox(),
    toolbar.boundingBox(),
    page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ]);
  assert(shortScrollBox && shortToolbarBox);
  expect(hasOverflow).toBe(false);
  expect(shortScrollBox.height).toBeGreaterThanOrEqual(64);
  expect(shortToolbarBox.y + shortToolbarBox.height).toBeLessThanOrEqual(321);
});

for (const key of ['Enter', 'Space'] as const) {
  test(`toggling the toolbar with ${key} preserves focus on the toggle button`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile tap toolbar');
    await setLanguage(page, 'ko');
    await page.goto(SAMPLE_PATH);

    const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
    const collapseButton = toolbar.getByRole('button', {
      name: '태깅 도구막대 접기',
      exact: true,
    });
    const expandButton = toolbar.getByRole('button', {
      name: /태깅 도구막대 펼치기/,
    });

    await collapseButton.focus();
    await expect(collapseButton).toBeFocused();
    await page.keyboard.press(key);

    await expect(expandButton).toBeFocused();
    await expect(expandButton).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press(key);
    await expect(collapseButton).toBeFocused();
    await expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
  });
}

test('toolbar toggle labels and default summary are localized in all supported languages', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap toolbar');
  const locales = [
    ['ko', '태깅 도구막대 접기', '태깅 도구막대 펼치기', '태깅 도구'],
    ['en', 'Collapse tagging toolbar', 'Expand tagging toolbar', 'Tagging tools'],
    ['ja', 'タグ付けツールバーを折りたたむ', 'タグ付けツールバーを展開', 'タグ付けツール'],
    ['zh-Hans', '折叠标注工具栏', '展开标注工具栏', '标注工具'],
  ] as const;

  await page.goto(SAMPLE_PATH);
  for (const [language, collapseLabel, expandLabel, defaultSummary] of locales) {
    await page.evaluate((lang) => localStorage.setItem('syntax-analyzer-language', lang), language);
    await page.reload();

    const collapseButton = page.getByRole('button', { name: collapseLabel, exact: true });
    const expandButton = page.getByRole('button', {
      name: `${defaultSummary} ${expandLabel}`,
      exact: true,
    });
    await expect(collapseButton).toBeVisible();
    await collapseButton.tap();
    await expect(expandButton).toBeVisible();
    await expect(page.getByText(defaultSummary, { exact: true })).toBeVisible();
  }
});
