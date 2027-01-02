import { expect, type Page, type Request, test } from '@playwright/test';
import editorSamples from '../../../api/data/editor-samples.json' with { type: 'json' };

function waitForEvent(page: Page, event: string) {
  return page.waitForRequest(
    (req) =>
      req.url().endsWith('/api/mock-analytics') && req.postDataJSON().batch[0].event === event,
  );
}

async function raiseErrors(page: Page) {
  await page.evaluate(() => {
    const file = `${location.origin}/assets/app-12345678.js`;
    const error = new Error('CanaryError');
    error.stack = `Error: CanaryError\n    at ${file}:1:2`;
    const rejection = new Error('CanaryRejection');
    rejection.stack = `Error: CanaryRejection\n    at ${file}:3:4`;
    window.dispatchEvent(new ErrorEvent('error', { error }));
    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(),
        reason: rejection,
      }),
    );
  });
}

async function savePreviousChoice(page: Page, sharing: string) {
  await page.addInitScript((mode) => {
    if (!localStorage.getItem('mock-analytics-consent'))
      localStorage.setItem('mock-analytics-consent', `${mode}:${crypto.randomUUID()}`);
  }, sharing);
}

async function collectExceptions(page: Page, sharing: string) {
  await savePreviousChoice(page, sharing);
  const exceptions: Request[] = [];
  await page.route('**/api/mock-analytics', (route) => {
    const request = route.request();
    if (request.postDataJSON().batch[0].event === '$exception') exceptions.push(request);
    return route.abort();
  });
  return exceptions;
}

async function openSharingSettings(page: Page, moreName: string, settingsName: string) {
  if ((page.viewportSize()?.width ?? 1280) < 480) {
    await page.getByRole('button', { name: moreName }).click();
    await page.getByRole('menuitem', { name: settingsName }).click();
  } else {
    await page.getByRole('button', { name: settingsName }).click();
  }
}

async function choose(
  page: Page,
  action: 'Save' | 'Cancel' | 'Allow sharing' | 'Allow replay' | 'Stop sharing' | 'Stop replay',
) {
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await openSharingSettings(page, 'More options', 'Service improvement settings');
  const dialog = page.getByRole('dialog', { name: 'Service improvement settings' });
  const stats = dialog.getByRole('checkbox', { name: 'Usage statistics' });
  const replay = dialog.getByRole('checkbox', { name: 'On-screen activity recordings' });
  if (action === 'Cancel') {
    await expect(stats).not.toBeChecked();
    await expect(replay).toBeDisabled();
  } else if (action === 'Allow replay') {
    await expect(stats).toBeChecked();
    await expect(replay).not.toBeChecked();
    await dialog.getByText('On-screen activity recordings', { exact: true }).click();
  } else if (action === 'Stop replay' || action === 'Save') {
    await expect(stats).toBeChecked();
    await expect(replay).toBeChecked();
    if (action === 'Stop replay')
      await dialog.getByText('On-screen activity recordings', { exact: true }).click();
  } else {
    await expect(stats).toBeChecked({ checked: action === 'Stop sharing' });
    await dialog.getByText('Usage statistics', { exact: true }).click();
  }
  if (action === 'Allow sharing' || action === 'Allow replay') {
    await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await dialog.getByRole('checkbox', { name: /transfer the selected data/ }).press('Space');
  }
  const confirmLabel =
    action === 'Cancel' ? 'Cancel' : action === 'Stop sharing' ? 'Save without sharing' : 'Save';
  await dialog.getByRole('button', { name: confirmLabel, exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function analyze(page: Page, { retry = false }: { retry?: boolean } = {}) {
  await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click();
  if (retry) return;
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Analyze', exact: true }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('syntax-analyzer-language'))
      localStorage.setItem('syntax-analyzer-language', 'en');
  });
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 10 } }),
  );
});

test('no location lookup or collection before choice, and banner waits 5s after first saved result', async ({
  page,
}) => {
  await page.clock.install();
  const sent: string[] = [];
  page.on('request', (request) => {
    if (/analytics-policy|session-replay|\/api\/mock-/.test(request.url()))
      sent.push(request.url());
  });
  await page.route('**/api/analyzer', (route) => route.fulfill({ status: 503 }));
  await page.goto('/analyzer');
  const banner = page.getByRole('region', { name: 'Help us improve' });
  const input = page.getByRole('textbox', { name: 'English sentence' });
  await input.fill('We stayed.');
  await raiseErrors(page);
  await page.getByRole('main').getByRole('button', { name: 'Analyze', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await analyze(page);
  await expect(input).toBeEnabled();
  await expect(banner).toBeHidden();
  await page.clock.fastForward(6000);
  await expect(banner).toBeHidden();
  await raiseErrors(page);

  // Storage failure must not trigger the banner.
  await page.unroute('**/api/analyzer');
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...editorSamples[0], source: 'user' } }),
  );
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Object.assign(window, { __restoreSetItem: () => (Storage.prototype.setItem = write) });
    Storage.prototype.setItem = function (key, value) {
      if (key === 'userAnalysisList') throw new Error('storage error');
      write.call(this, key, value);
    };
  });
  await analyze(page, { retry: true });
  await expect(page).toHaveURL(/\/analyzer/);
  await page.clock.fastForward(6000);
  await expect(banner).toBeHidden();
  await page.evaluate(() => Reflect.get(window, '__restoreSetItem')());

  // Viewing a sample sentence must not trigger the banner.
  await page.goto('/editor/sample/1');
  await expect(page.getByRole('region', { name: 'Sentence' })).toBeVisible();
  await page.clock.fastForward(6000);
  await expect(banner).toBeHidden();

  // First saved analysis from analyzer shows the banner 5s after the result is displayed.
  await page.goto('/analyzer');
  await input.fill('We stayed.');
  const analysisPending = Promise.withResolvers<void>();
  await page.unroute('**/api/analyzer');
  await page.route('**/api/analyzer', async (route) => {
    await analysisPending.promise;
    await route.fulfill({ json: { ...editorSamples[0], source: 'user' } });
  });
  await analyze(page);
  await expect(banner).toBeHidden();
  analysisPending.resolve();
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  await page.clock.fastForward(4000);
  await expect(banner).toBeHidden();
  await page.clock.fastForward(1500);
  await expect(banner).toBeVisible();

  await raiseErrors(page);
  const customize = banner.getByRole('button', { name: 'Customize' });
  const dialog = page.getByRole('dialog', { name: 'Service improvement settings' });
  await customize.press('Enter');
  const stats = dialog.getByRole('checkbox', { name: 'Usage statistics' });
  const replay = dialog.getByRole('checkbox', { name: 'On-screen activity recordings' });
  await expect(stats).toBeFocused();
  await expect(stats).not.toBeChecked();
  await expect(stats).toHaveAccessibleDescription(/IP address.*one year/);
  await expect(replay).toBeDisabled();
  await expect(replay).not.toBeChecked();
  await expect(replay).toHaveAccessibleDescription(/Turn on usage statistics.*30 days/);
  await expect(page.getByText('Customize', { exact: true })).toBeHidden();
  await expect(
    dialog.getByRole('button', { name: 'Save without sharing', exact: true }),
  ).toBeEnabled();
  await stats.press('Space');
  await expect(replay).toBeEnabled();
  const transfer = dialog.getByRole('checkbox', { name: /transfer the selected data/ });
  const contact = dialog.getByRole('link', { name: 'privacy@posthog.com', exact: true });
  await expect(contact).toBeVisible();
  await expect(contact).toHaveAttribute('href', 'mailto:privacy@posthog.com');
  await expect(dialog).not.toContainText('Privacy Concern');
  await expect(transfer).not.toBeChecked();
  await expect(transfer).toHaveAccessibleDescription(/PostHog Inc\./);
  await expect(transfer).toHaveAccessibleDescription(/Germany/);
  await expect(transfer).toHaveAccessibleDescription(/privacy@posthog\.com/);
  await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await transfer.press('Space');
  await page.keyboard.press('Escape');
  await expect(customize).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(stats).toBeFocused();
  await expect(stats).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Cancel' }).press('Enter');
  await expect(customize).toBeFocused();
  await banner.getByRole('button', { name: 'Decline' }).press('Enter');
  await expect(banner).toBeHidden();
  await raiseErrors(page);
  await page.reload();
  await page.clock.fastForward(6000);
  await expect(banner).toBeHidden();
  expect(sent).toEqual([]);
});

