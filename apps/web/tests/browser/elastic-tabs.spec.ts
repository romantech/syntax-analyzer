import { expect, type Locator, test } from '@playwright/test';

async function waitForAnimations(locator: Locator) {
  await expect
    .poll(() =>
      locator.evaluate((el) =>
        el.getAnimations().some((animation) => animation.playState === 'running'),
      ),
    )
    .toBe(false);
}

async function switchTab(tab: Locator) {
  // Wait for overlays and focus traps to release the control before sampling in the page.
  await tab.click({ trial: true });
  return tab.evaluate(async (control) => {
    const link = control instanceof HTMLAnchorElement;
    const target = link ? control.querySelector('[data-indicator-value]') : control;
    const value = target?.getAttribute('data-indicator-value');
    const selector = `[data-indicator-value="${value}"]`;
    const selected = link
      ? `a[aria-current="page"] > ${selector}`
      : `${selector}[aria-selected=true]`;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const deadline = performance.now() + 5000;

    (control as HTMLElement).click();
    // Check immediately after the click update, before a slow frame can miss the animation.
    await Promise.resolve();
    while (performance.now() < deadline) {
      const active = document.querySelector(selected);
      const track = link ? active?.parentElement?.parentElement : active?.parentElement;
      const indicator = track?.querySelector(':scope > [aria-hidden=true]');
      const animations = indicator?.getAnimations() ?? [];
      if (!active || !indicator || (!reducedMotion && !animations.length)) {
        await new Promise(requestAnimationFrame);
        continue;
      }
      for (const animation of animations) animation.pause();
      const boundsAt = (time: number) => {
        for (const animation of animations) animation.currentTime = time;
        const { left, right } = indicator.getBoundingClientRect();
        return { left, right };
      };
      const start = boundsAt(0);
      const middle = boundsAt(65);
      for (const animation of animations) animation.finish();
      const end = boundsAt(250);
      const { left, right } = active.getBoundingClientRect();
      return { start, middle, end, target: { left, right }, animated: animations.length > 0 };
    }

    throw new Error(`The selected tab indicator for ${value} did not settle or animate`);
  });
}

function expectElasticMotion(frames: Awaited<ReturnType<typeof switchTab>>, movesRight: boolean) {
  const { start, middle, end } = frames;
  expect(frames.animated).toBe(true);
  expect(end.left).toBeCloseTo(frames.target.left, 0);
  expect(end.right).toBeCloseTo(frames.target.right, 0);
  const leftProgress = (middle.left - start.left) / (end.left - start.left);
  const rightProgress = (middle.right - start.right) / (end.right - start.right);
  expect(movesRight ? rightProgress - leftProgress : leftProgress - rightProgress).toBeGreaterThan(
    0.05,
  );
}

test.use({ locale: 'en-US' });

test('mobile navigation hides the brand icon when space runs out and restores it on resize', async ({
  page,
}) => {
  await page.setViewportSize({ width: 414, height: 800 });
  await page.goto('/en/analyzer');
  const header = page.getByRole('banner');
  const icon = header.locator('img:visible');
  await expect(icon).toHaveCount(1);
  await page.setViewportSize({ width: 320, height: 800 });
  await expect(icon).toHaveCount(0);
  const nav = header.getByRole('navigation');
  const more = header.getByRole('button').last();
  await expect
    .poll(async () => {
      const [tabs, button] = await Promise.all([nav.boundingBox(), more.boundingBox()]);
      return tabs && button && Math.abs(tabs.y - button.y);
    })
    .toBeLessThan(1);
  await page.setViewportSize({ width: 414, height: 800 });
  await expect(icon).toHaveCount(1);
});

