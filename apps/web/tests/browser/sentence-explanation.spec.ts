import { expect, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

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

test('only the sentence scrolls horizontally above the translation', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 1100, height: 800 });
  const translation = '지구 온난화는 당장 관심을 기울여야 할 중요한 문제다.';
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        translation,
        words: [
          { ...word, term: 'attention', indices: [10], meaning: '관심', partOfSpeech: '명사' },
        ],
        expressions: [],
        grammar: [],
      },
    }),
  );
  await page.goto('/editor/sample/0');
  const region = page.getByRole('region', { name: '구문 문장' });
  const viewport = region.locator('[data-sentence-viewport]');
  const bar = region.locator('[data-part="scrollbar"][data-orientation="horizontal"]');
  const open = region.getByRole('button', { name: 'AI 번역과 해설 보기' });
  const thumb = bar.locator('[data-part="thumb"]');
  await expect(open).toBeVisible();
  await expect(thumb).toBeVisible();
  const start = await thumb.evaluate((element) => {
    const { left, top, bottom } = element.getBoundingClientRect();
    return { left, center: (top + bottom) / 2, bottom };
  });
  const divider = region.locator('[data-sentence-explanation]');
  const center = await divider.evaluate(
    (element) =>
      element.getBoundingClientRect().top +
      parseFloat(getComputedStyle(element).borderTopWidth) / 2,
  );
  expect(Math.abs(start.center - center)).toBeLessThan(1);
  expect(start.bottom).toBeLessThan(
    await open.evaluate((element) => element.getBoundingClientRect().top),
  );
  await open.click();
  await expect(region.locator('[data-explained]')).toBeInViewport();
  const text = region.getByText(translation);
  await expect(text).toBeVisible();
  const translationLeft = () => text.evaluate((element) => element.getBoundingClientRect().left);
  const before = await translationLeft();
  expect(await viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await expect
    .poll(() => thumb.evaluate((element) => element.getBoundingClientRect().left))
    .toBeGreaterThan(start.left);
  await viewport.evaluate((element) => {
    element.scrollLeft = 0;
  });
  expect(await translationLeft()).toBe(before);
  expect(await region.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  if (isMobile) {
    await region.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    expect(await region.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(page.getByRole('region', { name: '태깅 도구막대' })).toBeInViewport();
  }
  const notes = region.getByRole('button', { name: '해설', exact: true });
  await notes.click();
  await expect(notes).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeVisible();
  await expect(region.getByRole('tablist')).toHaveCount(0);
  await notes.click();
  await expect(notes).toHaveAttribute('aria-expanded', 'true');
  await expect(region.getByRole('tablist')).toBeVisible();
});

test('mobile explanation tabs keep the bottom visible without skipping a long first note', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Only the mobile editor scrolls the sentence independently');
  const expression = {
    ...explanation.expressions[0],
    detail: '두 단어가 떨어져 있어요. '.repeat(6),
  };
  const grammar = {
    ...word,
    term: '관계절',
    partOfSpeech: null,
    meaning: '앞의 명사를 수식하는 절',
    indices: [2],
    detail: '앞의 명사를 수식하는 절입니다. '.repeat(45),
    example: 'The idea that she proposed was innovative.',
  };
  await page.route(endpoint, (route) =>
    route.fulfill({ json: { ...explanation, expressions: [expression], grammar: [grammar] } }),
  );
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const remaining = () => region.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  const scrollToBottom = () =>
    region.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).tap();
  await expect(region.getByText(word.detail)).toBeVisible();
  await scrollToBottom();
  const toolbarBox = await toolbar.boundingBox();
  const pageY = await page.evaluate(() => window.scrollY);

  await region.getByRole('tab', { name: /표현/ }).tap();
  await expect(region.locator('[data-explained]')).toHaveText(['idea', 'proposed']);
  await expect(region.getByText(expression.detail)).toBeInViewport({ ratio: 1 });
  await expect.poll(remaining).toBeLessThanOrEqual(1);

  const openGrammar = async () => {
    await region.getByRole('tab', { name: /문법/ }).tap();
    await expect(region.getByText(grammar.example)).toBeVisible();
    await region.getByRole('tabpanel').evaluate(async (panel) => {
      await Promise.all(
        panel.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
    });
    await expect(
      region.getByRole('tabpanel').getByRole('button', { name: /관계절/ }),
    ).toBeInViewport({ ratio: 1 });
    expect(await remaining()).toBeGreaterThan(0);
  };
  await openGrammar();
  await region.getByRole('tab', { name: /단어/ }).tap();
  await expect(region.getByText(word.detail)).toBeInViewport({ ratio: 1 });
  await expect.poll(remaining).toBeLessThanOrEqual(1);

  await openGrammar();
  await scrollToBottom();
  await expect(region.getByText(grammar.example)).toBeInViewport({ ratio: 1 });
  expect(await toolbar.boundingBox()).toEqual(toolbarBox);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageY);
});

