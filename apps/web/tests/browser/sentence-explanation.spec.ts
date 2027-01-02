import { expect, type Locator, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

const path = '/editor/sample/1';
const sampleEndpoint = '**/api/editor/sample-explanation?*';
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

async function waitForPanelAnimations(panel: Locator) {
  await panel.evaluate(async (el) => {
    await Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished));
  });
}

async function openMobileSentenceList(page: Page, name: '문장 목록' | 'Sentence list') {
  await page.getByRole('button', { name, exact: true }).tap();
  await expect(page.getByRole('dialog', { name })).toBeVisible();
}

async function openUserSentence(page: Page, sample = samples[1]) {
  await page.addInitScript(
    (record) => {
      localStorage.setItem('userAnalysisList', JSON.stringify([record]));
    },
    { ...sample, source: 'user', isAnalyzedByGPT: true },
  );
  await page.goto(`/editor/user/${sample.id}`);
}

async function saveLegacySample(page: Page) {
  await page.evaluate(async (record) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('syntax-analyzer', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('explanations');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('explanations', 'readwrite');
    tx.objectStore('explanations').put(
      { translation: '기존 번역', words: [], expressions: [], grammar: [] },
      ['sample', record.id, 'ko', JSON.stringify(record.sentence), 'translation'],
    );
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  }, samples[1]);
}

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
  await openUserSentence(page, samples[0]);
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

test('desktop explanation tabs stay in place throughout a switch at the page bottom', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The mobile editor scrolls the sentence independently');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1452, height: 720 });
  const expression = { ...explanation.expressions[0], example: 'She proposed an idea.' };
  const grammar = { ...word, term: '관계절', indices: [2], example: 'The idea that she proposed' };
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        ...explanation,
        expressions: [expression, { ...expression, term: 'an idea', example: null }],
        grammar: [grammar],
      },
    }),
  );
  await openUserSentence(page);
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await region.getByRole('tab', { name: /표현/ }).click();
  const expressions = region.getByRole('tabpanel', { name: /표현/ });
  await expect(expressions.getByText(expression.example)).toBeVisible();
  await waitForPanelAnimations(expressions);
  const positions = await page.evaluateHandle(async () => {
    await document.fonts.ready;
    window.scrollTo(0, document.documentElement.scrollHeight);
    const samples = [window.scrollY];
    window.addEventListener('scroll', () => samples.push(window.scrollY));
    return samples;
  });
  for (const name of [/문법/, /표현/, /문법/]) {
    await region.getByRole('tab', { name }).click();
    await expect(region.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await waitForPanelAnimations(region.getByRole('tabpanel', { name }));
  }
  const samples = await positions.jsonValue();
  expect(samples[0]).toBeGreaterThan(0);
  expect(Math.max(...samples) - Math.min(...samples)).toBeLessThanOrEqual(1);

  const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
  const atBottom = await pageHeight();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(pageHeight).toBeLessThan(atBottom);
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
  await openUserSentence(page);
  const region = page.getByRole('region', { name: '구문 문장' });
  const toolbar = page.getByRole('region', { name: '태깅 도구막대' });
  const remaining = () => region.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  const scrollToBottom = () =>
    region.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).tap();
  await expect(region.getByText(word.detail)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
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
    const panel = region.getByRole('tabpanel', { name: /문법/ });
    await waitForPanelAnimations(panel);
    await expect(panel.getByRole('button', { name: /관계절/ })).toBeInViewport({ ratio: 1 });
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

for (const theme of ['light', 'dark']) {
  test(`translation and notes keep independent toggle colors in ${theme} mode`, async ({
    page,
  }) => {
    await page.addInitScript((mode) => localStorage.setItem('chakra-ui-color-mode', mode), theme);
    await page.goto(path);
    const translation = page.getByRole('button', { name: '문장 번역', exact: true });
    const notes = page.getByRole('button', { name: '해설', exact: true });
    const collapsed = await translation.evaluate((button) => getComputedStyle(button).color);
    await expect(notes).toHaveCSS('color', collapsed);

    await translation.press('Enter');
    await expect(translation).toHaveAttribute('aria-expanded', 'true');
    const expanded = await translation.evaluate(async (button) => {
      await Promise.all(button.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(button).color;
    });
    expect(expanded).not.toBe(collapsed);
    await expect(notes).toHaveCSS('color', collapsed);

    await notes.press('Enter');
    await expect(notes).toHaveCSS('color', expanded);
    await expect(translation).toHaveCSS('color', expanded);

    await translation.press('Enter');
    await expect(translation).toHaveCSS('color', collapsed);
    await expect(notes).toHaveCSS('color', expanded);
  });
}

test('word IPA stays with the headword when collapsed and after reload', async ({ page }) => {
  await page.goto(path);
  const region = page.getByRole('region', { name: '구문 문장' });
  const open = region.getByRole('button', { name: '해설', exact: true });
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
  await openUserSentence(page);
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
});

test('a translation without notes has no empty tabs, highlight or notes toggle', async ({
  page,
  isMobile,
}) => {
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 1 } }));
  await page.route(endpoint, (route) =>
    route.fulfill({ json: { ...explanation, words: [], expressions: [] } }),
  );
  await openUserSentence(page);
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await expect(region.getByText(explanation.translation)).toBeVisible();
  await expect(region.getByRole('tablist')).toHaveCount(0);
  await expect(region.getByRole('button', { name: /해설/ })).toHaveCount(0);
  await expect(region.locator('[data-explained]')).toHaveCount(0);
  if (isMobile) await openMobileSentenceList(page, '문장 목록');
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
  await openUserSentence(page);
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
  await openUserSentence(page);
  const open = page.getByRole('button', { name: 'AI 번역과 해설 보기' });
  await open.click();
  await expect(page.getByRole('alert')).toContainText('오류가 발생');
  expect(calls).toBe(1);
  await page.getByRole('button', { name: '다시 시도하기' }).click();
  await expect(page.getByText(/해설 횟수를 모두 사용/)).toBeVisible();
  await expect(open).toBeDisabled();
  expect(calls).toBe(2);
});

