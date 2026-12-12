import { expect, test } from '@playwright/test';

const path = '/editor/sample/1';
const endpoint = '**/api/analyzer/explanation';
const counts = '**/api/analyzer/remaining-counts';
const word = {
  term: 'innovative',
  partOfSpeech: '형용사',
  meaning: '참신한',
  detail: '아이디어의 성격을 설명해요.',
  indices: [6],
  example: null,
};
const explanation = {
  translation: '그녀가 제안한 아이디어는 참신했다.',
  words: [word],
  expressions: [
    {
      ...word,
      term: 'propose an idea',
      indices: [1, 4],
      partOfSpeech: null,
      meaning: '아이디어를 제시하다',
      detail: '두 단어가 떨어져 있어요.',
    },
  ],
  grammar: [],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
});

test('explanations highlight the relevant tokens, collapse and reopen without another credit', async ({
  page,
}) => {
  let calls = 0;
  await page.route(counts, (route) =>
    route.fulfill({ json: { analysis: 0, random_sentence: 0, explanation: 1 - calls } }),
  );
  await page.route(endpoint, (route) => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({
      sentence: 'The idea that she proposed was innovative .'.split(' '),
      language: 'ko',
    });
    return route.fulfill({ json: explanation });
  });
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  const open = region.getByRole('button', { name: 'AI 번역과 해설 보기' });
  const translated = region.getByText(explanation.translation);
  const highlighted = region.locator('[data-explained]');
  await expect(open).toBeEnabled();
  expect(calls).toBe(0);
  await open.click();
  await expect(translated).toBeVisible();
  await expect(highlighted).toHaveText(['innovative']);
  await expect(highlighted).toBeInViewport();
  await expect(region.getByRole('tab', { name: /문법/ })).toHaveCount(0);
  await region.getByRole('tab', { name: /표현/ }).click();
  await expect(highlighted).toHaveText(['idea', 'proposed']);
  await region.getByRole('button', { name: '해설 접기' }).click();
  await expect(highlighted).toHaveCount(0);
  await expect(translated).toBeVisible();
  await region.getByRole('button', { name: '문장 번역' }).click();
  await expect(translated).toBeHidden();
  await open.click();
  await expect(translated).toBeVisible();
  expect(calls).toBe(1);
  await page.getByRole('button', { name: /한국어/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Explain with AI' })).toBeDisabled();
  await expect(highlighted).toHaveCount(0);
  await expect(translated).toBeHidden();
  await page.getByRole('button', { name: /English/ }).click();
  await page.getByRole('menuitemradio', { name: '한국어' }).click();
  await open.click();
  await expect(translated).toBeVisible();
  expect(calls).toBe(1);
});

test('a translation without notes has no empty tabs, highlight or notes toggle', async ({
  page,
}) => {
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 } }));
  await page.route(endpoint, (route) =>
    route.fulfill({ json: { ...explanation, words: [], expressions: [] } }),
  );
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await expect(region.getByText(explanation.translation)).toBeVisible();
  await expect(region.getByRole('tablist')).toHaveCount(0);
  await expect(region.getByRole('button', { name: /해설/ })).toHaveCount(0);
  await expect(region.locator('[data-explained]')).toHaveCount(0);
});

test('a sentence with no vocabulary opens the first available notes', async ({ page }) => {
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 } }));
  await page.route(endpoint, (route) => route.fulfill({ json: { ...explanation, words: [] } }));
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await expect(region.getByRole('tab', { name: /표현/ })).toHaveAttribute('aria-selected', 'true');
  await expect(region.getByRole('tab', { name: /단어/ })).toHaveCount(0);
  await expect(region.locator('[data-explained]')).toHaveText(['idea', 'proposed']);
});

test('a failed explanation waits for an explicit retry and respects exhaustion', async ({
  page,
}) => {
  let calls = 0;
  await page.route(counts, (route) =>
    route.fulfill({
      json: { analysis: 10, random_sentence: 20, explanation: calls === 2 ? 0 : 1 },
    }),
  );
  await page.route(endpoint, (route) =>
    route.fulfill({ status: ++calls === 1 ? 502 : 400, json: { status: 'error' } }),
  );
  await page.goto(path);
  const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await open.click();
  await expect(page.getByRole('alert')).toContainText('오류가 발생');
  expect(calls).toBe(1);
  await page.getByRole('button', { name: '다시 시도하기' }).click();
  await expect(page.getByText(/사용량을 모두 소진/)).toBeVisible();
  await expect(open).toBeDisabled();
  expect(calls).toBe(2);
});
