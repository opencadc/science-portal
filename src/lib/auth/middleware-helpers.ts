/**
 * Pure helpers for `middleware.ts`, split out so they can be unit-tested without
 * NextAuth. `pathname` values here exclude `basePath` (Next strips it).
 */

import type { NextRequest } from 'next/server';

type NextURL = NextRequest['nextUrl'];

const OIDC_PUBLIC_PREFIXES = [
  '/oidc-callback',
  '/api/public-config',
  '/api/health',
  '/api/metrics',
];

export function isOidcPublicPath(pathname: string): boolean {
  if (pathname === '/') return true;
  return OIDC_PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * The portal home URL for a redirect. Clones the request's `NextURL` so `basePath`
 * is kept; `new URL('/', req.nextUrl)` would resolve to the host root instead.
 */
export function portalHomeUrl(nextUrl: NextURL): NextURL {
  const home = nextUrl.clone();
  home.pathname = '/';
  home.search = '';
  home.hash = '';
  return home;
}