test('samples work without storage or credits and only load the selected language', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.route(counts, (route) => route.fulfill({ json: { explanation: 0 } }));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/editor/sample-explanation') requests.push(url.search);
    if (url.pathname.startsWith('/api/analyzer/')) requests.push(url.pathname);
  });
  await page.goto('/analyzer');
  await page.getByRole('tab', { name: '샘플 문장' }).click();
  await expect(page.getByRole('link', { name: /The idea that she proposed/ })).toBeVisible();
  expect(requests.filter((url) => url.startsWith('?'))).toEqual([]);
  requests.length = 0;
  await page.goto(path);
  const notes = page.getByRole('button', { name: '해설', exact: true });
  await notes.click();
  await expect(page.locator('[data-explained]')).toHaveText(['proposed']);
  await page.getByRole('tab', { name: /문법/ }).click();
  await expect(page.locator('[data-explained]')).toHaveText(['that', 'she', 'proposed']);
  await notes.click();
  await notes.click();
  await page.getByRole('button', { name: '문장 번역', exact: true }).click();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  await expect(page.getByText(/AI 번역과 해설 보기|남은 해설 횟수|사용량을 모두 소진/)).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: /한국어/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Plain English', exact: true }).click();
  await expect(page.getByText('She suggested a new and original idea.')).toBeVisible();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByRole('button', { name: /propose .* verb suggest/ })).toBeVisible();
  await expect(page.getByText(/Explain with AI|Explanations left/)).toHaveCount(0);
  expect(requests).toEqual(
    ['ko', 'en'].map((language) => `?id=${samples[1].id}&language=${language}`),
  );
});

