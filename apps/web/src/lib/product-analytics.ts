import type { AxiosError } from 'axios';
import i18n, { getActiveLanguage } from '@/i18n';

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
let session: { grant: string; id: string } | undefined;
let storageFailed = false;
let recorder: typeof import('./session-replay') | undefined;
let requiresConsent: boolean | undefined;
const listeners = new Set<() => void>();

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

export function needsSharingChoice() {
  return requiresConsent === true && storedGrant() === undefined;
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

function currentSession() {
  const grant = readGrant();
  if (!grant) session = undefined;
  else if (session?.grant !== grant) session = { grant, id: crypto.randomUUID() };
  return session;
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
        () => active === currentSession(),
        mock,
      );
    })
    .catch(() => {
      // Replay is optional even when a browser blocks the recorder.
    });
}

function syncSharing() {
  syncReplay();
  for (const listener of listeners) listener();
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

if (analyticsEnabled) {
  window.addEventListener('storage', (event) => {
    if (event.key === sharingKey || event.key === null) syncSharing();
  });
  window.addEventListener('pageshow', syncSharing);
  if (storedGrant() === undefined) void loadPolicy();
  else syncSharing();
}

export function setSharing(choice: Sharing) {
  if (choice !== 'off' && storedGrant() && readSharing() === choice) return true;
  try {
    // A new grant invalidates pending requests in every tab, even after a quick re-opt-in.
    localStorage.setItem(sharingKey, choice === 'off' ? 'off' : `${choice}:${crypto.randomUUID()}`);
    storageFailed = false;
  } catch {
    storageFailed = true;
  }
  syncSharing();
  return !storageFailed;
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
  const sessionId = recorder?.sessionId();
  const language = getActiveLanguage(i18n);
  const start = performance.now();

  async function send(event: string, latency?: string, reason?: string) {
    const now = new Date();
    const timestamp = now.toISOString();
    // Capture v1 recommends UUIDv7. Retain the random tail and variant from randomUUID.
    const time = now.getTime().toString(16).padStart(12, '0');
    const uuid = `${time.slice(0, 8)}-${time.slice(8)}-7${crypto.randomUUID().slice(15)}`;
    await fetch(endpoint, {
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
            uuid,
            timestamp,
            distinct_id: active?.id,
            session_id: sessionId,
            options: { process_person_profile: false },
            properties: { surface, language, latency, reason },
          },
        ],
      }),
    });
  }

  // Collector errors must not interrupt analysis, local saves, or navigation.
  void send('analysis_requested').catch(() => {});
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
    void send(event, latency, reason).catch(() => {});
  };
}
