import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redactPageUrl } from '../src/lib/vercel-analytics.ts';

test('Vercel에 편집기 ID와 쿼리, 해시, 알 수 없는 경로를 보내지 않는다', () => {
  const origin = 'https://example.org';
  assert.deepEqual(
    redactPageUrl({
      url: `${origin}/editor/user/private?text=secret#id`,
      route: '/editor/user/private',
    }),
    {
      url: `${origin}/editor`,
      route: '/editor',
    },
  );
  assert.deepEqual(redactPageUrl({ url: `${origin}/analyzer?generate=1` }), {
    url: `${origin}/analyzer`,
  });
  assert.equal(redactPageUrl({ url: `${origin}/private` }), null);
});

test('언어별 정식 경로는 유지하고 비정규 프리픽스와 알 수 없는 하위 경로는 제외한다', () => {
  const origin = 'https://example.org';
  assert.deepEqual(
    redactPageUrl({
      url: `${origin}/en/editor/user/private?text=secret#id`,
      route: '/en/editor/user/private',
    }),
    {
      url: `${origin}/en/editor`,
      route: '/en/editor',
    },
  );
  assert.deepEqual(redactPageUrl({ url: `${origin}/ja/analyzer?generate=1` }), {
    url: `${origin}/ja/analyzer`,
  });
  assert.deepEqual(redactPageUrl({ url: `${origin}/zh-Hans/` }), {
    url: `${origin}/zh-Hans`,
  });
  assert.equal(redactPageUrl({ url: `${origin}/en/private` }), null);
  assert.equal(redactPageUrl({ url: `${origin}/ko/analyzer` }), null);
  assert.equal(redactPageUrl({ url: `${origin}/zh-hans` }), null);
});
