import assert from 'node:assert/strict';
import { expect, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

const SAMPLE_PATH = `/editor/sample/${samples[0].id}`;
const KO_POINTER_INSTRUCTIONS =
  '문법 태그를 선택한 후 단어를 클릭하거나 드래그하면 태깅할 수 있어요';
const KO_TAP_INSTRUCTIONS = '태그를 고른 뒤 단어를 선택하고 적용 버튼을 눌러 주세요.';

async function setLanguage(page: Page, language: 'ko' | 'en' | 'ja' | 'zh-Hans') {
  await page.addInitScript(
    (lang) => localStorage.setItem('syntax-analyzer-language', lang),
    language,
  );
}

test('dismissing the editor notice persists across reloads and re-entry in each mode', async ({
  page,
  isMobile,
}) => {
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const instructionText = isMobile ? KO_TAP_INSTRUCTIONS : KO_POINTER_INSTRUCTIONS;
  const noticeText = page.getByText(instructionText, { exact: true });
  const closeButton = page.getByRole('button', { name: '태깅 안내 닫기', exact: true });

  await expect(noticeText).toBeVisible();
  await expect(closeButton).toBeVisible();

  const closeBox = await closeButton.boundingBox();
  assert(closeBox);
  if (isMobile) {
    expect(closeBox.width).toBeGreaterThanOrEqual(44);
    expect(closeBox.height).toBeGreaterThanOrEqual(44);
    await closeButton.tap();
  } else {
    expect(closeBox.width).toBeGreaterThanOrEqual(24);
    expect(closeBox.height).toBeGreaterThanOrEqual(24);
    await closeButton.click();
  }

  await expect(noticeText).toBeHidden();
  await expect(closeButton).toBeHidden();

  await page.reload();
  await expect(page.getByRole('region', { name: '구문 문장' })).toBeVisible();
  await expect(noticeText).toBeHidden();

  const nav = page.getByRole('navigation', { name: '주 메뉴' });
  await nav.getByRole('link', { name: '분석', exact: true }).click();
  await expect(page).toHaveURL('/analyzer');
  await nav.getByRole('link', { name: '편집기', exact: true }).click();
  await expect(page).toHaveURL(SAMPLE_PATH);
  await expect(noticeText).toBeHidden();
});

test('pointer mode and tap mode dismissal states stay independent', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop viewport can switch between pointer and tap widths');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const pointerNotice = page.getByText(KO_POINTER_INSTRUCTIONS, { exact: true });
  const tapNotice = page.getByText(KO_TAP_INSTRUCTIONS, { exact: true });
  const closeButton = page.getByRole('button', { name: '태깅 안내 닫기', exact: true });

  await expect(pointerNotice).toBeVisible();
  await closeButton.click();
  await expect(pointerNotice).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(tapNotice).toBeVisible();
  await expect(closeButton).toBeVisible();

  await closeButton.click();
  await expect(tapNotice).toBeHidden();

  await page.reload();
  await expect(tapNotice).toBeHidden();

  await page.evaluate(() => localStorage.removeItem('pointerInstructionsDismissed'));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await expect(pointerNotice).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(tapNotice).toBeHidden();
});

