import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { SYNTAX_CONSTITUENTS } from 'syntax-analyzer-shared/syntax-constituents.js';
import type { TAnalysis, TSegment } from '../../src/features/syntax-editor/types/analysis';

const explanationEndpoint = '**/api/analyzer/explanation';

let nextId = 0;

function segment(
  begin: number,
  end: number,
  labels: string[],
  children: TSegment[] = [],
): TSegment {
  return {
    id: ++nextId,
    begin,
    end,
    constituents: labels.map((label) => {
      const tag = SYNTAX_CONSTITUENTS.find((entry) => entry.label === label);
      if (!tag) throw new Error(`Unknown syntax label: ${label}`);
      const type = tag.type === 'token' && end - begin > 1 ? 'token-group' : tag.type;
      return { ...tag, type, id: ++nextId };
    }),
    children,
  };
}

function createNestedUserAnalysis(): TAnalysis {
  const sentence = [
    'If',
    'the',
    'bus',
    'stalls',
    ',',
    'our',
    'cafe',
    'holds',
    'their',
    'table',
    'for',
    'ten',
    'minutes',
    '.',
  ];
  return {
    id: 'export-nested',
    source: 'user',
    createdAt: '2026-12-27T00:00:00.000Z',
    sentence,
    isAnalyzedByGPT: true,
    rootSegment: segment(
      0,
      sentence.length,
      [],
      [
        segment(
          0,
          4,
          ['adverbial clause'],
          [
            segment(0, 1, ['conjunction']),
            segment(1, 3, ['subject', 'noun phrase'], [segment(1, 2, ['determiner'])]),
            segment(3, 4, ['verb']),
          ],
        ),
        segment(5, 7, ['subject', 'noun phrase'], [segment(5, 6, ['determiner'])]),
        segment(7, 8, ['verb']),
        segment(8, 10, ['direct object', 'noun phrase']),
        segment(
          10,
          13,
          ['prepositional phrase'],
          [segment(11, 13, ['prepositional object', 'noun phrase'])],
        ),
      ],
    ),
  };
}

async function openUserAnalysis(page: Page, analysis: TAnalysis) {
  await page.addInitScript((stored) => {
    localStorage.setItem('userAnalysisList', JSON.stringify([stored]));
  }, analysis);
  await page.goto(`/editor/user/${analysis.id}`);
  return page.getByRole('region', { name: '구문 문장' });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
});

async function readCanvasSnapshot(canvas: Locator) {
  return canvas.evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) throw new Error('Expected canvas element');
    const ctx = element.getContext('2d');
    if (!ctx) throw new Error('2D context missing');
    const sampleCorner = ctx.getImageData(20, 20, 1, 1).data;
    const sampleCenter = ctx.getImageData(
      0,
      0,
      Math.min(element.width, 400),
      Math.min(element.height, 200),
    ).data;
    let nonBackgroundPixels = 0;
    for (let i = 0; i < sampleCenter.length; i += 4) {
      if (
        sampleCenter[i] !== sampleCorner[0] ||
        sampleCenter[i + 1] !== sampleCorner[1] ||
        sampleCenter[i + 2] !== sampleCorner[2]
      ) {
        nonBackgroundPixels++;
      }
    }
    return {
      width: element.width,
      height: element.height,
      bgRgb: [sampleCorner[0], sampleCorner[1], sampleCorner[2]],
      nonBackgroundPixels,
    };
  });
}

async function openExportOverlay(page: Page) {
  const region = page.getByRole('region', { name: '구문 문장' });
  const trigger = region.getByRole('button', { name: '이미지로 저장' });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '이미지로 저장' });
  await expect(dialog).toBeVisible();
  const canvas = dialog.getByRole('img', { name: '분석 결과 이미지 미리보기' });
  await expect(canvas).toBeVisible();
  await expect
    .poll(async () => (await readCanvasSnapshot(canvas)).nonBackgroundPixels)
    .toBeGreaterThan(20);
  const overflow = await dialog.evaluate((panel) => {
    const bounds = panel.getBoundingClientRect();
    return Array.from(panel.querySelectorAll('[role="radiogroup"]')).some((group) => {
      const rect = group.getBoundingClientRect();
      return rect.left < bounds.left || rect.right > bounds.right;
    });
  });
  expect(overflow).toBe(false);
  return { dialog, canvas };
}