test('editor analysis shows the banner once after 5s and leaving within 5s cancels it', async ({
  page,
}) => {
  await page.clock.install();
  const sample = editorSamples[0];
  const record = {
    ...sample,
    id: 'saved-sentence',
    source: 'user',
    isAnalyzedByGPT: false,
    rootSegment: { ...sample.rootSegment, constituents: [], children: [] },
  };
  await page.addInitScript((data) => {
    if (!localStorage.getItem('userAnalysisList'))
      localStorage.setItem('userAnalysisList', JSON.stringify([data]));
  }, record);
  const banner = page.getByRole('region', { name: 'Help us improve' });

  // Leaving the result screen within 5s cancels the scheduled banner.
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...sample, source: 'user' } }),
  );
  await page.goto('/analyzer');
  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  await analyze(page);
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  const resultUrl = page.url();
  await page.clock.fastForward(2000);
  await expect(banner).toBeHidden();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Analyze', exact: true })
    .click();
  await expect(page).toHaveURL(/\/analyzer/);
  await page.clock.fastForward(5000);
  await expect(banner).toBeHidden();

  // Reopening an existing analyzed sentence does not show the banner.
  await page.goto(resultUrl);
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  await page.clock.fastForward(5500);
  await expect(banner).toBeHidden();

  // Opening an existing unanalyzed sentence does not show the banner until AI analysis succeeds.
  await page.goto('/editor/user/saved-sentence');
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  await page.clock.fastForward(5500);
  await expect(banner).toBeHidden();

  const editorPending = Promise.withResolvers<void>();
  await page.unroute('**/api/analyzer');
  await page.route('**/api/analyzer', async (route) => {
    await editorPending.promise;
    await route.fulfill({ json: sample });
  });
  await page.getByRole('button', { name: 'Analyze with AI', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Analyze', exact: true }).click();
  await page.clock.fastForward(5500);
  await expect(banner).toBeHidden();
  editorPending.resolve();
  await expect(page.getByRole('button', { name: 'Analyze with AI', exact: true })).toBeHidden();
  await page.clock.fastForward(4000);
  await expect(banner).toBeHidden();
  await page.clock.fastForward(1500);
  await expect(banner).toBeVisible();
  await expect(banner).toHaveCount(1);
});

