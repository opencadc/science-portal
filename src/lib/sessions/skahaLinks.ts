import { CANFAR_DOMAIN_SUFFIX } from '@/lib/config/site-config';

export type SessionLogView = 'events' | 'logs';

/**
 * True when `hostname` is `canfar.net` or one of its subdomains. The access
 * service only sets `CADC_SSO` for `.canfar.net` hosts, so a post-login
 * hand-off from anywhere else (localhost, other domains) cannot help.
 */
export function isCanfarHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === CANFAR_DOMAIN_SUFFIX || host.endsWith(`.${CANFAR_DOMAIN_SUFFIX}`);
}

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/** Direct Skaha URL for a session's plain-text events or logs. */
export function buildSkahaSessionViewUrl(
  skahaBaseUrl: string,
  sessionId: string,
  view: SessionLogView,
): string | null {
  if (!skahaBaseUrl || !sessionId) return null;
  return `${trimTrailingSlashes(skahaBaseUrl)}/v1/session/${encodeURIComponent(sessionId)}?view=${view}`;
}

/**
 * True when `targetURL` points at a session resource on the configured Skaha host.
 * Keeps the SSO hand-off route from becoming an open redirect.
 */
export function isSkahaSessionUrl(targetURL: string, skahaBaseUrl: string): boolean {
  if (!skahaBaseUrl) return false;
  let target: URL;
  let base: URL;
  try {
    target = new URL(targetURL);
    base = new URL(trimTrailingSlashes(skahaBaseUrl));
  } catch {
    return false;
  }
  return (
    target.protocol === 'https:' &&
    target.origin === base.origin &&
    target.pathname.startsWith(`${base.pathname.replace(/\/+$/, '')}/v1/session/`)
  );
}

/** True when `targetURL` is on exactly `origin` (e.g. the browser's `Origin` request header). */
export function isUrlOnOrigin(targetURL: string, origin: string | null): boolean {
  if (!origin) return false;
  try {
    return new URL(targetURL).origin === new URL(origin).origin;
  } catch {
    return false;
  }
}

/**
 * Resolve the relative URL returned by `POST /access/sso` against the access service.
 * Returns null if the result would leave the access service's origin.
 */
export function resolveAccessSsoUrl(accessBaseUrl: string, responseBody: string): string | null {
  const relative = responseBody.trim();
  if (!relative) return null;
  try {
    const base = new URL(`${trimTrailingSlashes(accessBaseUrl)}/`);
    const resolved = new URL(relative, base);
    return resolved.origin === base.origin ? resolved.toString() : null;
  } catch {
    return null;
  }
}
