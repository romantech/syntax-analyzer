import { expect, type Page, test } from '@playwright/test';
import samples from '../../../api/data/editor-samples.json' with { type: 'json' };

const voices = [
  { lang: 'en-US', localService: false, name: 'Remote' },
  { lang: 'ko-KR', localService: true, name: 'Korean' },
  { lang: 'en-GB', localService: true, name: 'British' },
  { lang: 'en-US', localService: true, name: 'American' },
];

async function mockSpeech(page: Page, initial = voices) {
  return page.evaluateHandle((initial) => {
    const events: string[] = [];
    const utterances: SpeechSynthesisUtterance[] = [];
    let available = initial;
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => available,
      speak(utterance: SpeechSynthesisUtterance) {
        events.push(`${utterance.voice?.name} ${utterance.lang} ${utterance.text}`);
        utterances.push(utterance);
        utterance.onstart?.({} as SpeechSynthesisEvent);
      },
      cancel: () => events.push('cancel'),
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        text: string;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
    return {
      events,
      utterances,
      load(next: typeof available) {
        available = next;
        synth.dispatchEvent(new Event('voiceschanged'));
      },
    };
  }, initial);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
});

test('switching and stopping playback leaves the expanded word and highlight alone', async ({
  page,
}) => {
  await page.goto('/editor/sample/1');
  const speech = await mockSpeech(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('문장 듣기').press('Enter');
  await expect(button('문장 정지')).toBeVisible();
  await button('해설').click();
  await page.getByRole('button', { name: /innovative .*형용사/ }).click();
  const propose = page.getByRole('button', { name: /propose .*동사/ });
  await expect(propose).toHaveAttribute('aria-expanded', 'false');
  await button('propose 발음 듣기').press('Space');
  const count = () => speech.evaluate(({ utterances }) => utterances.length);
  await expect.poll(count).toBe(2);
  await speech.evaluate(({ utterances }) => utterances[0].onend?.({} as SpeechSynthesisEvent));
  await expect(button('propose 발음 정지')).toBeVisible();
  await expect(propose).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-explained]')).toHaveText(['innovative']);
  await button('propose 발음 정지').click();
  await button('propose 발음 듣기').click();
  await expect.poll(count).toBe(3);
  await button('문장 듣기').click();
  await expect.poll(count).toBe(4);
  await page.getByRole('link', { name: '문장', exact: true }).click();
  await expect(page).toHaveURL('/analyzer');
  const sentence = 'American en-US The idea that she proposed was innovative.';
  await expect
    .poll(() => speech.evaluate(({ events }) => events))
    .toEqual([
      sentence,
      'cancel',
      'American en-US propose',
      'cancel',
      'American en-US propose',
      'cancel',
      sentence,
      'cancel',
    ]);
});

test('only the latest request speaks when voices load and playback recovers after errors and completion', async ({
  page,
}) => {
  await page.goto('/editor/sample/1');
  const speech = await mockSpeech(page, []);
  const play = page.getByRole('button', { name: '문장 듣기' });
  await play.click();
  await page.getByRole('button', { name: '해설', exact: true }).click();
  const word = page.getByRole('button', { name: 'propose 발음 듣기' });
  await word.click();
  await speech.evaluate((mock, next) => mock.load(next), voices.slice(0, 3));
  expect(await speech.evaluate(({ events }) => events)).toEqual(['British en-GB propose']);
  await speech.evaluate(({ utterances }) =>
    utterances[0].onerror?.({} as SpeechSynthesisErrorEvent),
  );
  await expect(page.getByText(/발음을 재생하지 못했어요/)).toBeVisible();
  await word.click();
  await speech.evaluate(({ utterances }) => utterances[1].onend?.({} as SpeechSynthesisEvent));
  await expect(word).toBeVisible();
  await speech.evaluate((mock, next) => mock.load(next), voices.slice(0, 2));
  await play.click();
  await expect(page.getByText(/기기에서 영어 음성을 찾지 못했어요/)).toBeVisible();
  expect(await speech.evaluate(({ events }) => events)).toEqual([
    'British en-GB propose',
    'British en-GB propose',
  ]);
});