for (const sharing of ['stats', 'replay']) {
  test(`reports exceptions once with ${sharing} and only sends mapped app frames`, async ({
    page,
    context,
  }) => {
    const exceptions = await collectExceptions(page, sharing);
    const replay: string[] = [];
    page.on('request', (request) => {
      if (/session-replay|mock-posthog/.test(request.url())) replay.push(request.url());
    });
    const view = waitForEvent(page, '$pageview');
    await page.goto('/analyzer?CanaryQuery#CanaryHash');
    const { session_id, distinct_id } = (await view).postDataJSON().batch[0];
    const input = page.getByRole('textbox', { name: 'English sentence' });
    await expect(input).toBeVisible();
    if (sharing === 'replay')
      await expect.poll(() => replay.some((url) => url.includes('mock-posthog'))).toBe(true);

    await page.evaluate(() => {
      const file = `${location.origin}/assets/app-12345678.js`;
      Object.assign(window, {
        _posthogChunkIds: {
          [`Error\n    at ${file}:1:2`]: '01234567-89ab-4cde-8123-456789abcdef',
          [`@${location.origin}/assets/CanaryId-12345678.js:1:2`]: 'CanaryChunk',
        },
      });
      const error = new TypeError('CanarySentence', {
        cause: new AggregateError([new Error('CanaryResult')], 'CanaryCause'),
      });
      Object.assign(error, {
        request: { body: 'CanaryRequest' },
        response: { data: 'CanaryResponse' },
      });
      error.stack = [
        'TypeError: CanaryMessage',
        `    at CanaryFunction (${file}?CanaryQuery#CanaryHash:12:34)`,
        `CanaryCaller@${file}:5:6`,
        `@${location.origin}/editor/user/CanaryId:1:2`,
        `@${location.origin}/assets/CanaryId-12345678.js:1:2`,
        '    at https://example.org/assets/CanaryRemote-12345678.js:1:2',
      ].join('\n');
      setTimeout(() => {
        throw error;
      });
      const rejection = Object.assign(new Error('CanaryRejection'), { name: 'CanaryName' });
      rejection.stack = `CanaryName: CanaryRejection\n    at CanaryAsync (${file}:9:10)`;
      Promise.reject(rejection);
      const domRejection = new DOMException('CanaryDom', 'CanaryDomName');
      Object.defineProperty(domRejection, 'stack', {
        value: `CanaryDomFn@${file}:11:12`,
      });
      Promise.reject(domRejection);
      window.dispatchEvent(
        new ErrorEvent('error', {
          error: null,
          message: 'CanaryLocationError',
          filename: `${file}?CanaryQuery#CanaryHash`,
          lineno: 7,
          colno: 8,
        }),
      );

      // Browser noise, non-Error values, and non-app errors must be ignored.
      window.dispatchEvent(
        new ErrorEvent('error', {
          error: null,
          message: 'ResizeObserver loop completed with undelivered notifications.',
          filename: location.href,
          lineno: 0,
          colno: 0,
        }),
      );
      window.dispatchEvent(
        new ErrorEvent('error', {
          error: null,
          message: 'Script error.',
          filename: '',
          lineno: 0,
          colno: 0,
        }),
      );
      const injected = new Error('CanaryInjected');
      injected.stack = 'at injected (safari-web-extension://abc/content.js:1:2)';
      window.dispatchEvent(new ErrorEvent('error', { error: injected }));
      window.dispatchEvent(
        new PromiseRejectionEvent('unhandledrejection', {
          promise: Promise.resolve(),
          reason: 'CanaryPrimitiveRejection',
        }),
      );
      const stacklessDom = new DOMException('CanaryStackless', 'SecurityError');
      Object.defineProperty(stacklessDom, 'stack', { value: '' });
      window.dispatchEvent(
        new PromiseRejectionEvent('unhandledrejection', {
          promise: Promise.resolve(),
          reason: stacklessDom,
        }),
      );
    });
    await expect.poll(() => exceptions.length).toBe(4);
    await input.fill('We stayed.');
    const other = await context.newPage();
    await other.goto('/analyzer');
    await choose(other, 'Stop sharing');
    await raiseErrors(page);
    await other.close();
    await expect(input).toHaveValue('We stayed.');
    if (sharing === 'stats') expect(replay).toEqual([]);
    expect(exceptions).toHaveLength(4);
    for (const request of exceptions) {
      expect(request.postData()).not.toContain('Canary');
      expect(request.headers().referer).toBeUndefined();
      expect(request.postDataJSON().batch[0]).toMatchObject({ session_id, distinct_id });
    }
    const errors = exceptions.flatMap(
      (request) => request.postDataJSON().batch[0].properties.$exception_list,
    );
    const frame = {
      platform: 'web:javascript',
      function: '?',
      filename: new URL('/assets/app-12345678.js', page.url()).href,
      chunk_id: '01234567-89ab-4cde-8123-456789abcdef',
      in_app: true,
    };
    expect(errors.map((e) => `${e.mechanism.type}:${e.type}`).sort()).toEqual([
      'onerror:Error',
      'onerror:TypeError',
      'onunhandledrejection:DOMException',
      'onunhandledrejection:Error',
    ]);
    for (const error of errors) {
      expect(error.value).toBe('[redacted]');
      expect(error.mechanism.handled).toBe(false);
    }
    expect(errors.find((e) => e.type === 'TypeError').stacktrace).toEqual({
      type: 'raw',
      frames: [
        { ...frame, lineno: 5, colno: 6 },
        { ...frame, lineno: 12, colno: 34 },
      ],
    });
    expect(
      errors.find((e) => e.mechanism.type === 'onerror' && e.type === 'Error').stacktrace,
    ).toEqual({
      type: 'raw',
      frames: [{ ...frame, lineno: 7, colno: 8 }],
    });
    expect(errors.find((e) => e.type === 'DOMException').stacktrace).toEqual({
      type: 'raw',
      frames: [{ ...frame, lineno: 11, colno: 12 }],
    });
  });
}

