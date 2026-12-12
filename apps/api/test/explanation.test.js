require('module-alias/register');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startApp } = require('../test-support/app');
const { createChatOpenAI } = require('../dist/services/openAI/openAIUtils');

test('explain a sentence on demand and refund invalid model output', async (context) => {
  const sentence = ['She', 'turned', 'it', 'down', '.'];
  const word = {
    term: 'turned',
    partOfSpeech: '동사',
    meaning: '돌리다',
    detail: 'turn의 과거형',
    example: null,
    indices: [1],
  };
  const explanation = {
    translation: '그녀는 그것을 거절했다.',
    words: [word],
    expressions: [
      {
        ...word,
        term: 'turn down',
        meaning: '거절하다',
        detail: '대명사는 가운데 와요.',
        indices: [1, 3],
      },
    ],
    grammar: [],
  };
  let content = JSON.stringify(explanation);
  let credits = 2;
  let calls = 0;
  const create = createChatOpenAI('test-key');
  const base = await startApp(context, {
    redis: {
      eval: async (_script, _count, ...args) => {
        if (args.at(-2) === '__quota_period') {
          credits++;
          return 1;
        }
        assert.deepEqual(args.slice(-2), ['explanation', 1]);
        if (!credits) return 0;
        credits--;
        return 1;
      },
    },
    models: { fast: 'gpt-6-luna' },
    createModel: (config) =>
      create({
        ...config,
        configuration: {
          fetch: async () => {
            calls++;
            return Response.json({
              id: 'chatcmpl-example',
              object: 'chat.completion',
              created: 0,
              model: 'gpt-6-luna',
              choices: [
                {
                  index: 0,
                  message: { role: 'assistant', content },
                  finish_reason: 'stop',
                },
              ],
            });
          },
        },
      }),
  });
  const post = (language = 'ko', tokens = sentence) =>
    fetch(`${base}/analyzer/explanation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, sentence: tokens }),
    });
  for (const response of [
    await post('de'),
    await post(['ko']),
    await post('ko', [' ']),
  ]) {
    assert.equal(response.status, 400);
  }
  assert.equal(calls, 0);
  assert.equal(credits, 2);
  const response = await post();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), explanation);
  assert.equal(credits, 1);
  for (const invalid of [
    '{',
    '{}',
    ...[[], [4], [7], [1, 1]].map((indices) =>
      JSON.stringify({ ...explanation, words: [{ ...word, indices }] }),
    ),
  ]) {
    content = invalid;
    assert.equal((await post()).status, 502);
    assert.equal(credits, 1);
  }
  credits = 0;
  const before = calls;
  assert.equal((await post()).status, 400);
  assert.equal(calls, before);
});
