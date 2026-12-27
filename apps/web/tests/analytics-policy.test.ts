import assert from 'node:assert/strict';
import { test } from 'node:test';
import policy from '../../../api/analytics-policy.js';

test('구버전 앱에도 국가와 관계없이 사전 동의를 요구한다', async () => {
  for (const country of [
    'FR',
    'IS',
    'GB',
    'KR',
    'CN',
    'CA',
    'US',
    'JP',
    '',
    'ZZ',
    'XX',
    'invalid',
  ]) {
    const headers = new Headers();
    if (country) headers.set('x-vercel-ip-country', country);
    const response = policy.fetch(
      new Request('https://example.org/api/analytics-policy', { headers }),
    );
    assert.deepEqual(await response.json(), { requiresConsent: true }, country);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  }
});
