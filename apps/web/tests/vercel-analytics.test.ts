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
