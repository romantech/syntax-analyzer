import type { AxiosError } from 'axios';
import type { Metric } from 'web-vitals';
import i18n, { getActiveLanguage } from '@/i18n';
import { redactPageUrl } from './vercel-analytics';
import { exceptionProperties } from './web-exception';

const mock = import.meta.env.DEV && import.meta.env.MODE === 'mock';
const token = mock ? 'phc_mock' : import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
const host = import.meta.env.VITE_POSTHOG_HOST;
// The privacy notice covers only the EU ingestion host.
export const analyticsEnabled =
  (mock ||
    (import.meta.env.PROD &&
      host === 'https://eu.i.posthog.com' &&
      /^phc_[a-zA-Z0-9_-]+$/.test(token))) &&
  typeof crypto.randomUUID === 'function';
const endpoint = mock ? '/api/mock-analytics' : `${host}/i/v1/analytics/events`;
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
let requiresConsent: boolean | undefined;
const listeners = new Set<() => void>();

const SHARING_BANNER_DELAY_MS = 5000;

type SharingBannerState =
  | { status: 'idle' }
  | { status: 'pending'; analysisId: string; path: string }
  | { status: 'scheduled'; path: string; timer: number }
  | { status: 'awaiting-policy'; path: string }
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
    return /^(stats|replay):[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      grant,
    )
      ? grant
      : null;
  } catch {
    return null;
  }
}

function readGrant() {
  const grant = storedGrant();
  // Only an explicit policy response can enable collection without a saved choice.
  return grant === undefined && requiresConsent === false ? 'replay:default' : grant;
}

export function hasStatisticsConsent() {
  return Boolean(storedGrant());
}

export function canOfferStatistics() {
  // An undecided visitor is either waiting for policy, seeing the banner or already sharing.
  return analyticsEnabled && !storageFailed && storedGrant() === null;
}

export function needsSharingChoice() {
  return requiresConsent === true && storedGrant() === undefined;
}

function canDelaySharingBanner() {
  return (
    analyticsEnabled && !storageFailed && storedGrant() === undefined && requiresConsent !== false
  );
}

function resetSharingBanner() {
  if (sharingBanner.status === 'scheduled') {
    window.clearTimeout(sharingBanner.timer);
  }
  sharingBanner = { status: 'idle' };
}

function cancelPendingOrScheduledBanner() {
  if (sharingBanner.status === 'visible' || sharingBanner.status === 'idle') return;
  resetSharingBanner();
}

function syncSharingBanner() {
  if (!canDelaySharingBanner()) {
    resetSharingBanner();
    return;
  }
  if (sharingBanner.status === 'awaiting-policy' && requiresConsent === true) {
    sharingBanner = { status: 'visible' };
  }
}

export function shouldShowSharingBanner() {
  return sharingBanner.status === 'visible' && needsSharingChoice();
}

export function prepareSharingBanner(analysisId: string, path: string) {
  if (!canDelaySharingBanner() || sharingBanner.status === 'visible') return;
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
  if (!canDelaySharingBanner()) {
    sharingBanner = { status: 'idle' };
    return;
  }
  const timer = window.setTimeout(() => {
    if (sharingBanner.status !== 'scheduled' || sharingBanner.timer !== timer) return;
    if (!canDelaySharingBanner()) {
      sharingBanner = { status: 'idle' };
      return;
    }
    if (requiresConsent === true) {
      sharingBanner = { status: 'visible' };
      for (const listener of listeners) listener();
      return;
    }
    sharingBanner = { status: 'awaiting-policy', path };
  }, SHARING_BANNER_DELAY_MS);
  sharingBanner = { status: 'scheduled', path, timer };
}

export function syncSharingBannerRoute(pathname: string, navigationIdle: boolean) {
  if (sharingBanner.status === 'scheduled' || sharingBanner.status === 'awaiting-policy') {
    if (pathname !== sharingBanner.path) cancelPendingOrScheduledBanner();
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

export function readSharing(): Sharing {
  const grant = readGrant();
  return grant?.startsWith('replay:') ? 'replay' : grant ? 'stats' : 'off';
}

function uuidV7(now: number) {
  const time = now.toString(16).padStart(12, '0');
  return `${time.slice(0, 8)}-${time.slice(8)}-7${crypto.randomUUID().slice(15)}`;
}

function currentSession() {
  const grant = readGrant();
  if (!grant) session = undefined;
  else if (session?.grant !== grant)
    session = { grant, id: crypto.randomUUID(), sessionId: uuidV7(Date.now()) };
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
        mock ? `${location.origin}/api/mock-posthog` : host,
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
  syncSharingBanner();
  for (const listener of listeners) listener();
}

function updateSharing(previous: string | null, next: string | null) {
  // Toggling replay alone keeps the current visit. Never bridge a withdrawal or a missed storage event.
  if (session?.grant === (previous ?? 'replay:default') && next && next === readGrant()) {
    session = { ...session, grant: next };
  }
  syncSharing();
}

async function loadPolicy() {
  try {
    const response = await fetch('/api/analytics-policy', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    });
    requiresConsent = !response.ok || (await response.json())?.requiresConsent !== false;
  } catch {
    requiresConsent = true;
  }
  syncSharing();
}

const reported = new WeakSet<object>();

export function trackException(error: unknown, handled: boolean) {
  try {
    const active = currentSession();
    if (!active) return;
    if (typeof error === 'object' && error !== null) {
      if (reported.has(error)) return;
      reported.add(error);
    }
    const properties = exceptionProperties(error, handled);
    if (active !== currentSession()) return;
    send(active.id, recorder?.sessionId() ?? active.sessionId, '$exception', properties);
  } catch {
    // A throwing error getter or a blocked request must not trigger another exception.
  }
}

if (analyticsEnabled) {
  window.addEventListener('error', (event) => trackException(event.error, false));
  window.addEventListener('unhandledrejection', (event) => trackException(event.reason, false));
  window.addEventListener('storage', (event) => {
    if (event.key === sharingKey) updateSharing(event.oldValue, event.newValue);
    if (event.key === null) syncSharing();
  });
  window.addEventListener('pageshow', syncSharing);
  window.addEventListener('pagehide', () => {
    cancelPendingOrScheduledBanner();
    const active = currentSession();
    if (active) leavePage(active);
  });
  if (storedGrant() === undefined) void loadPolicy();
  else syncSharing();
}

export function setSharing(choice: Sharing) {
  if (choice !== 'off' && storedGrant() && readSharing() === choice) return true;
  const previous = readGrant() ?? null;
  const next = choice === 'off' ? 'off' : `${choice}:${crypto.randomUUID()}`;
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
          properties,
        },
      ],
    }),
  }).catch(() => {});
}

function leavePage(active: Session) {
  const page = active.page;
  if (!page) return;
  active.page = undefined;
  const $pathname = new URL(page.url).pathname;
  send(active.id, page.sessionId, '$pageleave', {
    $current_url: page.url,
    $pathname,
    $host: location.host,
    $prev_pageview_pathname: $pathname,
    $prev_pageview_duration: (performance.now() - page.start) / 1000,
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
