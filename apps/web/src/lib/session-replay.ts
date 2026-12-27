import { SessionReplayExtensions } from 'posthog-js/dist/extension-bundles';
import posthog from 'posthog-js/dist/module.slim.no-external';
import 'posthog-js/dist/lazy-recorder';

import { POSTHOG_EU_UI_HOST } from './posthog-host';
import { redactPageUrl } from './vercel-analytics';

const MASKED_ATTRIBUTES = new Set([
  'action',
  'alt',
  'aria-description',
  'aria-label',
  'aria-roledescription',
  'aria-valuetext',
  'formaction',
  'title',
]);

function redactHref(value: string) {
  try {
    const url = new URL(value, location.href);
    if (url.origin !== location.origin) return value;
    const redacted = redactPageUrl({ url: url.href });
    return redacted ? new URL(redacted.url).pathname : '';
  } catch {
    return '';
  }
}

function maskReplayAttribute(name: string, value: string, element?: Element) {
  const lower = name.toLowerCase();
  if (MASKED_ATTRIBUTES.has(lower)) return '';
  if (lower === 'href') {
    const tag = element?.tagName.toUpperCase();
    if (!tag || tag === 'A' || tag === 'AREA') return redactHref(value);
  }
  return value;
}

let currentId: string | undefined;
let allowed = () => false;

export function stop() {
  if (!currentId) return;
  allowed = () => false;
  currentId = undefined;
  posthog.opt_out_capturing();
}

export function sessionId() {
  return currentId && allowed() ? posthog.get_session_id() : undefined;
}

export function start(
  token: string,
  host: string,
  id: string,
  sessionID: string,
  isEnabled: () => boolean,
  mock: boolean,
) {
  allowed = isEnabled;
  if (currentId === id) return;
  currentId = id;
  const bootstrap = { distinctID: id, isIdentifiedID: false, sessionID };
  if (posthog.__loaded) {
    posthog.reset({ resetDeviceID: true, bootstrap });
    posthog.opt_in_capturing({ captureEventName: false });
    return;
  }
  posthog.init(token, {
    api_host: host,
    ui_host: POSTHOG_EU_UI_HOST,
    defaults: '2026-08-30',
    extensionClasses: SessionReplayExtensions,
    bootstrap,
    persistence: 'memory',
    person_profiles: 'never',
    // A queued batch can otherwise flush on pagehide after sharing is disabled.
    request_batching: false,
    disable_external_dependency_loading: true,
    advanced_disable_feature_flags: true,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    // product-analytics sends Web Vitals even when replay is disabled.
    capture_performance: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    enable_recording_console_log: false,
    disable_compression: mock,
    opt_out_useragent_filter: mock,
    before_send: (event) => (event?.event === '$snapshot' && allowed() ? event : null),
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask]',
      maskAllElementAttributes: false,
      maskAttributeFn: maskReplayAttribute,
      blockSelector: 'input[type=file], iframe, canvas, video',
      captureCanvas: { recordCanvas: false },
      captureJsonLd: false,
      recordHeaders: false,
      recordBody: false,
      compress_events: !mock,
      maskCapturedNetworkRequestFn: (request) => {
        const page = redactPageUrl({ url: location.href });
        return page ? { ...request, name: page.url } : null;
      },
    },
  });
  if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing({ captureEventName: false });
}
