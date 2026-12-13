require('module-alias/register');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { startApp } = require('../test-support/app');
const { createChatOpenAI } = require('../dist/services/openAI/openAIUtils');

test('explain a sentence on demand and refund invalid model output', async (context) => {
  const sentence = ['She', 'turned', 'it', 'down', '.'];
  const word = {
    term: 'turn',
    partOfSpeech: '동사',
    meaning: '거절하다',
    detail: 'turn의 과거형',
    example: null,
    indices: [1],
  };
  const spokenWord = { ...word, ipa: '/tɝn/' };
  const explanation = {
    translation: '그녀는 그것을 거절했다.',
    words: [spokenWord],
    expressions: [
      {
        ...word,
        term: 'turn down',
        partOfSpeech: '구동사',
        meaning: '거절하다',
        detail: '대명사는 가운데 와요.',
        indices: [1, 3],
      },
    ],
    grammar: [],
  };
  let content = JSON.stringify(explanation);
  let prompt = null;
  const prompts = [];
  let credits = 2;
  const create = createChatOpenAI('test-key');
  const base = await startApp(context, {
    redis: {
      hget: async (key, field) => {
        if (key === 'analyzer:model') return 'gpt-6-luna';
        assert.equal(key, 'analyzer:prompt');
        assert.equal(field, 'explanation');
        return prompt;
      },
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
    createModel: (config) =>
      create({
        ...config,
        configuration: {
          fetch: async (_url, init) => {
            prompts.push(JSON.parse(init.body).messages[0].content);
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
  assert.equal(prompts.length, 0);
  assert.equal(credits, 2);
  for (const missing of [null, '   ']) {
    prompt = missing;
    assert.equal((await post()).status, 500);
    assert.equal(prompts.length, 0);
    assert.equal(credits, 2);
  }
  prompt = 'Explain the expression.';
  const response = await post();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), explanation);
  assert.equal(credits, 1);
  assert.match(prompts[0], /Explain the expression\.[\s\S]*ko/);
  prompt = 'Omit obvious words.';
  const simple = {
    translation: 'I enjoy apples.',
    words: [],
    expressions: [],
    grammar: [],
  };
  content = JSON.stringify(simple);
  const translated = await post('en', ['I', 'like', 'apples', '.']);
  assert.equal(translated.status, 200);
  assert.deepEqual(await translated.json(), simple);
  assert.match(prompts[1], /Omit obvious words\.[\s\S]*en/);
  assert.equal(credits, 0);
  credits = 1;
  for (const invalid of [
    '{',
    '{}',
    JSON.stringify({ ...simple, translation: ' ' }),
    JSON.stringify({ ...simple, words: Array(6).fill(spokenWord) }),
    JSON.stringify({
      ...simple,
      words: [{ ...spokenWord, partOfSpeech: null }],
    }),
    JSON.stringify({ ...simple, words: [word] }),
    JSON.stringify({ ...simple, words: [{ ...word, ipa: '/ /' }] }),
    ...[[], [4], [7], [1, 1]].map((indices) =>
      JSON.stringify({ ...explanation, words: [{ ...spokenWord, indices }] }),
    ),
  ]) {
    content = invalid;
    assert.equal((await post()).status, 502);
    assert.equal(credits, 1);
  }
  credits = 0;
  const before = prompts.length;
  assert.equal((await post()).status, 400);
  assert.equal(prompts.length, before);
});
