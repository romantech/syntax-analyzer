export const POSTHOG_EU_INGESTION_HOST = 'https://eu.i.posthog.com';
export const POSTHOG_EU_UI_HOST = 'https://eu.posthog.com';

const SHARED_HOSTING_SUFFIXES = new Set([
  'vercel.app',
  'netlify.app',
  'pages.dev',
  'workers.dev',
  'github.io',
]);

export interface ResolvedPostHogHost {
  apiHost: string;
  customApiHost?: string;
}

function normalizeHostname(hostname: string) {
  return hostname.trim().toLowerCase().replace(/\.$/, '');
}

function isIpLiteral(hostname: string) {
  return hostname.includes(':') || /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname);
}

function siteDomainFor(appHostname: string) {
  const normalized = normalizeHostname(appHostname);
  if (!normalized || isIpLiteral(normalized)) return null;
  const labels = normalized.split('.');
  if (labels.length < 2 || labels.some((label) => !label)) return null;
  const site = labels.length === 2 ? normalized : labels.slice(1).join('.');
  if (SHARED_HOSTING_SUFFIXES.has(site)) return null;
  return site;
}

export function resolvePostHogHost(
  rawHost: string | undefined,
  pageHostname: string,
): ResolvedPostHogHost | null {
  const trimmed = rawHost?.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }

  const hostname = normalizeHostname(parsed.hostname);
  if (!hostname || parsed.hostname.endsWith('.') || isIpLiteral(hostname)) return null;

  if (hostname === 'eu.i.posthog.com') {
    return { apiHost: POSTHOG_EU_INGESTION_HOST };
  }

  // Reject any other PostHog domain (e.g. US ingestion or UI/asset hosts).
  if (hostname === 'posthog.com' || hostname.endsWith('.posthog.com')) {
    return null;
  }

  const appHostname = normalizeHostname(pageHostname);
  const siteDomain = siteDomainFor(appHostname);
  if (!siteDomain || hostname === appHostname || !hostname.endsWith(`.${siteDomain}`)) {
    return null;
  }

  const origin = `https://${hostname}`;
  return { apiHost: origin, customApiHost: origin };
}
