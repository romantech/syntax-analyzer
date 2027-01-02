import { expect, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

const counts = '**/api/analyzer/remaining-counts';
const dialog = (page: Page) => page.getByRole('dialog');
const confirmDialog = (page: Page) => page.getByRole('alertdialog');
const more = (page: Page) => page.getByRole('button', { name: '추가 이용 안내' });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('syntax-analyzer-language', 'ko');
  });
});

test('the last generation shows results before the offer and sharing only refreshes counts', async ({
  page,
}) => {
  let calls = 0;
  const draft = 'Keep this sentence.';
  await page.route(counts, (route) =>
    route.fulfill({
      json: route.request().headers()['x-analyzer-statistics']
        ? {
            analysis: 13,
            random_sentence: 6,
            explanation: 19,
            limits: { analysis: 20, random_sentence: 30, explanation: 20 },
          }
        : {
            analysis: 3,
            random_sentence: 1 - calls,
            explanation: 9,
            sharingAvailable: calls ? ['random_sentence'] : [],
          },
    }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    calls++;
    return route.fulfill({ json: ['We left early.'] });
  });
  await page.addInitScript(() => localStorage.setItem('mock-analytics-consent', 'off'));
  await page.goto('/analyzer?generate=1');
  const input = page.getByRole('textbox', { name: '영어 문장', exact: true });
  await input.fill(draft);
  await page.getByRole('button', { name: '문장 3개 생성' }).click();
  await expect(page.getByText('We left early.', { exact: true })).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  await expect(dialog(page)).toContainText('문장 생성 횟수를 모두 사용했어요');
  await dialog(page).getByRole('button', { name: '다음에 할게요' }).click();
  await expect(input).toHaveValue(draft);
  expect(await page.evaluate(() => localStorage.getItem('mock-analytics-consent'))).toBe('off');
  await more(page).click();
  await expect(dialog(page)).toContainText('통계는 1년간');
  const transfer = dialog(page).getByRole('checkbox', { name: /국외 이전/ });
  const contact = dialog(page).getByRole('link', { name: 'privacy@posthog.com', exact: true });
  await expect(contact).toBeVisible();
  await expect(contact).toHaveAttribute('href', 'mailto:privacy@posthog.com');
  await expect(dialog(page)).not.toContainText('Privacy Concern');
  await expect(transfer).not.toBeChecked();
  await expect(transfer).toHaveAccessibleDescription(/PostHog Inc\./);
  await expect(transfer).toHaveAccessibleDescription(/독일/);
  await expect(transfer).toHaveAccessibleDescription(/privacy@posthog\.com/);
  await expect(dialog(page).getByRole('button', { name: '이용 통계 공유하기' })).toBeDisabled();
  await transfer.press('Space');
  await dialog(page).getByRole('button', { name: '이용 통계 공유하기' }).click();
  await expect(page.getByRole('definition')).toHaveText(['13 / 20회', '6 / 30회']);
  await expect(more(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('mock-analytics-consent'))).toMatch(
    /^stats:/,
  );
  await expect(input).toHaveValue(draft);
  expect(calls).toBe(1);
});