test('navigation keeps focus and hover when the initial page finishes loading', async ({
  page,
  isMobile,
}) => {
  const analyzer = Promise.withResolvers<void>();
  await page.route(
    '**/{src/features/syntax-analyzer/pages/syntax-analyzer.tsx*,assets/syntax-analyzer-*.js}',
    async (route) => {
      await analyzer.promise;
      await route.continue();
    },
  );
  await page.goto('/en/analyzer', { waitUntil: 'commit' });
  const editor = page.getByRole('navigation').getByRole('link', { name: 'Editor' });
  await editor.focus();
  await expect(page.getByRole('heading', { level: 1 })).toBeHidden();
  const initialColor = await editor.evaluate((tab) => getComputedStyle(tab).color);
  if (!isMobile) {
    await editor.hover();
    await expect(editor).not.toHaveCSS('color', initialColor);
    await waitForAnimations(editor);
  }
  const color = await editor.evaluate((tab) => getComputedStyle(tab).color);

  analyzer.resolve();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(editor).toBeFocused();
  if (!isMobile) {
    expect(color).not.toBe(initialColor);
    await expect(editor).toHaveCSS('color', color);
    await expect(editor).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(editor.getByText('Editor')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});

test('navigation and sentence tabs stretch toward their destination', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/analyzer');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const editor = nav.getByRole('link', { name: 'Editor' });
  const sentences = nav.getByRole('link', { name: 'Analyze' });
  await expect(sentences).toHaveAttribute('aria-current', 'page');
  expectElasticMotion(await switchTab(editor), true);
  await expect(page).toHaveURL(/\/en\/editor\/sample\//);
  const structure = page.getByRole('region', { name: 'Sentence structure' });
  await expect(structure.getByText('Global', { exact: true })).toBeVisible();

  const drawer = page.getByRole('dialog', { name: 'Sentence list' });
  if (isMobile) {
    await page.getByRole('button', { name: 'Sentence list', exact: true }).tap();
    await expect(drawer).toBeVisible();
    await waitForAnimations(drawer);
  }
  const tabs = page.getByRole('tablist', { name: 'Sentence list' });
  const samples = tabs.getByRole('tab', { name: 'Sample sentences' });
  const saved = tabs.getByRole('tab', { name: 'My sentences' });
  await expect(samples).toHaveAttribute('aria-selected', 'true');
  expectElasticMotion(await switchTab(saved), false);
  expectElasticMotion(await switchTab(samples), true);
  if (isMobile) {
    await drawer.getByRole('button', { name: 'Close', exact: true }).tap();
    await expect(drawer).toBeHidden();
  }
  expectElasticMotion(await switchTab(sentences), false);
});

test('reduced motion moves both indicators directly to the selected tab', async ({ page }) => {
  await page.goto('/en/analyzer');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const editor = nav.getByRole('link', { name: 'Editor' });
  const tabs = page.getByRole('tablist', { name: 'Sentence list' });
  await expect(tabs.getByRole('tab', { name: 'Sample sentences' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  for (const tab of [tabs.getByRole('tab', { name: 'My sentences' }), editor]) {
    const frames = await switchTab(tab);
    expect(frames.animated).toBe(false);
    expect(frames.start.left).toBeCloseTo(frames.target.left, 0);
    expect(frames.start.right).toBeCloseTo(frames.target.right, 0);
  }
});

test('explanation underline follows the selected tab in both motion modes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('syntax-analyzer-language', 'ko'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/editor/sample/1');
  const region = page.getByRole('region', { name: '구문 문장' });
  await region.getByRole('button', { name: '해설', exact: true }).click();
  const words = region.getByRole('tab', { name: /단어/ });
  const phrases = region.getByRole('tab', { name: /표현/ });
  const grammar = region.getByRole('tab', { name: /문법/ });
  await expect(words).toHaveAttribute('aria-selected', 'true');
  expectElasticMotion(await switchTab(phrases), true);
  expectElasticMotion(await switchTab(grammar), true);
  expectElasticMotion(await switchTab(words), false);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frames = await switchTab(grammar);
  expect(frames.animated).toBe(false);
  expect(frames.start.left).toBeCloseTo(frames.target.left, 0);
  expect(frames.start.right).toBeCloseTo(frames.target.right, 0);
});