test('exports analysis image with theme, wrapping, and translation options', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 850 });
  const translation = '지구 온난화는 즉각적인 관심이 필요한 중요한 문제입니다.';
  await page.route(explanationEndpoint, (route) =>
    route.fulfill({
      json: {
        translation,
        words: [],
        expressions: [],
        grammar: [],
      },
    }),
  );

  // Sample 0 is a longer sentence that wraps in wrap mode and stretches in single-line mode.
  await page.goto('/editor/sample/0');
  const region = page.getByRole('region', { name: '구문 문장' });
  await expect(region.getByRole('button', { name: '이미지로 저장' })).toBeVisible();
  expect(await region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  // Open translation so it defaults to included in the export overlay.
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await expect(region.getByText(translation)).toBeVisible();

  const { dialog, canvas } = await openExportOverlay(page);
  const initial = await readCanvasSnapshot(canvas);
  // High-DPI Retina export (@3x default) renders > 1500px wide for readable study cards.
  expect(initial.width).toBeGreaterThanOrEqual(1500);

  // Switching theme updates canvas background between dark and light palettes.
  await dialog.getByText('라이트', { exact: true }).click();
  await expect.poll(async () => (await readCanvasSnapshot(canvas)).bgRgb).toEqual([255, 255, 255]);
  await dialog.getByText('다크', { exact: true }).click();
  await expect.poll(async () => (await readCanvasSnapshot(canvas)).bgRgb).toEqual([17, 17, 17]);

  // Translation switch defaults to checked when translation is open; turning it off shortens the image.
  const translationSwitch = dialog.getByRole('switch', { name: '번역 포함' });
  await expect(translationSwitch).toBeChecked();
  await dialog.getByText('번역 포함', { exact: true }).click();
  await expect(translationSwitch).not.toBeChecked();
  await expect
    .poll(async () => (await readCanvasSnapshot(canvas)).height)
    .toBeLessThan(initial.height);

  // Single-line mode widens the exported image compared to auto-wrap on a long sentence.
  const wrappedSize = await readCanvasSnapshot(canvas);
  await dialog.getByText('한 줄', { exact: true }).click();
  await expect
    .poll(async () => (await readCanvasSnapshot(canvas)).width)
    .toBeGreaterThan(wrappedSize.width);

  // Downloading triggers a real .png download and notifies the user.
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'PNG 저장' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^syntax-analyzer-.*\.png$/);
  await expect(dialog).toBeHidden();
  await expect(page.getByText('이미지를 저장했어요.')).toBeVisible();
});

test('reflects expanded nested tags, masks user previews, and fits alongside AllTagsButton', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 850 });
  const region = await openUserAnalysis(page, createNestedUserAnalysis());
  const expandAll = region.getByRole('button', { name: '전체 태그 펼치기' });
  await expect(expandAll).toBeVisible();
  await expect(region.getByRole('button', { name: '이미지로 저장' })).toBeVisible();

  // Bottom action bar fits cleanly without horizontal overflow even on 320px mobile.
  expect(await region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  const collapsed = await openExportOverlay(page);
  await expect(collapsed.dialog.locator('[data-ph-mask] canvas')).toBeVisible();
  await expect(collapsed.dialog.getByRole('radio', { name: '접힘' })).toBeChecked();
  await expect(collapsed.dialog.getByText('현재', { exact: true })).toHaveCount(0);
  const collapsedHeight = (await readCanvasSnapshot(collapsed.canvas)).height;
  await collapsed.dialog.getByText('펼침', { exact: true }).click();
  await expect
    .poll(async () => (await readCanvasSnapshot(collapsed.canvas)).height)
    .toBeGreaterThan(collapsedHeight);
  const expandedHeight = (await readCanvasSnapshot(collapsed.canvas)).height;
  await collapsed.dialog.getByRole('button', { name: '닫기' }).click();
  await expect(collapsed.dialog).toBeHidden();

  await expandAll.click();
  const expanded = await openExportOverlay(page);
  await expect(expanded.dialog.getByRole('radio', { name: '펼침' })).toBeChecked();
  await expect(expanded.dialog.getByText('현재', { exact: true })).toHaveCount(0);
  expect((await readCanvasSnapshot(expanded.canvas)).height).toBe(expandedHeight);
  await expanded.dialog.getByText('접힘', { exact: true }).click();
  await expect
    .poll(async () => (await readCanvasSnapshot(expanded.canvas)).height)
    .toBe(collapsedHeight);
});

test('restores partially expanded tags and saves the selected preview without editing the sentence', async ({
  page,
}) => {
  const region = await openUserAnalysis(page, createNestedUserAnalysis());
  const subject = region.getByRole('button', { name: '주어 상세 태그 (6~7 단어)' });
  const adverbial = region.getByRole('button', { name: '부사어 상세 태그 (1~4 단어)' });
  await subject.press('Enter');
  await expect(subject).toHaveAttribute('aria-expanded', 'true');

  const { dialog, canvas } = await openExportOverlay(page);
  await expect(dialog.getByRole('radio', { name: '현재' })).toBeChecked();
  // The main subject reveals a determiner. The clause contains a third level of tags.
  const previewHeight = async () => (await readCanvasSnapshot(canvas)).height;
  const currentHeight = await previewHeight();
  await dialog.getByText('접힘', { exact: true }).click();
  await expect.poll(previewHeight).toBeLessThan(currentHeight);
  await dialog.getByText('현재', { exact: true }).click();
  await expect.poll(previewHeight).toBe(currentHeight);
  await dialog.getByText('펼침', { exact: true }).click();
  await expect.poll(previewHeight).toBeGreaterThan(currentHeight);
  const expandedHeight = await previewHeight();

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'PNG 저장' }).click();
  const download = await downloadPromise;
  const png = await readFile(await download.path());
  // The PNG IHDR chunk stores the image height at byte offset 20.
  expect(png.readUInt32BE(20)).toBe(expandedHeight);
  await expect(dialog).toBeHidden();
  await expect(subject).toHaveAttribute('aria-expanded', 'true');
  await expect(adverbial).toHaveAttribute('aria-expanded', 'false');

  await openExportOverlay(page);
  await expect(dialog.getByRole('radio', { name: '현재' })).toBeChecked();
  expect(await previewHeight()).toBe(currentHeight);
});

test('hides the tag options when all tags are already visible in the overview', async ({
  page,
}) => {
  await openUserAnalysis(page, {
    ...createNestedUserAnalysis(),
    sentence: ['I', 'agree', '.'],
    rootSegment: segment(0, 3, [], [segment(0, 1, ['subject']), segment(1, 2, ['verb'])]),
  });
  const { dialog } = await openExportOverlay(page);
  await expect(dialog.getByText('상세 태그', { exact: true })).toHaveCount(0);
});