test('opening notes reveals the first word without scrolling past the highlighted token', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The sentence scrolls independently on mobile');
  await page.goto('/editor/sample/1');
  const region = page.getByRole('region', { name: '구문 문장' });
  const notes = region.getByRole('button', { name: '해설', exact: true });
  await notes.click();
  const speaker = region.getByRole('button', { name: 'propose 발음 듣기' });
  await expect(speaker).toBeInViewport({ ratio: 1 });
  await expect(region.locator('[data-explained]')).toBeInViewport();
  const save = region.getByRole('button', { name: '이미지로 저장' });
  expect((await save.boundingBox())?.y).toBe((await notes.boundingBox())?.y);

  await notes.click();
  await page.setViewportSize({ width: 360, height: 800 });
  await region.evaluate((el) => {
    el.scrollTop = 0;
  });
  await notes.click();
  await expect(speaker).toBeInViewport({ ratio: 1 });
  expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
});

test('saved words without IPA and long entries fit alongside independent playback buttons', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1024, height: 768 });
  const record = { ...samples[1], source: 'user', isAnalyzedByGPT: true };
  await page.addInitScript(
    (record) => localStorage.setItem('userAnalysisList', JSON.stringify([record])),
    record,
  );
  const term = 'counterrevolutionaries';
  const word = {
    term: 'propose',
    indices: [4],
    meaning: '제안하다',
    partOfSpeech: '동사',
    detail: '제안했어요.',
    example: null,
  };
  await page.route('**/api/analyzer/explanation', (route) =>
    route.fulfill({
      json: {
        translation: '그녀가 제안한 아이디어는 참신했다.',
        words: [
          word,
          {
            ...word,
            term,
            detail: '여러 사람을 뜻해요.',
            ipa: '/ˌkaʊntərˌrɛvəˈluːʃəneriz/',
            partOfSpeech: '복수 명사',
            meaning: '혁명에 반대하는 사람들',
            indices: [6],
          },
        ],
        expressions: [],
        grammar: [],
      },
    }),
  );
  await page.goto(`/editor/user/${record.id}`);
  const speech = await mockSpeech(page);
  const play = page.getByRole('button', { name: '문장 듣기' });
  await play.click();
  await page.getByRole('button', { name: 'AI 번역과 해설 보기' }).click();
  await expect(page.getByText(word.detail)).toBeVisible();
  expect(await speech.evaluate(({ events }) => events)).toEqual([
    'American en-US The idea that she proposed was innovative.',
  ]);
  await page.reload();
  const saved = await mockSpeech(page);
  await page.getByRole('button', { name: '해설', exact: true }).click();
  await page.getByRole('button', { name: 'propose 발음 듣기' }).click();
  expect(await saved.evaluate(({ events }) => events)).toEqual(['American en-US propose']);
  const panel = page.getByRole('tabpanel').filter({ hasText: term });
  const header = panel.getByRole('button', { name: /혁명에 반대하는/ });
  const listen = panel.getByRole('button', { name: `${term} 발음 듣기` });
  await expect(header).toBeVisible();
  await expect(listen).toBeVisible();
  if (!isMobile) {
    const first = await panel.getByText(word.meaning, { exact: true }).boundingBox();
    const second = await header.getByText('혁명에 반대하는 사람들').boundingBox();
    expect(second?.x).toBe(first?.x);
  }
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  expect(await listen.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(
    await header.evaluate((el) => el.getBoundingClientRect().left),
  );
});

test('a sentence change stops playback and an empty voice list never falls back to the browser default', async ({
  page,
  isMobile,
}) => {
  await page.goto('/editor/sample/1');
  const speech = await mockSpeech(page);
  const play = page.getByRole('button', { name: '문장 듣기' });
  await play.click();
  if (isMobile) await page.getByRole('button', { name: '문장 목록' }).click();
  await page.getByRole('link', { name: /^Global warming/ }).click();
  await expect(page).toHaveURL(`/editor/sample/${samples[0].id}`);
  await expect.poll(() => speech.evaluate(({ events }) => events.at(-1))).toBe('cancel');
  await speech.evaluate((mock) => mock.load([]));
  await play.click();
  await expect(page.getByText(/기기에서 영어 음성을 찾지 못했어요/)).toBeVisible();
  await speech.evaluate((mock, next) => mock.load(next), voices);
  expect(await speech.evaluate(({ events }) => events)).toHaveLength(2);
  await play.click();
  await expect(page.getByRole('button', { name: '문장 정지' })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(play).toBeVisible();
  expect(await speech.evaluate(({ events }) => events.slice(-2))).toEqual([
    'American en-US Global warming is a significant issue that needs our immediate attention.',
    'cancel',
  ]);
});

test('an unsupported browser explains why listening is unavailable', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'speechSynthesis', { value: undefined }),
  );
  await page.goto('/editor/sample/1');
  await page.getByRole('button', { name: '문장 듣기' }).click();
  await expect(page.getByText('이 브라우저는 음성 재생을 지원하지 않아요.')).toBeVisible();
});