test('missing or failed sample notes retry only the read and leave editing available', async ({
  page,
  isMobile,
}) => {
  let calls = 0;
  let paid = 0;
  await page.route(endpoint, (route) => {
    paid++;
    return route.abort();
  });
  await page.route(sampleEndpoint, (route) => {
    calls++;
    if (calls < 3) return route.fulfill({ status: calls === 1 ? 404 : 503, json: {} });
    return route.continue();
  });
  await page.goto(path);
  const retry = page.getByRole('button', { name: '다시 시도하기' });
  const error = page.getByRole('alert').filter({ hasText: '샘플 문장의 번역과 해설' });
  await expect(error).toBeVisible();
  await expect(
    page.getByRole('region', { name: isMobile ? '태깅 도구막대' : /^일반/ }),
  ).toBeVisible();
  await expect(page.getByText('AI 번역과 해설 보기')).toHaveCount(0);
  await retry.click();
  await expect.poll(() => calls).toBe(2);
  await expect(error).toBeVisible();
  await retry.click();
  await page.getByRole('button', { name: '문장 번역', exact: true }).click();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  expect(calls).toBe(3);
  expect(paid).toBe(0);
});

test('reviewed notes take priority over saved samples and both follow exact tokens', async ({
  page,
  isMobile,
}) => {
  let sample = samples[1];
  await page.route('**/api/editor/samples', (route) => route.fulfill({ json: [sample] }));
  await page.goto(path);
  const translation = page.getByRole('button', { name: '문장 번역', exact: true });
  await expect(translation).toBeVisible();
  await saveLegacySample(page);
  await page.reload();
  await translation.click();
  await expect(page.getByText(explanation.translation)).toBeVisible();
  const current = page.getByRole('tabpanel').locator('a[aria-current="page"]');
  if (isMobile) await openMobileSentenceList(page, '문장 목록');
  await expect(current).toContainText('Explained');
  await page.route(sampleEndpoint, (route) => route.fulfill({ status: 404, json: {} }));
  await page.reload();
  await translation.click();
  await expect(page.getByText('기존 번역')).toBeVisible();
  await page.unroute(sampleEndpoint);
  sample = { ...samples[0], id: sample.id };
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('샘플 문장의 번역과 해설');
  await expect(translation).toHaveCount(0);
  if (isMobile) await openMobileSentenceList(page, '문장 목록');
  await expect(current).toContainText('Global warming');
  await expect(current).not.toContainText(/Explained|Translated/);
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
  await openUserSentence(page);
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
  await openUserSentence(page);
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
  if (isMobile) await openMobileSentenceList(page, '문장 목록');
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
      route.fulfill({ json: { analysis: 1, random_sentence: 1, explanation: 2 - calls } }),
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
      await expect(page).toHaveURL(`/en${userPath}`);
    };
    await page.goto(path);
    await page.getByRole('button', { name: '문장 번역', exact: true }).click();
    await expect(page.getByText(explanation.translation)).toBeVisible();
    await saveLegacySample(page);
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
    if (isMobile) await openMobileSentenceList(page, 'Sentence list');
    const current = page.getByRole('tabpanel').locator('a[aria-current="page"]');
    await expect(current.getByText('AI', { exact: true })).toBeVisible();
    await expect(current.getByText('Plain English', { exact: true })).toBeVisible();

    // Simulate saving a manual edit that removed the last tag.
    await page.evaluate(
      (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
      { ...user, rootSegment: { ...user.rootSegment, children: [], constituents: [] } },
    );
    const translationButton = page.getByRole('button', { name: '문장 번역', exact: true });
    await page.goto(userPath);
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
    // The list updates synchronously. A full navigation can abort the pending IndexedDB deletion.
    await page.waitForFunction(
      () =>
        new Promise<boolean>((resolve, reject) => {
          const open = indexedDB.open('syntax-analyzer');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const keys = db.transaction('explanations').objectStore('explanations').getAllKeys();
            keys.onerror = () => reject(keys.error);
            keys.onsuccess = () =>
              resolve(!keys.result.some((key) => Array.isArray(key) && key[0] === 'user'));
            db.close();
          };
        }),
    );
    await page.route(sampleEndpoint, (route) => route.fulfill({ status: 404, json: {} }));
    await page.goto(path);
    await translationButton.click();
    await expect(page.getByText('기존 번역')).toBeVisible();
    // Restoring the original list must not resurrect any deleted results.
    await page.evaluate(
      (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
      user,
    );
    await page.goto(userPath);
    await expect(page.getByText(/해설 횟수를 모두 사용/)).toBeVisible();
    await expect(open).toBeDisabled();
    await switchLanguage();
    await expect(englishOpen).toBeDisabled();
    expect(calls).toBe(2);
  });
}