test('the expanded tag list leaves the sentence visible on a small desktop', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Desktop two-column layout');
  await setLanguage(page, 'en');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(SAMPLE_PATH);
  await expect(page.getByRole('button', { name: /^General/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  const region = page.getByRole('region', { name: 'Sentence structure' });
  await expect(region.getByText('Global', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(region.getByText('Subject', { exact: true }).first()).toBeInViewport({ ratio: 1 });
});

test('dismissing the notice keeps desktop columns top-aligned', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop two-column layout');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const noticeText = page.getByText(KO_POINTER_INSTRUCTIONS, { exact: true });
  const closeButton = page.getByRole('button', { name: '태깅 안내 닫기', exact: true });
  const accordion = page.getByRole('button', { name: /^일반/ });
  const controlCard = page
    .locator('.chakra-card__root')
    .filter({ has: page.getByRole('switch', { name: '약칭', exact: true }) });

  await expect(noticeText).toBeVisible();
  const [beforeLeft, beforeRight] = await Promise.all([
    accordion.boundingBox(),
    controlCard.boundingBox(),
  ]);
  assert(beforeLeft && beforeRight);
  expect(Math.abs(beforeLeft.y - beforeRight.y)).toBeLessThan(2);

  await closeButton.click();
  await expect(noticeText).toBeHidden();

  const [afterLeft, afterRight] = await Promise.all([
    accordion.boundingBox(),
    controlCard.boundingBox(),
  ]);
  assert(afterLeft && afterRight);
  expect(Math.abs(afterLeft.y - afterRight.y)).toBeLessThan(2);
  expect(afterLeft.y).toBeLessThan(beforeLeft.y);
});

test('dismissing the notice preserves mobile scrolling and short-viewport layout', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap layout');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const noticeText = page.getByText(KO_TAP_INSTRUCTIONS, { exact: true });
  const closeButton = page.getByRole('button', { name: '태깅 안내 닫기', exact: true });
  const scrollViewport = page.locator('[data-sentence-scroll]');
  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });

  await expect(noticeText).toBeVisible();
  const beforeBox = await scrollViewport.boundingBox();
  assert(beforeBox);

  await closeButton.tap();
  await expect(noticeText).toBeHidden();

  const afterBox = await scrollViewport.boundingBox();
  assert(afterBox);
  expect(afterBox.y).toBeLessThan(beforeBox.y);
  expect(afterBox.height).toBeGreaterThan(beforeBox.height);
  await expect(toolbar).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: '해설', exact: true }).tap();
  await expect
    .poll(() => scrollViewport.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);
  await scrollViewport.evaluate((el) => {
    el.scrollTop = 120;
  });
  await expect.poll(() => scrollViewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

  await page.setViewportSize({ width: 667, height: 320 });
  const shortControls = page.getByRole('button', { name: '문장 목록', exact: true });
  const [controlsBox, shortSentenceBox, hasHorizontalOverflow] = await Promise.all([
    shortControls.boundingBox(),
    scrollViewport.boundingBox(),
    page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
  ]);
  assert(controlsBox && shortSentenceBox);
  expect(hasHorizontalOverflow).toBe(false);
  expect(shortSentenceBox.height).toBeGreaterThanOrEqual(64);
  expect(shortSentenceBox.y).toBeGreaterThanOrEqual(controlsBox.y + controlsBox.height);
});

for (const key of ['Enter', 'Space'] as const) {
  test(`closing the notice with ${key} moves focus cleanly without activating the next control`, async ({
    page,
    isMobile,
  }) => {
    await setLanguage(page, 'ko');
    await page.goto(SAMPLE_PATH);

    const closeButton = page.getByRole('button', { name: '태깅 안내 닫기', exact: true });
    await closeButton.focus();
    await expect(closeButton).toBeFocused();
    await page.keyboard.press(key);

    await expect(closeButton).toBeHidden();
    if (isMobile) {
      const firstSwitch = page.getByRole('switch', { name: '약칭', exact: true });
      await expect(firstSwitch).toBeFocused();
      await expect(firstSwitch).not.toBeChecked();
    } else {
      const firstAccordion = page.getByRole('button', { name: /^일반/ });
      await expect(firstAccordion).toBeFocused();
      await expect(firstAccordion).toHaveAttribute('aria-expanded', 'true');
    }
  });
}

test('korean tap instructions and status prompts use consistent polite wording', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Mobile tap prompts');
  await setLanguage(page, 'ko');
  await page.goto(SAMPLE_PATH);

  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const status = toolbar.getByRole('status');
  await expect(page.getByText(KO_TAP_INSTRUCTIONS, { exact: true })).toBeVisible();

  await toolbar.getByRole('button', { name: /^태그 선택/ }).tap();
  await page.getByRole('dialog').getByRole('button', { name: '주어', exact: true }).tap();
  await expect(status).toHaveText(
    '시작 단어를 탭해 주세요. 범위를 선택하려면 끝 단어도 탭해 주세요.',
  );

  // The dev-only Jotai toggle overlaps the first toolbar button at this viewport.
  await toolbar.getByRole('button', { name: '태그 삭제', exact: true }).press('Enter');
  await expect(status).toHaveText('삭제할 태그를 탭해 주세요.');
});

test('close button exposes a localized accessible label in all supported languages', async ({
  page,
}) => {
  const expectedLabels = [
    ['ko', '태깅 안내 닫기'],
    ['en', 'Close tagging instructions'],
    ['ja', 'タグ付けの案内を閉じる'],
    ['zh-Hans', '关闭标注说明'],
  ] as const;

  await page.goto(SAMPLE_PATH);
  for (const [language, label] of expectedLabels) {
    await page.evaluate((lang) => localStorage.setItem('syntax-analyzer-language', lang), language);
    await page.reload();
    await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
  }
});