test('analysis reaches the editor first and the 24-hour limit covers explanations in other tabs', async ({
  page,
  context,
}) => {
  let analysis = 1;
  let explanation = 1;
  await page.clock.install();
  await context.route(counts, (route) =>
    route.fulfill({
      json: {
        analysis,
        random_sentence: 8,
        explanation,
        sharingAvailable: ['analysis', 'explanation'],
      },
    }),
  );
  await page.route('**/api/analyzer', (route) => {
    analysis--;
    return route.fulfill({ json: { ...samples[0], source: 'user', isAnalyzedByGPT: true } });
  });
  await context.route('**/api/analyzer/explanation', (route) => {
    explanation--;
    return route.fulfill({
      json: { translation: '해설 결과', words: [], expressions: [], grammar: [] },
    });
  });
  await page.addInitScript(() => localStorage.setItem('mock-analytics-consent', 'off'));
  await page.goto('/analyzer');
  await page
    .getByRole('textbox', { name: '영어 문장', exact: true })
    .fill(samples[0].sentence.join(' '));
  await page.getByRole('button', { name: '분석', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: '분석', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: '구문 문장' })).toBeVisible();
  await expect(dialog(page)).toContainText('분석 횟수를 모두 사용했어요');
  await page.keyboard.press('Escape');
  await expect(more(page)).toBeVisible();
  await page.clock.fastForward(23 * 3600000);
  const other = await context.newPage();
  await other.goto(page.url());
  const explain = other.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await explain.click();
  await expect(other.getByText('해설 결과')).toBeVisible();
  const explanationOffer = other
    .locator('[data-sentence-explanation]')
    .getByRole('button', { name: '추가 이용 안내' });
  await expect(explanationOffer).toBeVisible();
  await other.clock.fastForward(3000);
  await expect(dialog(other)).toBeHidden();
  await explanationOffer.click();
  await expect(dialog(other)).toContainText('해설 횟수를 모두 사용했어요');
  await dialog(other).getByRole('button', { name: '닫기' }).click();
  await expect(other.getByText('해설 결과')).toBeVisible();
  expect(explanation).toBe(0);
  explanation = 1;
  await other.clock.fastForward(3600000);
  await other.evaluate(
    (record) => {
      const list = JSON.parse(localStorage.getItem('userAnalysisList') ?? '[]');
      localStorage.setItem('userAnalysisList', JSON.stringify([...list, record]));
    },
    { ...samples[1], source: 'user', isAnalyzedByGPT: true },
  );
  await other.goto(`/editor/user/${samples[1].id}`);
  await explain.click();
  await expect(other.getByText('해설 결과')).toBeVisible();
  await expect(dialog(other)).toContainText('해설 횟수를 모두 사용했어요');
});

test('opening or reloading an exhausted editor only offers manual access for eligible features', async ({
  page,
}) => {
  await page.clock.install();
  await page.route(counts, (route) =>
    route.fulfill({
      json: { analysis: 0, random_sentence: 2, explanation: 0, sharingAvailable: ['explanation'] },
    }),
  );
  await page.addInitScript(() => localStorage.setItem('mock-analytics-consent', 'off'));
  await page.addInitScript(
    (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
    { ...samples[1], source: 'user', isAnalyzedByGPT: true },
  );
  await page.goto(`/editor/user/${samples[1].id}`);
  await expect(more(page)).toBeVisible();
  await page.reload();
  await expect(more(page)).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(dialog(page)).toBeHidden();
  await page.goto('/analyzer');
  await expect(page.getByText('오늘 소진')).toBeVisible();
  await expect(more(page)).toHaveCount(0);
});

test('a failed refresh removes a stale offer without hiding the generated sentence', async ({
  page,
}) => {
  let failed = false;
  await page.route(counts, (route) =>
    failed
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({
          json: { analysis: 0, random_sentence: 1, sharingAvailable: ['analysis'] },
        }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    failed = true;
    return route.fulfill({ json: ['The sun rose.'] });
  });
  await page.addInitScript(() => localStorage.setItem('mock-analytics-consent', 'off'));
  await page.goto('/analyzer?generate=1');
  await expect(more(page)).toBeVisible();
  await page.getByRole('button', { name: '문장 3개 생성' }).click();
  await expect(page.getByText('The sun rose.', { exact: true })).toBeVisible();
  await expect(page.getByText('오류가 발생했어요. 잠시 후 다시 시도해 주세요.')).toBeVisible();
  await expect(more(page)).toHaveCount(0);
  await expect(dialog(page)).toBeHidden();
});

test('undecided consent receives quota offers without AI analysis until sharing is enabled', async ({
  page,
}) => {
  await page.clock.install();

  let remaining = 1;
  await page.route(counts, (route) =>
    route.fulfill({
      json: {
        analysis: 4,
        random_sentence: remaining,
        sharingAvailable: remaining ? [] : ['random_sentence'],
      },
    }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    remaining--;
    return route.fulfill({ json: ['The sun rose.'] });
  });
  await page.goto('/analyzer?generate=1');
  await expect(page.getByRole('region', { name: '서비스 개선 참여' })).toBeHidden();
  await page.getByRole('button', { name: '문장 3개 생성' }).click();
  await expect(page.getByText('The sun rose.', { exact: true })).toBeVisible();
  await page.clock.fastForward(1500);
  await expect(dialog(page)).toContainText('문장 생성 횟수를 모두 사용했어요');
  await dialog(page).getByRole('button', { name: '다음에 할게요' }).click();
  await expect(dialog(page)).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('mock-analytics-consent'))).toBeNull();
  await expect(more(page)).toBeVisible();

  const menuButton = page.getByRole('button', { name: '더 보기' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await page.getByRole('menuitem', { name: '서비스 개선 설정' }).click();
  } else {
    await page.getByRole('button', { name: '서비스 개선 설정' }).click();
  }
  const settings = page.getByRole('dialog', { name: '서비스 개선 설정' });
  await expect(
    settings.getByRole('button', { name: '공유하지 않고 저장', exact: true }),
  ).toBeEnabled();
  await settings.getByText('이용 통계', { exact: true }).click();
  await settings.getByRole('checkbox', { name: /국외 이전/ }).press('Space');
  await settings.getByRole('button', { name: '저장', exact: true }).click();
  await expect(settings).toBeHidden();
  await expect(page.getByText('오늘 소진')).toBeVisible();
  await expect(more(page)).toHaveCount(0);
});

