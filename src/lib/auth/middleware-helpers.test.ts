import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { isOidcPublicPath, portalHomeUrl } from './middleware-helpers';
import { isOIDCAuth } from '@/lib/config/auth-config';

describe('portalHomeUrl', () => {
  it('keeps basePath when redirecting home', () => {
    const req = new NextRequest('https://www.canfar.net/science-portal/sessions/abc/events?x=1#h', {
      nextConfig: { basePath: '/science-portal' },
    });
    expect(req.nextUrl.pathname).toBe('/sessions/abc/events');

    const home = new URL(portalHomeUrl(req.nextUrl).href);
    expect(home.origin).toBe('https://www.canfar.net');
    expect(home.pathname.replace(/\/$/, '')).toBe('/science-portal');
    expect(home.search).toBe('');
  });

  it('goes to the root when there is no basePath', () => {
    const req = new NextRequest('http://localhost:3000/sessions/abc/logs');
    expect(portalHomeUrl(req.nextUrl).href).toBe('http://localhost:3000/');
  });
});

describe('isOidcPublicPath', () => {
  it.each([
    ['/', true],
    ['/oidc-callback', true],
    ['/api/health/ready', true],
    ['/api/healthcheck', false],
    ['/sessions/abc/events', false],
    ['/api/sessions', false],
  ])('%s → %s', (path, expected) => {
    expect(isOidcPublicPath(path)).toBe(expected);
  });
});

describe('auth mode used by middleware', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('treats NEXT_PUBLIC_USE_CANFAR=true alone as CANFAR (no OIDC gating)', () => {
    vi.stubEnv('NEXT_USE_CANFAR', '');
    vi.stubEnv('NEXT_PUBLIC_USE_CANFAR', 'true');
    expect(isOIDCAuth()).toBe(false);
  });

  it('treats NEXT_USE_CANFAR=true as CANFAR', () => {
    vi.stubEnv('NEXT_USE_CANFAR', 'true');
    vi.stubEnv('NEXT_PUBLIC_USE_CANFAR', '');
    expect(isOIDCAuth()).toBe(false);
  });

  it('is OIDC when neither flag is true', () => {
    vi.stubEnv('NEXT_USE_CANFAR', 'false');
    vi.stubEnv('NEXT_PUBLIC_USE_CANFAR', 'false');
    expect(isOIDCAuth()).toBe(true);
  });
});
