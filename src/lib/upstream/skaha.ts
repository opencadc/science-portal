/**
 * Skaha upstream URL builders for BFF route handlers.
 *
 * Next.js decodes dynamic route params (`%2F` → `/`), so a raw `id` must never be
 * interpolated into an upstream path: `../../x` would escape `/v1/session/`.
 * Always build Skaha URLs through these helpers.
 */

export type SkahaSessionView = 'events' | 'logs';

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/** `{base}/v1/session/{id}[?view=…]` with `id` encoded as a single path segment. */
export function skahaSessionUrl(
  skahaBaseUrl: string,
  sessionId: string,
  view?: SkahaSessionView,
): string {
  const url = `${trimTrailingSlashes(skahaBaseUrl)}/v1/session/${encodeURIComponent(sessionId)}`;
  return view ? `${url}?view=${view}` : url;
}
