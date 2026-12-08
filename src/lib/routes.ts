/**
 * In-app route registry (ADR 0002).
 *
 * Every portal path is defined here. Paths do NOT include `basePath`:
 * `next/link` and `useRouter` add it. Parameters are encoded here, so callers
 * never call `encodeURIComponent` themselves.
 *
 * Use `absolutePath(basePath, …)` only where Next does not add `basePath`
 * (plain `<a target="_blank">`, `window.open`, copied URLs).
 */

import type { SessionLogView } from '@/lib/sessions/skahaLinks';

const seg = encodeURIComponent;

export const routes = {
  home: () => '/',
  sessionEvents: (id: string) => `/sessions/${seg(id)}/events`,
  sessionLogs: (id: string) => `/sessions/${seg(id)}/logs`,
  sessionLog: (id: string, view: SessionLogView) => `/sessions/${seg(id)}/${view}`,
} as const;

/** True for a same-app path (`/…`) as opposed to an absolute URL, `mailto:`, `#…`, or `//host`. */
export function isAppPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

/** Prefix an app path with `basePath` for links Next.js does not rewrite. */
export function absolutePath(basePath: string, path: string): string {
  return `${basePath.replace(/\/+$/, '')}${path}`;
}