test('the divider remains without a thumb when the sentence fits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  await expect(region.locator('[data-sentence-explanation]')).toHaveCSS('border-top-width', '1px');
  await expect(
    region.locator('[data-part="scrollbar"][data-orientation="horizontal"]'),
  ).toBeHidden();
});

test('word IPA stays with the headword when collapsed and after reload', async ({ page }) => {
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  const open = region.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await open.click();
  const header = region.getByRole('button', { name: 'propose /prəˈpoʊz/ 동사 제안하다' });
  await expect(region.locator('[data-explained]')).toHaveText(['proposed']);
  await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'false');
  await expect(header.getByText('/prəˈpoʊz/')).toBeVisible();
  await page.reload();
  await region.getByRole('button', { name: '해설', exact: true }).click();
  await expect(header).toBeVisible();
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
  const translationButton = region.getByRole('button', { name: '문장 번역', exact: true });
  const notesButton = region.getByRole('button', { name: '해설', exact: true });
  await translationButton.click();
  await expect(translated).toBeHidden();
  await expect(region.getByRole('tab', { name: /표현/ })).toHaveAttribute('aria-selected', 'true');
  await expect(highlighted).toHaveText(['idea', 'proposed']);
  await notesButton.click();
  await expect(highlighted).toHaveCount(0);
  await expect(region.getByRole('tablist')).toHaveCount(0);
  await expect(translationButton).toHaveAttribute('aria-expanded', 'false');
  await expect(notesButton).toHaveAttribute('aria-expanded', 'false');
  await translationButton.click();
  await expect(translated).toBeVisible();
  await expect(highlighted).toHaveCount(0);
  expect(calls).toBe(1);
  await page.getByRole('button', { name: /한국어/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Explain with AI' })).toBeDisabled();
  await expect(highlighted).toHaveCount(0);
  await expect(translated).toBeHidden();
  await page.getByRole('button', { name: /English/ }).click();
  await page.getByRole('menuitemradio', { name: '한국어' }).click();
  await expect(translationButton).toHaveAttribute('aria-expanded', 'false');
  await expect(notesButton).toHaveAttribute('aria-expanded', 'false');
  await translationButton.click();
  await expect(translated).toBeVisible();
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/analyzer/')) requests.push(request.url());
  });
  await page.reload();
  await expect(open).toHaveCount(0);
  await translationButton.click();
  await expect(translated).toBeVisible();
  await notesButton.click();
  expect(calls).toBe(1);
  await expect(region.getByRole('button', { name: 'innovative 형용사 참신한' })).toBeVisible();
  await expect(highlighted).toHaveText(['innovative']);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('userAnalysisList'))).toBeNull();
});

test('a translation without notes has no empty tabs, highlight or notes toggle', async ({
  page,
  isMobile,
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
  if (isMobile) await page.getByRole('button', { name: '문장 목록' }).click();
  await expect(
    page
      .getByRole('tabpanel')
      .locator('a[aria-current="page"]')
      .getByText('Translated', { exact: true }),
  ).toBeVisible();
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

test('a changed sample with the same ID does not show the old explanation or badge', async ({
  page,
  isMobile,
}) => {
  let sample = samples[1];
  let calls = 0;
  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: [sample] }));
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 - calls } }));
  await page.route(endpoint, (route) => {
    calls++;
    return route.fulfill({ json: explanation });
  });
  await page.goto(path);
  const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await open.click();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  sample = { ...samples[0], id: sample.id };
  await page.reload();
  await expect(open).toBeDisabled();
  await expect(page.getByText(/사용량을 모두 소진/)).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: '문장 목록' }).click();
  const current = page.getByRole('tabpanel').locator('a[aria-current="page"]');
  await expect(current).toContainText('Global warming');
  await expect(current).not.toContainText(/Explained|Translated/);
  expect(calls).toBe(1);
});

