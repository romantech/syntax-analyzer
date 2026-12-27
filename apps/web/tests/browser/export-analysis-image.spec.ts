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
    'I',
    'am',
    'late',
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
            segment(1, 2, ['subject']),
            segment(2, 3, ['verb']),
            segment(3, 4, ['subject complement']),
          ],
        ),
        segment(5, 7, ['subject', 'noun phrase']),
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
  const analysis = createNestedUserAnalysis();
  await page.addInitScript((stored) => {
    localStorage.setItem('userAnalysisList', JSON.stringify([stored]));
  }, analysis);

  await page.goto(`/editor/user/${analysis.id}`);
  const region = page.getByRole('region', { name: '구문 문장' });
  const expandAll = region.getByRole('button', { name: '전체 태그 펼치기' });
  await expect(expandAll).toBeVisible();
  await expect(region.getByRole('button', { name: '이미지로 저장' })).toBeVisible();

  // Bottom action bar fits cleanly without horizontal overflow even on 320px mobile.
  expect(await region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  const collapsed = await openExportOverlay(page);
  await expect(collapsed.dialog.locator('[data-ph-mask] canvas')).toBeVisible();
  const collapsedHeight = (await readCanvasSnapshot(collapsed.canvas)).height;
  await collapsed.dialog.getByRole('button', { name: '닫기' }).click();
  await expect(collapsed.dialog).toBeHidden();

  await expandAll.click();
  const expanded = await openExportOverlay(page);
  const expandedHeight = (await readCanvasSnapshot(expanded.canvas)).height;
  expect(expandedHeight).toBeGreaterThan(collapsedHeight);
});
