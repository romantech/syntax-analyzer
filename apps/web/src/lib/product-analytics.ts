import type { AxiosError } from 'axios';
import type { Metric } from 'web-vitals';
import i18n, { getActiveLanguage } from '@/i18n';
import { resolvePostHogHost } from './posthog-host';
import { finishScrollTracking, startScrollTracking, stopScrollTracking } from './scroll-depth';
import { redactPageUrl } from './vercel-analytics';
import { type ExceptionInput, exceptionProperties } from './web-exception';

const mock = import.meta.env.MODE === 'mock';
const token = mock ? 'phc_mock' : import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
const resolvedHost = mock
  ? {
      apiHost: `${location.origin}/api/mock-posthog`,
      customApiHost: `${location.origin}/api/mock-posthog`,
    }
  : resolvePostHogHost(import.meta.env.VITE_POSTHOG_HOST, location.hostname);
// The privacy notice covers only the EU ingestion host and first-party EU managed proxy hosts.
export const analyticsEnabled =
  (mock || (import.meta.env.PROD && Boolean(resolvedHost) && /^phc_[a-zA-Z0-9_-]+$/.test(token))) &&
  typeof crypto.randomUUID === 'function';
const endpoint = mock ? '/api/mock-analytics' : `${resolvedHost?.apiHost}/i/v1/analytics/events`;
const replayHost = resolvedHost?.apiHost ?? '';
const customApiHost = resolvedHost?.customApiHost;
const sharingKey = mock ? 'mock-analytics-consent' : 'syntax-analyzer-analytics-eu-v2';

interface Session {
  grant: string;
  id: string;
  sessionId: string;
  page?: { pathname: string; url: string; start: number; sessionId: string };
}

let session: Session | undefined;
let vitalsStarted = false;
let storageFailed = false;
let recorder: typeof import('./session-replay') | undefined;
const listeners = new Set<() => void>();

const SHARING_BANNER_DELAY_MS = 5000;

type SharingBannerState =
  | { status: 'idle' }
  | { status: 'pending'; analysisId: string; path: string }
  | { status: 'scheduled'; path: string; timer: number }
  | { status: 'visible' };

let sharingBanner: SharingBannerState = { status: 'idle' };

function storedGrant() {
  if (!analyticsEnabled || storageFailed) return null;
  try {
    const grant = localStorage.getItem(sharingKey);
    if (grant === null) {
      // Earlier builds removed the app preference on opt-out, but the SDK kept its denial.
      return localStorage.getItem(`__ph_opt_in_out_${token}`) === '0' ? null : undefined;
    }
    if (grant === 'off') return null;
    // Previous explicit choices remain valid. Regional defaults were never stored.
    return /^(stats|replay):(?:transfer-v1:)?[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      grant,
    )
      ? grant
      : null;
  } catch {
    return null;
  }
}

export function hasStatisticsConsent() {
  return Boolean(storedGrant());
}

export function canOfferStatistics() {
  return analyticsEnabled && !storageFailed && !hasStatisticsConsent();
}

function needsSharingChoice() {
  return storedGrant() === undefined;
}

function resetSharingBanner() {
  if (sharingBanner.status === 'scheduled') {
    window.clearTimeout(sharingBanner.timer);
  }
  sharingBanner = { status: 'idle' };
}

export function cancelPendingOrScheduledSharingBanner() {
  if (sharingBanner.status === 'visible' || sharingBanner.status === 'idle') return;
  resetSharingBanner();
}

export function shouldShowSharingBanner() {
  return sharingBanner.status === 'visible' && needsSharingChoice();
}

export function prepareSharingBanner(analysisId: string, path: string) {
  if (!needsSharingChoice() || sharingBanner.status === 'visible') return;
  resetSharingBanner();
  sharingBanner = { status: 'pending', analysisId, path };
}

export function cancelPendingSharingBanner(analysisId: string) {
  if (sharingBanner.status === 'pending' && sharingBanner.analysisId === analysisId) {
    sharingBanner = { status: 'idle' };
  }
}

export function scheduleSharingBanner(analysisId: string, path: string) {
  if (
    sharingBanner.status !== 'pending' ||
    sharingBanner.analysisId !== analysisId ||
    sharingBanner.path !== path
  ) {
    return;
  }
  if (!needsSharingChoice()) {
    sharingBanner = { status: 'idle' };
    return;
  }
  const timer = window.setTimeout(() => {
    if (sharingBanner.status !== 'scheduled' || sharingBanner.timer !== timer) return;
    if (!needsSharingChoice()) {
      sharingBanner = { status: 'idle' };
      return;
    }
    sharingBanner = { status: 'visible' };
    for (const listener of listeners) listener();
  }, SHARING_BANNER_DELAY_MS);
  sharingBanner = { status: 'scheduled', path, timer };
}

