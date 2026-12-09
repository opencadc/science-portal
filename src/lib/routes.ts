/**
 * In-app route registry (ADR 0002).
 *
 * Every portal path is defined here. Paths do NOT include `basePath`:
 * `next/link` and `useRouter` add it. Parameters are encoded here, so callers
 * never call `encodeURIComponent` themselves.
 *
 * Return types are Next's typed `Route`s (`typedRoutes: true`), so a path that
 * doesn't match a real page fails `next build` / `tsc`.
 *
 * Use `absolutePath(basePath, …)` only where Next does not add `basePath`
 * (plain `<a target="_blank">`, `window.open`, copied URLs).
 */

import type { Route } from 'next';
import type { SessionLogView } from '@/lib/sessions/skahaLinks';

const seg = encodeURIComponent;

/**
 * Next's typed `Route` only accepts dynamic segments that are compile-time
 * literals, so paths with runtime ids are cast to `Route`. To keep those casts
 * honest, list each dynamic page here: the global `PageProps<P>` only compiles
 * while page `P` exists, so renaming or deleting a page breaks the build.
 */
export type DynamicPages = PageProps<'/sessions/[id]/events'> | PageProps<'/sessions/[id]/logs'>;

export const routes = {
  home: (): Route => '/',
  sessionEvents: (id: string) => `/sessions/${seg(id)}/events` as Route,
  sessionLogs: (id: string) => `/sessions/${seg(id)}/logs` as Route,
  sessionLog: (id: string, view: SessionLogView): Route =>
    view === 'logs' ? routes.sessionLogs(id) : routes.sessionEvents(id),
} as const;

/** True for a same-app path (`/…`) as opposed to an absolute URL, `mailto:`, `#…`, or `//host`. */
export function isAppPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

/** Prefix an app path with `basePath` for links Next.js does not rewrite. */
export function absolutePath(basePath: string, path: string): string {
  return `${basePath.replace(/\/+$/, '')}${path}`;
}