test('React reports a caught render failure once even when the same error reaches window', async ({
  page,
}) => {
  const exceptions = await collectExceptions(page, 'stats');
  // The editor pages module keeps named exports in both dev and the preview build.
  await page.route('**/{src/features/syntax-editor/pages/index.ts*,assets/pages-*.js}', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        const error = new RangeError('CanaryRender');
        export function SyntaxEditorRoot() { throw error; }
        export function SyntaxEditor() { return null; }
        window.reportAgain = () => window.dispatchEvent(new ErrorEvent('error', { error }));
      `,
    }),
  );
  await page.goto('/editor');
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await expect.poll(() => exceptions.length).toBe(1);
  await page.evaluate(() => Reflect.get(window, 'reportAgain')());
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  expect(exceptions).toHaveLength(1);
  expect(exceptions[0].postData()).not.toContain('Canary');
  expect(exceptions[0].postDataJSON().batch[0].properties.$exception_list).toMatchObject([
    { type: 'RangeError', value: '[redacted]', mechanism: { type: 'react', handled: true } },
  ]);
});

test('service worker registration failure does not trigger unhandled rejection or exception', async ({
  page,
}) => {
  const exceptions = await collectExceptions(page, 'stats');
  await page.addInitScript(() => {
    Object.assign(window, { __swAttempted: false, __unhandled: [] as string[] });
    window.addEventListener('unhandledrejection', () => {
      (window as unknown as { __unhandled: string[] }).__unhandled.push('rejection');
    });
    const fakeContainer = {
      register: () => {
        Object.assign(window, { __swAttempted: true });
        return Promise.reject(new DOMException('The operation is insecure.', 'SecurityError'));
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: fakeContainer,
    });
  });
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, '__swAttempted'))).toBe(true);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => Reflect.get(window, '__unhandled'))).toEqual([]);
  expect(exceptions).toHaveLength(0);
});

test('only saving explicit replay and transfer consent starts sharing and cancels other banners', async ({
  page,
  context,
}) => {
  await page.clock.install();
  await context.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 10 } }),
  );
  await context.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...editorSamples[0], source: 'user' } }),
  );
  const other = await context.newPage();
  await other.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'en'));
  const requests: string[] = [];
  context.on('request', (request) => {
    if (/session-replay|\/api\/mock-/.test(request.url())) requests.push(request.url());
  });
  await page.goto('/analyzer');
  await other.goto('/analyzer');
  const banner = page.getByRole('region', { name: 'Help us improve' });
  const otherBanner = other.getByRole('region', { name: 'Help us improve' });
  await expect(banner).toBeHidden();
  await expect(otherBanner).toBeHidden();

  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  await analyze(page);
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  await page.clock.fastForward(5500);
  await expect(banner).toBeVisible();

  // Start the 5s timer in the second tab, then accept in the first tab before it fires.
  await other.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  await analyze(other);
  await expect(other).toHaveURL(/\/editor\/user\//);
  await expect(other.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  await other.clock.fastForward(2000);
  await expect(otherBanner).toBeHidden();
  expect(requests).toEqual([]);

  await banner.getByRole('button', { name: 'Customize' }).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Service improvement settings' });
  const stats = dialog.getByRole('checkbox', { name: 'Usage statistics' });
  await expect(stats).toBeFocused();
  await stats.press('Space');
  const transfer = dialog.getByRole('checkbox', { name: /transfer the selected data/ });
  await transfer.press('Space');
  await dialog.getByRole('checkbox', { name: 'On-screen activity recordings' }).press('Space');
  await expect(transfer).not.toBeChecked();
  const save = dialog.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeDisabled();
  await transfer.press('Space');
  await expect(save).toBeEnabled();
  expect(requests).toEqual([]);
  const view = waitForEvent(page, '$pageview');
  const config = page.waitForRequest('**/api/mock-posthog/array/phc_mock/config');
  await save.press('Enter');
  await Promise.all([view, config]);
  await expect(banner).toBeHidden();
  await other.clock.fastForward(5500);
  await expect(otherBanner).toBeHidden();
  await choose(other, 'Stop replay');
  await other.close();
});

test('only saved statistics consent raises limits and withdrawal updates other tabs', async ({
  page,
  context,
}) => {
  await page.unroute('**/api/analyzer/remaining-counts');
  await page.route('**/api/mock-analytics', (route) => route.abort());
  await page.goto('/analyzer');
  const counts = page.getByRole('definition');
  await expect(counts).toHaveText([/of 10$/, /of 20$/]);
  // The API returns standard counts until it receives the new grant cookie.
  await page.route(
    '**/api/analyzer/remaining-counts',
    (route) => route.fulfill({ json: { analysis: 10, random_sentence: 20, explanation: 10 } }),
    { times: 1 },
  );
  await choose(page, 'Allow sharing');
  await expect(counts).toHaveText([/of 20$/, /of 30$/]);
  await choose(page, 'Allow replay');
  await expect(counts).toHaveText([/of 20$/, /of 30$/]);
  await choose(page, 'Stop replay');
  await page.reload();
  await expect(counts).toHaveText([/of 20$/, /of 30$/]);

  const other = await context.newPage();
  await other.goto('/analyzer');
  await choose(other, 'Stop sharing');
  await expect(counts).toHaveText([/of 10$/, /of 20$/]);
  await choose(other, 'Allow sharing');
  await expect(counts).toHaveText([/of 20$/, /of 30$/]);
});

test('statistics follow consent, route history, pagehide and restoration without exposing URLs', async ({
  page,
}) => {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/mock-analytics')) requests.push(request);
  });
  const events = () => requests.map((request) => request.postDataJSON().batch[0]);
  const paths = (name: string) =>
    events()
      .filter((e) => e.event === name)
      .map((e) => e.properties.$pathname);
  await page.goto('/analyzer?private=secret#hidden', {
    referer: 'https://news.example/private?secret',
  });
  await expect(page.getByRole('region', { name: 'Help us improve' })).toBeHidden();
  expect(events()).toEqual([]);
  await choose(page, 'Allow sharing');
  await expect.poll(() => paths('$pageview')).toEqual(['/analyzer']);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goBack();
  await expect(page).toHaveURL(/analyzer/);
  await page.goForward();
  await expect(page).toHaveURL('/');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pageshow'));
    window.dispatchEvent(new Event('pageshow'));
  });
  await expect.poll(() => paths('$pageview')).toEqual(['/analyzer', '/', '/analyzer', '/', '/']);
  await expect.poll(() => paths('$pageleave')).toEqual(['/analyzer', '/', '/analyzer', '/']);
  const first = events()[0];
  expect(first.session_id).toBeTruthy();
  expect(first.properties).toMatchObject({
    $current_url: new URL('/analyzer', page.url()).href,
    $lib_custom_api_host: new URL('/api/mock-posthog', page.url()).href,
    $referring_domain: 'news.example',
    $device_type: expect.stringMatching(/^(Mobile|Desktop|Tablet)$/),
  });
  for (const request of requests) {
    expect(request.headers().referer).toBeUndefined();
    expect(request.postData()).not.toMatch(/private|secret|hidden|https:\/\/news/);
    const event = request.postDataJSON().batch[0];
    expect(event.session_id).toBe(first.session_id);
    expect(event.properties.$lib_custom_api_host).toBe(
      new URL('/api/mock-posthog', page.url()).href,
    );
    if (event.event === '$pageleave') {
      expect(event.properties.$prev_pageview_duration).toBeGreaterThanOrEqual(0);
      expect(event.properties.$prev_pageview_max_content_percentage).toBeGreaterThanOrEqual(0);
      expect(event.properties.$prev_pageview_max_content_percentage).toBeLessThanOrEqual(1);
      expect(event.properties.$prev_pageview_max_scroll_percentage).toBeGreaterThanOrEqual(0);
      expect(event.properties.$prev_pageview_max_scroll_percentage).toBeLessThanOrEqual(1);
    }
  }
  await choose(page, 'Stop sharing');
  const count = events().length;
  await nav.getByRole('link', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/analyzer/);
  await page.reload();
  await expect(nav).toBeVisible();
  expect(events()).toHaveLength(count);
});

test('statistics report redacted Web Vitals without replay and stop on withdrawal', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Requires Chrome paint and layout shift measurements');
  const metrics: Request[] = [];
  page.on('request', (request) => {
    if (
      request.url().endsWith('/api/mock-analytics') &&
      request.postDataJSON().batch[0].event === '$web_vitals'
    )
      metrics.push(request);
  });
  await page.goto('/analyzer?private=secret#hidden');
  await expect(page.getByRole('region', { name: 'Help us improve' })).toBeHidden();
  const view = waitForEvent(page, '$pageview');
  await choose(page, 'Allow sharing');
  const first = (await view).postDataJSON().batch[0];
  const values = (name: string) =>
    metrics
      .map((request) => request.postDataJSON().batch[0].properties[`$web_vitals_${name}_value`])
      .filter((value) => value !== undefined);
  await expect.poll(() => values('FCP')).toEqual([expect.any(Number)]);
  await page.getByRole('textbox', { name: 'English sentence' }).click();
  await expect.poll(() => values('LCP')).toEqual([expect.any(Number)]);
  // Keep the document alive so Playwright can observe the final keepalive requests.
  const hide = () =>
    page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      Reflect.deleteProperty(document, 'visibilityState');
    });
  await hide();
  await expect.poll(() => values('CLS')).toEqual([expect.any(Number)]);
  await expect.poll(() => values('INP')).toEqual([expect.any(Number)]);
  await page.reload();
  await expect.poll(() => values('FCP')).toHaveLength(2);
  await choose(page, 'Stop sharing');
  await hide();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toBeVisible();
  expect(values('CLS')).toHaveLength(1);
  for (const request of metrics) {
    expect(request.postData()).not.toMatch(/private|secret|hidden|entries|attribution/);
    expect(request.postDataJSON().batch[0].properties).toMatchObject({
      $current_url: first.properties.$current_url,
      $pathname: '/analyzer',
    });
  }
  expect(metrics[0].postDataJSON().batch[0]).toMatchObject({
    distinct_id: first.distinct_id,
    session_id: first.session_id,
  });
});

async function showSharingBanner(page: Page) {
  await page.clock.install();
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...editorSamples[0], source: 'user' } }),
  );
  await page.goto('/analyzer');
  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  await analyze(page);
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect(page.getByRole('region', { name: 'Sentence structure' })).toContainText('Global');
  const banner = page.getByRole('region', { name: 'Help us improve' });
  await page.clock.fastForward(5500);
  await expect(banner).toBeVisible();
  return banner;
}

test('an undecided visitor can use the home and analyzer controls on a narrow screen', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const banner = await showSharingBanner(page);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'Home' }).click();
  const down = page.getByRole('button', { name: 'Scroll down' }).first();
  await expect(down).toBeInViewport({ ratio: 1 });
  await down.click({ trial: true });

  await nav.getByRole('link', { name: 'Analyze' }).click();
  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  // WebKit skips ordinary buttons with Tab unless full keyboard access is enabled.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.getByRole('button', { name: 'Random sentence generator' }).press(tab);
  await expect(page.getByRole('button', { name: 'Add to list' })).toBeFocused();
  await page.keyboard.press(tab);
  const analyzeButton = page.getByRole('button', { name: 'Analyze', exact: true });
  await expect(analyzeButton).toBeFocused();
  await expect(analyzeButton).toBeInViewport({ ratio: 1 });
  await analyzeButton.click({ trial: true });
  await page.keyboard.press(tab);
  await expect(page.getByRole('tab', { name: 'My sentences' })).toBeFocused();
  await page.getByRole('tab', { name: 'Sample sentences' }).click();
  await expect(banner).toBeVisible();
});

test('sharing settings show recipient and keyboard-accessible email link in all languages', async ({
  page,
  browserName,
}) => {
  const locales = [
    {
      lang: 'ko',
      more: '더 보기',
      settings: '서비스 개선 설정',
      stats: '이용 통계',
      transfer: /국외 이전/,
      country: /독일/,
    },
    {
      lang: 'en',
      more: 'More options',
      settings: 'Service improvement settings',
      stats: 'Usage statistics',
      transfer: /transfer the selected data/,
      country: /Germany/,
    },
    {
      lang: 'ja',
      more: 'その他のオプション',
      settings: 'サービス改善設定',
      stats: '利用統計',
      transfer: /ドイツへの移転/,
      country: /ドイツ/,
    },
    {
      lang: 'zh-Hans',
      more: '更多选项',
      settings: '服务改进设置',
      stats: '使用统计',
      transfer: /传输至德国/,
      country: /德国/,
    },
  ] as const;

  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.goto('/analyzer');

  for (const locale of locales) {
    await page.evaluate(
      (lang) => localStorage.setItem('syntax-analyzer-language', lang),
      locale.lang,
    );
    await page.reload();
    await openSharingSettings(page, locale.more, locale.settings);

    const dialog = page.getByRole('dialog', { name: locale.settings });
    const stats = dialog.getByRole('checkbox', { name: locale.stats });
    const contact = dialog.getByRole('link', { name: 'privacy@posthog.com', exact: true });

    await expect(stats).toBeFocused();
    await expect(dialog).toContainText('PostHog Inc.');
    await expect(dialog).not.toContainText('Privacy Concern');
    await expect(contact).toBeVisible();
    await expect(contact).toHaveAttribute('href', 'mailto:privacy@posthog.com');

    await page.keyboard.press(tab);
    await expect(contact).toBeFocused();

    await stats.focus();
    await stats.press('Space');
    const transfer = dialog.getByRole('checkbox', { name: locale.transfer });
    await expect(transfer).toHaveAccessibleDescription(/PostHog Inc\./);
    await expect(transfer).toHaveAccessibleDescription(locale.country);
    await expect(transfer).toHaveAccessibleDescription(/privacy@posthog\.com/);
    await expect(transfer).not.toHaveAccessibleDescription(/Privacy Concern/);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('the banner and sharing settings remain usable with double-size text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 667 });
  const banner = await showSharingBanner(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  const customize = banner.getByRole('button', { name: 'Customize' });
  await customize.click();
  const dialog = page.getByRole('dialog', { name: 'Service improvement settings' });
  await expect(dialog.getByRole('checkbox', { name: 'Usage statistics' })).toBeFocused();
  await expect(dialog.getByText('Usage statistics', { exact: true })).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(customize).toBeFocused();
  for (const name of ['Decline', 'Customize']) {
    const action = banner.getByRole('button', { name });
    await action.focus();
    await expect(action).toBeInViewport({ ratio: 0.99 });
  }
});

test('customizing allows statistics without replay and keeps that choice', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/session-replay|\/api\/mock-posthog/.test(request.url())) requests.push(request.url());
  });
  const banner = await showSharingBanner(page);
  await banner.getByRole('button', { name: 'Customize' }).click();
  const dialog = page.getByRole('dialog', { name: 'Service improvement settings' });
  await expect(dialog.getByRole('checkbox', { name: 'Usage statistics' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(
    dialog.getByRole('checkbox', { name: 'On-screen activity recordings' }),
  ).not.toBeChecked();
  await dialog.getByRole('checkbox', { name: /transfer the selected data/ }).press('Space');
  const start = waitForEvent(page, '$pageview');
  await dialog.getByRole('button', { name: 'Save', exact: true }).press('Enter');
  expect((await start).postDataJSON().batch[0].properties.$pathname).toBe('/editor');
  await expect(banner).toBeHidden();
  const firstView = waitForEvent(page, '$pageview');
  await page.goto('/analyzer');
  const view = (await firstView).postDataJSON().batch[0];
  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  const event = waitForEvent(page, 'analysis_requested');
  await analyze(page);
  expect((await event).postDataJSON().batch[0]).toMatchObject({
    event: 'analysis_requested',
    session_id: view.session_id,
  });
  expect(requests).toEqual([]);
});

test('sharing is optional, separates request and save failures and excludes sentence data', async ({
  page,
}) => {
  const requests: Request[] = [];
  const sdkRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/mock-posthog/')) sdkRequests.push(request.url());
  });
  await page.route('**/api/mock-analytics', (route) => {
    requests.push(route.request());
    return route.abort();
  });
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ status: 503, body: 'private error' }),
  );
  await page.addInitScript(() => {
    if (!localStorage.getItem('mock-analytics-consent'))
      localStorage.setItem('mock-analytics-consent', 'off');
  });
  await page.goto('/analyzer?private=secret');
  await choose(page, 'Cancel');
  const input = page.getByRole('textbox', { name: 'English sentence' });
  await input.fill('Private content stays here.');
  await analyze(page);
  await expect(input).toBeEnabled();
  expect(requests).toHaveLength(0);
  await choose(page, 'Allow sharing');
  await analyze(page, { retry: true });
  const events = () => requests.map((request) => request.postDataJSON().batch[0]);
  const analyses = () => events().filter((e) => e.event.startsWith('analysis_'));
  await expect.poll(() => analyses().length).toBe(2);
  expect(events().find((e) => e.event === 'analysis_request_failed').properties.reason).toBe('5xx');
  await page.unroute('**/api/analyzer');
  await page.route('**/api/analyzer', (route) =>
    route.fulfill({ json: { ...editorSamples[0], source: 'user' } }),
  );
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'userAnalysisList') throw new Error('private storage error');
      write.call(this, key, value);
    };
  });
  await analyze(page, { retry: true });
  await expect.poll(() => analyses().length).toBe(4);
  expect(events().filter((e) => e.event === 'analysis_requested')).toHaveLength(2);
  expect(events().filter((e) => e.event === 'analysis_save_failed')).toHaveLength(1);
  expect(new Set(events().map((e) => e.distinct_id)).size).toBe(1);
  for (const request of requests) {
    expect(request.headers().referer).toBeUndefined();
    expect(request.headers().cookie).toBeUndefined();
    expect(request.postData()).not.toMatch(/private|secret|sentence|error message/i);
    const event = request.postDataJSON().batch[0];
    expect(event.uuid).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
    expect(event.options.process_person_profile).toBe(false);
    expect(event.properties).not.toHaveProperty('$geoip_disable');
    if (event.event === '$pageview' || event.event === '$web_vitals') continue;
    expect(event.properties).toMatchObject({
      surface: 'analyzer',
      language: 'en',
    });
  }
  await page.reload();
  await input.fill('We stayed.');
  await analyze(page);
  await expect(page).toHaveURL(/\/editor\/user\//);
  await expect.poll(() => events().some((e) => e.event === 'analysis_saved')).toBe(true);
  expect(events().at(-1).distinct_id).not.toBe(events()[0].distinct_id);
  expect(sdkRequests).toEqual([]);
});

test('previous replay consent keeps UI visible while masking user content, attributes and URLs, and stops on withdrawal', async ({
  page,
}) => {
  await savePreviousChoice(page, 'replay');
  const userAnalysis = {
    id: 'CanaryId',
    source: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    isAnalyzedByGPT: true,
    sentence: ['CanaryWord', 'stayed', '.'],
    rootSegment: {
      id: 1,
      begin: 0,
      end: 3,
      constituents: [],
      children: [
        {
          id: 2,
          begin: 0,
          end: 1,
          constituents: [
            {
              id: 3,
              elementId: 1,
              label: 'subject',
              abbreviation: 's',
              type: 'token-group',
            },
          ],
          children: [],
        },
      ],
    },
  };
  await page.addInitScript((record) => {
    if (!localStorage.getItem('userAnalysisList'))
      localStorage.setItem('userAnalysisList', JSON.stringify([record]));
  }, userAnalysis);
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 10, explanation: 10 } }),
  );
  await page.route('**/api/analyzer/random-sentences*', (route) =>
    route.fulfill({ json: ['CanaryGenerated sentence.'] }),
  );
  await page.route('**/api/analyzer/explanation', (route) =>
    route.fulfill({
      json: {
        translation: 'CanaryTranslation',
        words: [
          {
            term: 'CanaryTerm',
            ipa: '/k/',
            partOfSpeech: 'noun',
            meaning: 'CanaryMeaning',
            detail: 'CanaryDetail',
            example: 'CanaryExample',
            indices: [0],
          },
        ],
        expressions: [],
        grammar: [],
      },
    }),
  );
  const firstView = waitForEvent(page, '$pageview');
  const snapshots: string[] = [];
  await page.route('**/api/mock-posthog/s/*', (route) => {
    const body = route.request().postData() ?? '';
    snapshots.push(body.startsWith('{') ? body : Buffer.from(body, 'base64').toString());
    return route.fulfill({ status: 200, json: { status: 1 } });
  });
  await page.goto('/analyzer?utm_source=CanaryQuery#CanaryHash');
  const input = page.getByRole('textbox', { name: 'English sentence' });
  await input.fill('CanarySentence.');
  await page.getByRole('button', { name: 'Random sentence generator' }).click();
  await page.getByRole('textbox', { name: 'English keyword (optional)' }).fill('CanaryTopic');
  await page.getByRole('button', { name: 'Add topic' }).click();
  await page.getByRole('button', { name: /Generate \d+ sentences?/ }).click();
  await expect(page.getByText('CanaryGenerated sentence.')).toBeVisible();
  await page.evaluate(() => {
    const result = document.createElement('div');
    result.setAttribute('data-ph-mask', '');
    result.textContent = 'CanaryAnalysis';
    result.setAttribute('aria-label', 'CanaryLabel');
    result.setAttribute('title', 'CanaryTitle');
    document.body.append(result);
  });
  // The recorder buffers the initial snapshot until the first interaction.
  await expect
    .poll(
      async () => {
        await input.click();
        return snapshots.some((body) => body.includes('"type":2'));
      },
      { timeout: 15000 },
    )
    .toBe(true);
  await expect
    .poll(
      () =>
        snapshots.some(
          (body) => body.includes('Random sentence generator') && body.includes('_cssText'),
        ),
      { timeout: 10000 },
    )
    .toBe(true);
  await choose(page, 'Save');
  await input.fill('Canary stayed.');
  await expect
    .poll(() => snapshots.some((body) => body.includes('"text":"**************"')), {
      timeout: 10000,
    })
    .toBe(true);
  await page.route('**/api/analyzer', (route) => route.fulfill({ status: 503 }));
  const event = waitForEvent(page, 'analysis_requested');
  await analyze(page);
  const { distinct_id, session_id } = (await event).postDataJSON().batch[0];
  expect(session_id).toBeTruthy();
  expect((await firstView).postDataJSON().batch[0]).toMatchObject({
    event: '$pageview',
    distinct_id,
    session_id,
  });
  expect(JSON.parse(snapshots[0]).properties).toMatchObject({
    distinct_id,
    $session_id: session_id,
  });
  // Open the saved user sentence in the editor and expand its AI explanation.
  await page.getByRole('link', { name: /Edit sentence: CanaryWord stayed\./ }).click();
  await expect(page).toHaveURL(/\/editor\/user\/CanaryId$/);
  await page.getByRole('button', { name: 'Explain with AI' }).click();
  await expect(page.getByText('CanaryTranslation')).toBeVisible();
  await expect(page.getByText('CanaryDetail')).toBeVisible();
  const chooseTag = page.getByRole('button', { name: 'Choose a tag' });
  if (await chooseTag.isVisible()) {
    await chooseTag.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Subject', exact: true }).click();
    await page.getByRole('button', { name: 'Word 1: CanaryWord' }).click();
  }
  await expect
    .poll(
      () =>
        snapshots.some((body) => body.includes('Subject')) &&
        snapshots.some((body) => body.includes('Words')),
      { timeout: 10000 },
    )
    .toBe(true);
  // Sample sentences stay visible in replay while user sentences remain masked.
  const openSentenceList = page.getByRole('button', { name: 'Sentence list', exact: true });
  if (await openSentenceList.isVisible()) await openSentenceList.click();
  await page.getByRole('tab', { name: 'Sample sentences' }).click();
  await page.getByRole('link', { name: /^Global warming/ }).click();
  const sentenceRegion = page.getByRole('region', { name: 'Sentence structure' });
  await expect(sentenceRegion).toContainText('Global');
  await expect
    .poll(() => snapshots.some((body) => body.includes('Global')), { timeout: 10000 })
    .toBe(true);
  await choose(page, 'Stop sharing');
  const count = snapshots.length;
  await page.goto('/analyzer');
  await expect(input).toBeVisible();
  await input.fill('CanaryWithdrawn.');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(input).toBeVisible();
  await choose(page, 'Cancel');
  expect(snapshots).toHaveLength(count);
  for (const body of snapshots) {
    expect(JSON.parse(body).event).toBe('$snapshot');
    expect(body.match(/Canary\w+/g)).toBeNull();
  }
});

test('disabling replay alone keeps statistics enabled across reloads', async ({ page }) => {
  await savePreviousChoice(page, 'replay');
  const views: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/mock-analytics')) {
      const event = request.postDataJSON().batch[0];
      if (event.event === '$pageview') views.push(event.session_id);
    }
  });
  const config = page.waitForRequest('**/api/mock-posthog/array/phc_mock/config');
  await page.goto('/analyzer');
  await config;
  await expect(page.getByRole('region', { name: 'Help us improve' })).toBeHidden();
  await choose(page, 'Stop replay');
  expect(views).toHaveLength(1);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/mock-posthog/')) requests.push(request.url());
  });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await choose(page, 'Stop sharing');
  expect(views).toHaveLength(2);
  expect(views[0]).not.toBe(views[1]);
  expect(requests).toEqual([]);
});

test('a previous SDK opt-out and invalid grants stay off even with the old permissive policy', async ({
  page,
}) => {
  await page.route('**/api/analytics-policy', (route) =>
    route.fulfill({ json: { requiresConsent: false } }),
  );
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/session-replay|\/api\/mock-/.test(request.url())) requests.push(request.url());
  });
  await page.addInitScript(() => localStorage.setItem('__ph_opt_in_out_phc_mock', '0'));
  await page.goto('/analyzer');
  await choose(page, 'Cancel');
  await page.evaluate(() => localStorage.setItem('mock-analytics-consent', 'replay:default'));
  await page.reload();
  await choose(page, 'Cancel');
  await raiseErrors(page);
  expect(requests).toEqual([]);
});

test('revoking and granting again in a second tab excludes the pending result', async ({
  page,
  context,
}) => {
  await savePreviousChoice(page, 'stats');
  const events: string[] = [];
  await page.route('**/api/mock-analytics', (route) => {
    const { event } = route.request().postDataJSON().batch[0];
    if (event.startsWith('analysis_')) events.push(event);
    return route.fulfill({ status: 204 });
  });
  const pending = Promise.withResolvers<void>();
  await page.route('**/api/analyzer', async (route) => {
    await pending.promise;
    await route.fulfill({ json: { ...editorSamples[0], source: 'user' } });
  });
  await page.goto('/analyzer');
  await page.getByRole('textbox', { name: 'English sentence' }).fill('We stayed.');
  await analyze(page);
  await expect.poll(() => events).toEqual(['analysis_requested']);
  const other = await context.newPage();
  await other.goto('/analyzer');
  await expect(other.getByRole('textbox', { name: 'English sentence' })).toBeVisible();
  await choose(other, 'Stop sharing');
  await choose(other, 'Allow sharing');
  await other.close();
  pending.resolve();
  await expect(page).toHaveURL(/\/editor\/user\//);
  expect(events).toEqual(['analysis_requested']);
});

test('editor distinguishes changed sentences, invalid responses and successful saves', async ({
  page,
}) => {
  await savePreviousChoice(page, 'stats');
  const sample = editorSamples[0];
  const record = {
    ...sample,
    id: 'private-id',
    source: 'user',
    isAnalyzedByGPT: false,
    rootSegment: { ...sample.rootSegment, constituents: [], children: [] },
  };
  await page.addInitScript(
    (data) => localStorage.setItem('userAnalysisList', JSON.stringify([data])),
    record,
  );
  const requests: Request[] = [];
  await page.route('**/api/mock-analytics', (route) => {
    requests.push(route.request());
    return route.fulfill({ status: 204 });
  });
  await page.goto('/editor/user/private-id');
  const start = async () => {
    await page.getByRole('button', { name: 'Analyze with AI', exact: true }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Analyze', exact: true })
      .click();
  };
  const events = () => requests.map((request) => request.postDataJSON().batch[0]);
  await page.route(
    '**/api/analyzer',
    async (route) => {
      await page.evaluate(() => localStorage.setItem('userAnalysisList', '[]'));
      await route.fulfill({ json: sample });
    },
    { times: 1 },
  );
  await start();
  await expect.poll(() => events().some((e) => e.event === 'analysis_skipped')).toBe(true);
  await page.reload();
  await page.route(
    '**/api/analyzer',
    (route) => route.fulfill({ json: { ...sample, sentence: [] } }),
    { times: 1 },
  );
  await start();
  await expect
    .poll(() => events().some((e) => e.properties.reason === 'invalid_response'))
    .toBe(true);
  await page.route('**/api/analyzer', (route) => route.fulfill({ json: sample }));
  await start();
  await expect.poll(() => events().some((e) => e.event === 'analysis_saved')).toBe(true);
  expect(events().filter((e) => e.event.startsWith('analysis_'))).toHaveLength(6);
  for (const event of events()) {
    if (event.event.startsWith('analysis_')) expect(event.properties.surface).toBe('editor');
    else expect(event.properties.$pathname).toBe('/editor');
    expect(JSON.stringify(event)).not.toContain('private-id');
  }
});

test('scroll depth tracks home main container, analyzer window, and mobile editor scroll region', async ({
  page,
}) => {
  await savePreviousChoice(page, 'stats');
  await page.route('**/api/analyzer/remaining-counts', (route) =>
    route.fulfill({ json: { analysis: 10, random_sentence: 10, explanation: 10 } }),
  );
  await page.route('**/api/editor/sample-explanation?*', (route) =>
    route.fulfill({
      json: {
        id: editorSamples[0].id,
        sentence: editorSamples[0].sentence,
        language: 'en',
        explanation: {
          translation: 'Global warming needs our attention.',
          words: Array.from({ length: 12 }, (_, index) => ({
            term: `word${index + 1}`,
            ipa: '/wɜːrd/',
            partOfSpeech: 'noun',
            meaning: `meaning ${index + 1}`,
            detail: `Detailed explanation line ${index + 1} to make the explanation region taller.`,
            indices: [0],
            example: `Example sentence number ${index + 1}.`,
          })),
          expressions: [],
          grammar: [],
        },
      },
    }),
  );

  const pageleaves: Array<Record<string, unknown>> = [];
  page.on('request', (request) => {
    if (!request.url().endsWith('/api/mock-analytics')) return;
    const event = request.postDataJSON().batch[0];
    if (event.event === '$pageleave') pageleaves.push(event.properties);
  });

  // 1. Home: unscrolled visit measures the <main> snap container (~25%), not window (100%).
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Scroll down' }).first()).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  let before = pageleaves.length;
  await nav.getByRole('link', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/analyzer/);
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toBeVisible();
  await expect.poll(() => pageleaves.length).toBeGreaterThan(before);
  expect(pageleaves.at(-1)).toMatchObject({
    $prev_pageview_pathname: '/',
    $prev_pageview_max_scroll_percentage: 0,
  });
  expect(pageleaves.at(-1)?.$prev_pageview_max_content_percentage).toBeGreaterThan(0.15);
  expect(pageleaves.at(-1)?.$prev_pageview_max_content_percentage).toBeLessThan(0.45);

  // 2. Home: scrolling down to the last section and returning to the top retains max depth.
  await nav.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Scroll down' }).first()).toBeVisible();
  const homeScrollTop = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) throw new Error('main missing');
    main.scrollTop = main.scrollHeight;
    const scrolled = main.scrollTop;
    main.dispatchEvent(new Event('scroll'));
    main.scrollTop = 0;
    main.dispatchEvent(new Event('scroll'));
    return scrolled;
  });
  expect(homeScrollTop).toBeGreaterThan(0);
  before = pageleaves.length;
  await nav.getByRole('link', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/analyzer/);
  await expect.poll(() => pageleaves.length).toBeGreaterThan(before);
  expect(pageleaves.at(-1)?.$prev_pageview_pathname).toBe('/');
  expect(pageleaves.at(-1)?.$prev_pageview_max_scroll_percentage).toBeGreaterThan(0.9);
  expect(pageleaves.at(-1)?.$prev_pageview_max_content_percentage).toBeGreaterThan(0.9);

  // 3. Analyzer: window scroll tracks page depth on a short viewport.
  await page.setViewportSize({ width: 375, height: 500 });
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toBeVisible();
  const analyzerOverflow = await page.evaluate(() => {
    const scrollable =
      document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const target = Math.floor(scrollable / 2);
    window.scrollTo(0, target);
    document.dispatchEvent(new Event('scroll'));
    return { scrollable, scrollY: window.scrollY };
  });
  expect(analyzerOverflow.scrollable).toBeGreaterThan(50);
  before = pageleaves.length;
  await nav.getByRole('link', { name: 'Editor', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/sample\//);
  await expect.poll(() => pageleaves.length).toBeGreaterThan(before);
  const analyzerLeave = pageleaves
    .slice(before)
    .find((p) => p.$prev_pageview_pathname === '/analyzer');
  expect(analyzerLeave).toBeDefined();
  expect(analyzerLeave?.$prev_pageview_max_scroll_percentage).toBeGreaterThan(0.3);
  expect(analyzerLeave?.$prev_pageview_max_scroll_percentage).toBeLessThan(0.8);

  // 4. Mobile editor: internal sentence scroll region updates when explanation expands and scrolls.
  // Keep the first word in view so opening Notes doesn't auto-scroll the unscrolled visit.
  await page.setViewportSize({ width: 375, height: 844 });
  const sentenceRegion = page.getByRole('region', { name: 'Sentence structure' });
  await expect(sentenceRegion).toContainText('Global');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByText('word12')).toBeVisible();
  const regionMetrics = await sentenceRegion.evaluate((el) => ({
    scrollTop: el.scrollTop,
    scrollable: el.scrollHeight - el.clientHeight,
  }));
  expect(regionMetrics.scrollable).toBeGreaterThan(50);
  expect(regionMetrics.scrollTop).toBe(0);
  before = pageleaves.length;
  await nav.getByRole('link', { name: 'Analyze', exact: true }).click();
  await expect(page).toHaveURL(/\/analyzer/);
  await expect(page.getByRole('textbox', { name: 'English sentence' })).toBeVisible();
  await expect.poll(() => pageleaves.length).toBeGreaterThan(before);
  const editorUnscrolled = pageleaves.at(-1);
  expect(editorUnscrolled?.$prev_pageview_pathname).toBe('/editor');
  expect(editorUnscrolled?.$prev_pageview_max_scroll_percentage).toBe(0);
  expect(editorUnscrolled?.$prev_pageview_max_content_percentage).toBeLessThan(0.9);

  await nav.getByRole('link', { name: 'Editor', exact: true }).click();
  await expect(page).toHaveURL(/\/editor\/sample\//);
  await expect(sentenceRegion).toContainText('Global');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.getByText('word12')).toBeVisible();
  await sentenceRegion.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    el.dispatchEvent(new Event('scroll'));
  });
  before = pageleaves.length;
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect.poll(() => pageleaves.length).toBeGreaterThan(before);
  const editorScrolled = pageleaves.at(-1);
  expect(editorScrolled?.$prev_pageview_pathname).toBe('/editor');
  expect(editorScrolled?.$prev_pageview_max_scroll_percentage).toBeGreaterThan(0.9);
  expect(editorScrolled?.$prev_pageview_max_content_percentage).toBeGreaterThan(0.9);
});