test('failed storage reads retry locally without spending a credit', async ({ page }) => {
  let calls = 0;
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 } }));
  await page.route(endpoint, (route) => {
    calls++;
    return route.fulfill({ json: explanation });
  });
  await page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === 'explanations') {
        IDBObjectStore.prototype.get = get;
        throw new DOMException('Read failed', 'UnknownError');
      }
      return get.call(this, key);
    };
  });
  await page.goto(path);
  await expect(page.getByRole('alert')).toContainText('저장된 번역과 해설을 불러오지 못했어요');
  const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await expect(open).toBeDisabled();
  await page.getByRole('button', { name: '다시 시도하기' }).click();
  await expect(open).toBeEnabled();
  expect(calls).toBe(0);
  await open.click();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  expect(calls).toBe(1);
});

test('aborted storage writes keep the result visible without adding a badge', async ({
  page,
  isMobile,
}) => {
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 } }));
  await page.route(endpoint, (route) => route.fulfill({ json: explanation }));
  await page.goto(path);
  const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await expect(open).toBeEnabled();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      const result = put.call(this, value, key);
      if (this.name === 'explanations') this.transaction.abort();
      return result;
    };
  });
  await open.click();
  await expect(page.getByText('이 브라우저에 번역과 해설을 저장하지 못했어요.')).toBeVisible();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: '문장 목록' }).click();
  await expect(page.getByRole('tabpanel').locator('a[aria-current="page"]')).not.toContainText(
    /Explained|Translated/,
  );
});

for (const bulk of [false, true]) {
  test(`${bulk ? 'bulk' : 'individual'} deletion clears all languages and preserves sample explanations`, async ({
    page,
    isMobile,
  }) => {
    const user = { ...samples[1], source: 'user', isAnalyzedByGPT: true };
    const userPath = `/editor/user/${user.id}`;
    let calls = 0;
    await page.route(counts, (route) =>
      route.fulfill({ json: { analysis: 1, random_sentence: 1, explanation: 3 - calls } }),
    );
    await page.route(endpoint, (route) => {
      calls++;
      const english = route.request().postDataJSON().language === 'en';
      return route.fulfill({
        json: english
          ? { ...explanation, words: [], expressions: [], translation: 'A fresh idea.' }
          : explanation,
      });
    });
    const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
    const englishOpen = page.getByRole('button', { name: 'Explain with AI' });
    const switchLanguage = async () => {
      await page.getByRole('button', { name: /한국어/ }).click();
      await page.getByRole('menuitemradio', { name: 'English' }).click();
    };
    await page.goto(path);
    await open.click();
    await expect(page.getByText(explanation.translation)).toBeVisible();
    await page.evaluate(
      (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
      user,
    );
    await page.goto(userPath);
    await open.click();
    await expect(page.getByText(explanation.translation)).toBeVisible();
    await switchLanguage();
    await englishOpen.click();
    await expect(page.getByText('A fresh idea.')).toBeVisible();
    if (isMobile) await page.getByRole('button', { name: 'Sentence list' }).click();
    const current = page.getByRole('tabpanel').locator('a[aria-current="page"]');
    await expect(current.getByText('AI', { exact: true })).toBeVisible();
    await expect(current.getByText('Plain English', { exact: true })).toBeVisible();

    // Simulate saving a manual edit that removed the last tag.
    await page.evaluate(
      (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
      { ...user, rootSegment: { ...user.rootSegment, children: [], constituents: [] } },
    );
    const translationButton = page.getByRole('button', { name: '문장 번역', exact: true });
    await page.reload();
    await translationButton.click();
    await expect(page.getByText(explanation.translation)).toBeVisible();
    await page.goto('/analyzer');
    const list = page.getByRole('tabpanel', { name: '추가한 문장' });
    await expect(list.getByText('AI', { exact: true })).toBeVisible();
    await expect(list.getByText('Explained', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: bulk ? '전체 삭제' : /^문장 삭제:/ }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: bulk ? '전체 삭제' : '삭제', exact: true })
      .click();
    await expect(list.getByRole('link')).toHaveCount(0);
    await page.goto(path);
    await translationButton.click();
    await expect(page.getByText(explanation.translation)).toBeVisible();
    // Restoring the original list must not resurrect any deleted results.
    await page.evaluate(
      (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
      user,
    );
    await page.goto(userPath);
    await expect(page.getByText(/사용량을 모두 소진/)).toBeVisible();
    await expect(open).toBeDisabled();
    await switchLanguage();
    await expect(englishOpen).toBeDisabled();
    expect(calls).toBe(3);
  });
}