test('a stalled voice releases the play button without cutting off a working voice', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/editor/sample/1');
  const speech = await mockSpeech(page);
  const play = page.getByRole('button', { name: '문장 듣기' });
  await play.click();
  await page.clock.fastForward(6000);
  await page.getByRole('button', { name: '문장 정지' }).click();
  await page.evaluate(() => {
    window.speechSynthesis.speak = () => {};
  });
  await play.click();
  await page.clock.runFor(6000);
  await expect(page.getByText(/발음을 재생하지 못했어요/)).toBeVisible();
  await expect(play).toBeVisible();
  expect(await speech.evaluate(({ events }) => events)).toEqual([
    'American en-US The idea that she proposed was innovative.',
    'cancel',
    'cancel',
  ]);
});

for (const theme of ['light', 'dark']) {
  test(`playback state keeps layout steady with a compact indicator in ${theme} mode`, async ({
    page,
    isMobile,
  }) => {
    await page.addInitScript((mode) => {
      localStorage.setItem('theme', mode);
      localStorage.setItem('chakra-ui-color-mode', mode);
    }, theme);
    await page.goto('/editor/sample/1');
    const speech = await mockSpeech(page);

    const sentenceButton = page.getByRole('button', { name: '문장 듣기', exact: true });
    const sentenceIdleBox = await sentenceButton.boundingBox();
    await sentenceButton.click();
    const sentenceStopButton = page.getByRole('button', { name: '문장 정지', exact: true });
    await expect(sentenceStopButton).toBeVisible();
    expect(await sentenceStopButton.boundingBox()).toEqual(sentenceIdleBox);
    await sentenceStopButton.click();
    await expect(sentenceButton).toBeVisible();
    expect(await sentenceButton.boundingBox()).toEqual(sentenceIdleBox);

    await page.getByRole('button', { name: '해설', exact: true }).click();
    const panel = page.getByRole('tabpanel', { name: /단어/ });
    const firstRow = panel.locator('[data-scope="accordion"][data-part="item"]').first();
    const headword = firstRow.getByText('propose', { exact: true });
    const wordButton = panel.getByRole('button', { name: 'propose 발음 듣기', exact: true });
    const indicator = wordButton.locator('[data-pronunciation-indicator]');
    await firstRow.scrollIntoViewIfNeeded();

    const idleRowBox = await firstRow.boundingBox();
    const idleButtonBox = await wordButton.boundingBox();
    const idleHeadwordBox = await headword.boundingBox();
    const idleIndicatorBox = await indicator.boundingBox();
    expect(idleButtonBox?.width).toBeGreaterThanOrEqual(44);
    expect(idleButtonBox?.height).toBeGreaterThanOrEqual(44);
    expect(idleIndicatorBox?.width).toBeLessThan(idleButtonBox?.width ?? 0);
    expect(idleIndicatorBox?.height).toBeLessThan(idleButtonBox?.height ?? 0);

    await wordButton.click();
    if (!isMobile) await page.mouse.move(0, 0);
    const stopWordButton = panel.getByRole('button', { name: 'propose 발음 정지', exact: true });
    await expect(stopWordButton).toBeVisible();
    const playingIndicator = stopWordButton.locator('[data-pronunciation-indicator]');
    expect(await firstRow.boundingBox()).toEqual(idleRowBox);
    expect(await stopWordButton.boundingBox()).toEqual(idleButtonBox);
    expect(await headword.boundingBox()).toEqual(idleHeadwordBox);
    expect(await playingIndicator.boundingBox()).toEqual(idleIndicatorBox);
    await expect(stopWordButton).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    expect(await playingIndicator.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
      'rgba(0, 0, 0, 0)',
    );

    await speech.evaluate(({ utterances }) =>
      utterances.at(-1)?.onend?.({} as SpeechSynthesisEvent),
    );
    await expect(wordButton).toBeVisible();
    expect(await firstRow.boundingBox()).toEqual(idleRowBox);
    expect(await wordButton.boundingBox()).toEqual(idleButtonBox);
    expect(await headword.boundingBox()).toEqual(idleHeadwordBox);
    await expect(indicator).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });
}
