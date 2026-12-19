import assert from 'node:assert/strict';
import { test } from 'node:test';
import policy from '../../../api/analytics-policy.js';

test('지역 정책은 국가를 노출하지 않고 판별 불가 시 사전 동의를 요구한다', async () => {
  for (const country of ['FR', 'IS', 'GB', 'KR', '', 'ZZ', 'XX', 'invalid', 'US']) {
    const headers = new Headers();
    if (country) headers.set('x-vercel-ip-country', country);
    const response = policy.fetch(
      new Request('https://example.org/api/analytics-policy', { headers }),
    );
    assert.deepEqual(await response.json(), { requiresConsent: country !== 'US' }, country);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  }
});