export function syncSharingBannerRoute(pathname: string, navigationIdle: boolean) {
  if (sharingBanner.status === 'scheduled') {
    if (pathname !== sharingBanner.path) cancelPendingOrScheduledSharingBanner();
    return;
  }
  if (sharingBanner.status === 'pending' && navigationIdle && pathname !== sharingBanner.path) {
    sharingBanner = { status: 'idle' };
  }
}

export function subscribeToSharing(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export type Sharing = 'off' | 'stats' | 'replay';

function sharingFromGrant(grant: string | null | undefined): Sharing {
  return grant?.startsWith('replay:') ? 'replay' : grant ? 'stats' : 'off';
}

export function readSharing() {
  return sharingFromGrant(storedGrant());
}

function uuidV7(now: number) {
  const time = now.toString(16).padStart(12, '0');
  return `${time.slice(0, 8)}-${time.slice(8)}-7${crypto.randomUUID().slice(15)}`;
}

function currentSession() {
  const grant = storedGrant();
  if (!grant) {
    if (session) stopScrollTracking();
    session = undefined;
  } else if (session?.grant !== grant) {
    if (session) stopScrollTracking();
    session = { grant, id: crypto.randomUUID(), sessionId: uuidV7(Date.now()) };
  }
  return session;
}

function startWebVitals(id: string, sessionId: string, url: string) {
  // Observers span the document. Never attach buffered measurements to a new grant.
  if (vitalsStarted) return;
  vitalsStarted = true;
  void import('web-vitals')
    .then(({ onCLS, onFCP, onINP, onLCP }) => {
      if (currentSession()?.id !== id) return;
      const report = ({ name, value, rating, navigationURL }: Metric) => {
        if (currentSession()?.id !== id || !Number.isFinite(value) || value < 0) return;
        const page = redactPageUrl({ url: navigationURL || url });
        if (!page) return;
        send(id, sessionId, '$web_vitals', {
          $current_url: page.url,
          $pathname: new URL(page.url).pathname,
          $host: location.host,
          [`$web_vitals_${name}_value`]: value,
          [`$web_vitals_${name}_event`]: { name, value, rating },
        });
      };
      onCLS(report);
      onFCP(report);
      onINP(report);
      onLCP(report);
    })
    .catch(() => {
      // Performance reporting is optional.
    });
}

function syncReplay() {
  const active = currentSession();
  if (!active?.grant.startsWith('replay:')) {
    recorder?.stop();
    return;
  }
  void import('./session-replay')
    .then((module) => {
      if (active !== currentSession()) return;
      recorder = module;
      module.start(
        token,
        replayHost,
        active.id,
        active.sessionId,
        () => active === currentSession(),
        mock,
      );
    })
    .catch(() => {
      // Replay is optional even when a browser blocks the recorder.
    });
}

function syncSharing() {
  syncPage();
  syncReplay();
  if (!needsSharingChoice()) resetSharingBanner();
  for (const listener of listeners) listener();
}

function updateSharing(previous: string | null, next: string | null) {
  // Toggling replay alone keeps the current visit. Never bridge a withdrawal or a missed storage event.
  if (session?.grant === previous && next && next === storedGrant()) {
    session = { ...session, grant: next };
  }
  syncSharing();
}

const reported = new WeakSet<object>();

export function trackException(
  error: unknown,
  handled: boolean,
  options?: Omit<ExceptionInput, 'error' | 'handled'>,
) {
  try {
    const active = currentSession();
    if (!active) return;
    const isObject = typeof error === 'object' && error !== null;
    if (isObject && reported.has(error)) return;
    const properties = exceptionProperties({ error, handled, ...options });
    if (!properties || active !== currentSession()) return;
    if (isObject) reported.add(error);
    send(active.id, recorder?.sessionId() ?? active.sessionId, '$exception', properties);
  } catch {
    // A throwing error getter or a blocked request must not trigger another exception.
  }
}

if (analyticsEnabled) {
  window.addEventListener('error', (event) =>
    trackException(event.error, false, {
      mechanism: 'onerror',
      message: event.message,
      location: { filename: event.filename, lineno: event.lineno, colno: event.colno },
    }),
  );
  window.addEventListener('unhandledrejection', (event) =>
    trackException(event.reason, false, { mechanism: 'onunhandledrejection' }),
  );
  window.addEventListener('storage', (event) => {
    if (event.key === sharingKey) updateSharing(event.oldValue, event.newValue);
    if (event.key === null) syncSharing();
  });
  window.addEventListener('pageshow', syncSharing);
  window.addEventListener('pagehide', () => {
    cancelPendingOrScheduledSharingBanner();
    const active = currentSession();
    if (active) leavePage(active);
  });
  syncSharing();
}

export function requiresTransferConsent(current: Sharing, choice: Sharing) {
  return choice !== 'off' && (current === 'off' || (choice === 'replay' && current === 'stats'));
}

export function setSharing(choice: Sharing, transferAgreed: boolean) {
  const previous = storedGrant() ?? null;
  const current = sharingFromGrant(previous);
  if (choice !== 'off' && current === choice) return true;
  if (requiresTransferConsent(current, choice) && !transferAgreed) return false;
  // Narrowing a legacy grant must not create a record of separate transfer consent.
  const version = transferAgreed || previous?.includes(':transfer-v1:') ? 'transfer-v1:' : '';
  const next = choice === 'off' ? 'off' : `${choice}:${version}${crypto.randomUUID()}`;
  try {
    localStorage.setItem(sharingKey, next);
    storageFailed = false;
  } catch {
    storageFailed = true;
  }
  updateSharing(previous, next);
  return !storageFailed;
}

function send(id: string, sessionId: string, event: string, properties: Record<string, unknown>) {
  const now = new Date();
  const timestamp = now.toISOString();
  void fetch(endpoint, {
    keepalive: event === '$pageleave' || event === '$web_vitals',
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PostHog-Sdk-Info': 'syntax-analyzer/1.0.0',
      'PostHog-Request-Id': crypto.randomUUID(),
      'PostHog-Attempt': '1',
      'PostHog-Request-Timestamp': timestamp,
    },
    body: JSON.stringify({
      created_at: timestamp,
      batch: [
        {
          event,
          uuid: uuidV7(now.getTime()),
          timestamp,
          distinct_id: id,
          session_id: sessionId,
          options: { process_person_profile: false },
          properties: customApiHost
            ? { $lib_custom_api_host: customApiHost, ...properties }
            : properties,
        },
      ],
    }),
  }).catch(() => {});
}