test('quota offer on the last AI analysis cancels the scheduled sharing banner', async ({
  page,
}) => {
  await page.clock.install();

  let analysis = 1;
  await page.route(counts, (route) =>
    route.fulfill({
      json: {
        analysis,
        random_sentence: 8,
        explanation: 5,
        sharingAvailable: analysis ? [] : ['analysis'],
      },
    }),
  );
  await page.route('**/api/analyzer', (route) => {
    analysis--;
    return route.fulfill({ json: { ...samples[0], source: 'user', isAnalyzedByGPT: true } });
  });
  await page.goto('/analyzer');
  await page
    .getByRole('textbox', { name: '영어 문장', exact: true })
    .fill(samples[0].sentence.join(' '));
  await page.getByRole('button', { name: '분석', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: '분석', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: '구문 문장' })).toBeVisible();
  await page.clock.fastForward(1500);
  await expect(dialog(page)).toContainText('분석 횟수를 모두 사용했어요');
  await dialog(page).getByRole('button', { name: '다음에 할게요' }).click();
  await expect(dialog(page)).toBeHidden();
  await page.clock.fastForward(6000);
  await expect(page.getByRole('region', { name: '서비스 개선 참여' })).toBeHidden();
  await expect(more(page)).toBeVisible();
});

test('a visible sharing banner suppresses automatic quota offers while keeping manual access', async ({
  page,
}) => {
  await page.clock.install();

  let generation = 1;
  await page.route(counts, (route) =>
    route.fulfill({
      json: route.request().headers()['x-analyzer-statistics']
        ? {
            analysis: 19,
            random_sentence: 10,
            explanation: 20,
            limits: { analysis: 20, random_sentence: 30, explanation: 20 },
          }
        : {
            analysis: 9,
            random_sentence: generation,
            explanation: 10,
            sharingAvailable: generation ? [] : ['random_sentence'],
          },
    }),
  );
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...samples[0], source: 'user', isAnalyzedByGPT: true } }),
  );
  await page.route('**/api/analyzer/random-sentences?*', (route) => {
    generation--;
    return route.fulfill({ json: ['The sun rose.'] });
  });

  await page.goto('/analyzer');
  await page
    .getByRole('textbox', { name: '영어 문장', exact: true })
    .fill(samples[0].sentence.join(' '));
  await page.getByRole('button', { name: '분석', exact: true }).click();
  await confirmDialog(page).getByRole('button', { name: '분석', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/user\//);
  // The editor schedules the banner after loading the analysis.
  await expect(page.getByRole('region', { name: '구문 문장' })).toContainText(
    samples[0].sentence[0],
  );
  const banner = page.getByRole('region', { name: '서비스 개선 참여' });
  await page.clock.fastForward(5500);
  await expect(banner).toBeVisible();

  await page
    .getByRole('navigation', { name: '주 메뉴' })
    .getByRole('link', { name: '분석', exact: true })
    .click();
  await page.getByRole('button', { name: '랜덤 문장 생성' }).click();
  await page.getByRole('button', { name: '문장 3개 생성' }).click();
  await expect(page.getByText('The sun rose.', { exact: true })).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(dialog(page)).toBeHidden();
  await expect(banner).toBeVisible();
  await expect(more(page)).toBeVisible();

  await more(page).click();
  await expect(dialog(page)).toContainText('문장 생성 횟수를 모두 사용했어요');
  await dialog(page)
    .getByRole('checkbox', { name: /국외 이전/ })
    .press('Space');
  await dialog(page).getByRole('button', { name: '이용 통계 공유하기' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(banner).toBeHidden();
  await expect(page.getByRole('definition')).toHaveText(['19 / 20회', '10 / 30회']);
});
