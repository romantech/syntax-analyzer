export interface ScrollMeasurements {
  scrollY: number;
  clientHeight: number;
  scrollHeight: number;
}

export interface ScrollState {
  maxScrollY: number;
  maxScrollHeight: number;
  maxContentY: number;
  maxContentHeight: number;
}

export interface ScrollDepthProperties {
  $prev_pageview_max_scroll_percentage: number;
  $prev_pageview_max_content_percentage: number;
}

export function updateScrollState(
  previous: ScrollState | undefined,
  sample: ScrollMeasurements,
): ScrollState | undefined {
  if (
    !Number.isFinite(sample.scrollY) ||
    !Number.isFinite(sample.clientHeight) ||
    !Number.isFinite(sample.scrollHeight) ||
    sample.clientHeight <= 0 ||
    sample.scrollHeight <= 0
  ) {
    return previous;
  }

  const scrollY = Math.max(0, sample.scrollY);
  const scrollableHeight = Math.max(0, sample.scrollHeight - sample.clientHeight);
  const contentY = scrollY + sample.clientHeight;
  const contentHeight = sample.scrollHeight;

  return {
    maxScrollY: Math.max(scrollY, previous?.maxScrollY ?? 0),
    maxScrollHeight: Math.max(scrollableHeight, previous?.maxScrollHeight ?? 0),
    maxContentY: Math.max(contentY, previous?.maxContentY ?? 0),
    maxContentHeight: Math.max(contentHeight, previous?.maxContentHeight ?? 0),
  };
}

function clampPercentage(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function scrollDepthProperties(
  state: ScrollState | undefined,
): ScrollDepthProperties | undefined {
  if (!state || state.maxContentHeight <= 0) return undefined;

  const maxScrollHeight = Math.ceil(state.maxScrollHeight);
  const maxScrollY = Math.ceil(state.maxScrollY);
  const maxContentHeight = Math.ceil(state.maxContentHeight);
  const maxContentY = Math.ceil(state.maxContentY);

  return {
    $prev_pageview_max_scroll_percentage:
      maxScrollHeight > 1 ? clampPercentage(maxScrollY / maxScrollHeight) : 1,
    $prev_pageview_max_content_percentage:
      maxContentHeight > 1 ? clampPercentage(maxContentY / maxContentHeight) : 1,
  };
}

let registeredRoot: HTMLElement | null = null;
let tracking = false;
let trackedElement: Element | null = null;
let state: ScrollState | undefined;
let provisional = true;
let frameId: number | undefined;
let resizeObserver: ResizeObserver | undefined;

function activeScrollElement(): Element | null {
  if (registeredRoot?.isConnected) return registeredRoot;
  return typeof document !== 'undefined' ? document.documentElement : null;
}

function readMeasurements(element: Element): ScrollMeasurements {
  if (element === document.documentElement) {
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    return {
      scrollY,
      clientHeight: document.documentElement.clientHeight,
      scrollHeight: document.documentElement.scrollHeight,
    };
  }
  return {
    scrollY: element.scrollTop,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
  };
}

function matchesScrollTarget(target: EventTarget | null, element: Element) {
  if (element === document.documentElement) {
    return (
      target === document ||
      target === window ||
      target === document.documentElement ||
      target === document.body
    );
  }
  return target === element;
}

function cancelScheduledMeasure() {
  if (frameId === undefined) return;
  cancelAnimationFrame(frameId);
  frameId = undefined;
}

function scheduleMeasure() {
  cancelScheduledMeasure();
  frameId = requestAnimationFrame(() => {
    frameId = undefined;
    measure(false);
  });
}

function observeElement(element: Element) {
  if (typeof ResizeObserver === 'undefined') return;
  resizeObserver ??= new ResizeObserver(() => measure(false));
  resizeObserver.disconnect();
  resizeObserver.observe(element);
  if (element === document.documentElement) {
    if (document.body) resizeObserver.observe(document.body);
    return;
  }
  for (const child of element.children) resizeObserver.observe(child);
}

function measure(fromScrollEvent: boolean) {
  if (!tracking) return;
  const element = activeScrollElement();
  if (!element) return;

  if (trackedElement !== element) {
    trackedElement = element;
    state = undefined;
    provisional = true;
    observeElement(element);
  }

  const sample = readMeasurements(element);
  if (sample.clientHeight <= 0 || sample.scrollHeight <= 0) return;

  if (provisional && state && sample.scrollHeight !== state.maxContentHeight) {
    state = undefined;
  }
  if (fromScrollEvent) provisional = false;

  state = updateScrollState(state, sample);
}

function onScroll(event: Event) {
  if (!tracking) return;
  const element = activeScrollElement();
  if (!element || !matchesScrollTarget(event.target, element)) return;
  measure(true);
}

function onResize() {
  measure(false);
}

export function registerScrollRoot(element: HTMLElement) {
  registeredRoot = element;
  if (tracking) {
    if (trackedElement && trackedElement !== element) {
      trackedElement = null;
      state = undefined;
      provisional = true;
    }
    measure(false);
  }
  return () => {
    if (registeredRoot !== element) return;
    registeredRoot = null;
    if (tracking && trackedElement === element) {
      trackedElement = null;
      state = undefined;
      provisional = true;
      resizeObserver?.disconnect();
      scheduleMeasure();
    }
  };
}

export function startScrollTracking() {
  stopScrollTracking();
  tracking = true;
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('scrollend', onScroll, { capture: true, passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  scheduleMeasure();
}

export function stopScrollTracking() {
  cancelScheduledMeasure();
  if (tracking) {
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('scrollend', onScroll, true);
    window.removeEventListener('resize', onResize);
  }
  resizeObserver?.disconnect();
  tracking = false;
  trackedElement = null;
  state = undefined;
  provisional = true;
}

export function finishScrollTracking(): ScrollDepthProperties | undefined {
  if (!tracking) return undefined;
  measure(false);
  const properties = scrollDepthProperties(state);
  stopScrollTracking();
  return properties;
}