function leavePage(active: Session) {
  const page = active.page;
  if (!page) return;
  active.page = undefined;
  const scroll = finishScrollTracking();
  const $pathname = new URL(page.url).pathname;
  send(active.id, page.sessionId, '$pageleave', {
    $current_url: page.url,
    $pathname,
    $host: location.host,
    $prev_pageview_pathname: $pathname,
    $prev_pageview_duration: (performance.now() - page.start) / 1000,
    ...scroll,
  });
}

export function syncPage() {
  const active = currentSession();
  if (!active || active.page?.pathname === location.pathname) return;
  leavePage(active);
  const page = redactPageUrl({ url: location.href });
  if (!page) return;

  const sessionId = recorder?.sessionId() ?? active.sessionId;
  active.page = { pathname: location.pathname, url: page.url, start: performance.now(), sessionId };
  startScrollTracking();
  const referrer = document.referrer && new URL(document.referrer);
  const tablet = /iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent);
  send(active.id, sessionId, '$pageview', {
    $current_url: page.url,
    $pathname: new URL(page.url).pathname,
    $host: location.host,
    $device_type: tablet
      ? 'Tablet'
      : /Mobile|iPhone/i.test(navigator.userAgent)
        ? 'Mobile'
        : 'Desktop',
    $referring_domain:
      referrer && referrer.hostname !== location.hostname ? referrer.hostname : undefined,
  });
  startWebVitals(active.id, sessionId, page.url);
}

const outcomes = {
  saved: 'analysis_saved',
  'storage-error': 'analysis_save_failed',
  skipped: 'analysis_skipped',
  missing: 'analysis_skipped',
  conflict: 'analysis_skipped',
  invalid_response: 'analysis_request_failed',
} as const;

function failureReason(error: AxiosError) {
  if (!error.response) return error.request ? 'network' : 'other';
  const { status } = error.response;
  if (status >= 400 && status < 500) return '4xx';
  if (status >= 500 && status < 600) return '5xx';
  return 'other';
}

export function trackAnalysis(surface: 'analyzer' | 'editor') {
  const active = currentSession();
  if (!active) return;
  const sessionId = recorder?.sessionId() ?? active.sessionId;
  const language = getActiveLanguage(i18n);
  const start = performance.now();

  send(active.id, sessionId, 'analysis_requested', { surface, language });
  let finished = false;
  return (outcome: keyof typeof outcomes | AxiosError, end = performance.now()) => {
    if (finished || active !== currentSession()) return;
    finished = true;
    const ms = end - start;
    const latency = ms < 3000 ? '<3s' : ms < 10000 ? '3–<10s' : ms < 30000 ? '10–<30s' : '≥30s';
    const event = typeof outcome === 'string' ? outcomes[outcome] : 'analysis_request_failed';
    const reason =
      typeof outcome !== 'string'
        ? failureReason(outcome)
        : outcome === 'invalid_response'
          ? outcome
          : undefined;
    send(active.id, sessionId, event, { surface, language, latency, reason });
  };
}
