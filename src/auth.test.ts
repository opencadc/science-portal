import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextAuthConfig } from 'next-auth';

let config: NextAuthConfig;
vi.mock('next-auth', () => ({
  default: (c: NextAuthConfig) => {
    config = c;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
  },
}));

const ISSUER = 'https://host.example/dex';
const DISCOVERY = `${ISSUER}/.well-known/openid-configuration`;
const HOUR = 60 * 60 * 1000;
const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Call the jwt callback; `force` sends the client's forced-refresh update. */
async function jwt(token: Record<string, unknown>, force = false) {
  const callback = config.callbacks!.jwt as unknown as (
    args: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
  return callback({ token, ...(force && { trigger: 'update', session: { forceRefresh: true } }) });
}

function mockIdp(
  tokenResponse: () => Response,
  discovery = () => json({ token_endpoint: `${ISSUER}/custom-token` }),
) {
  fetchMock.mockImplementation(async (url: string) =>
    url === DISCOVERY ? discovery() : tokenResponse(),
  );
}
const tokenCalls = () =>
  fetchMock.mock.calls.map(([url]) => url).filter((url) => url !== DISCOVERY);

const valid = () => ({
  accessToken: 'A',
  refreshToken: 'R1',
  accessTokenExpires: Date.now() + HOUR,
});
const renewed = () => json({ access_token: 'B', refresh_token: 'R2', expires_in: 3600 });

beforeEach(async () => {
  vi.stubEnv('NEXT_USE_CANFAR', 'false');
  vi.stubEnv('NEXT_PUBLIC_USE_CANFAR', 'false');
  vi.stubEnv('NEXT_OIDC_URI', ISSUER);
  vi.stubEnv('NEXT_OIDC_CLIENT_ID', 'client');
  vi.stubEnv('NEXT_OIDC_CALLBACK_URI', 'https://host.example/');
  vi.stubEnv('NEXT_OIDC_REDIRECT_URI', 'https://host.example/cb');
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  fetchMock.mockReset();
  vi.resetModules();
  await import('./auth');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('token endpoint', () => {
  it('uses the discovered endpoint and looks it up once', async () => {
    mockIdp(renewed);
    await jwt({ ...valid(), accessTokenExpires: 1 });
    await jwt({ ...valid(), accessTokenExpires: 1 });
    expect(tokenCalls()).toEqual([`${ISSUER}/custom-token`, `${ISSUER}/custom-token`]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('falls back to a path under the issuer when discovery fails', async () => {
    mockIdp(renewed, () => json({}, 503));
    expect(await jwt({ ...valid(), accessTokenExpires: 1 })).toMatchObject({ accessToken: 'B' });
    expect(tokenCalls()).toEqual([`${ISSUER}/token`]);
  });
});

describe('forced refresh', () => {
  it('leaves a valid token alone on ordinary session reads', async () => {
    expect(await jwt(valid())).toMatchObject({ accessToken: 'A' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renews an unexpired token once, then holds off', async () => {
    mockIdp(renewed);
    const first = await jwt(valid(), true);
    expect(first).toMatchObject({ accessToken: 'B', refreshToken: 'R2' });
    expect(await jwt(first, true)).toBe(first);
    expect(tokenCalls()).toHaveLength(1);
  });

  it('keeps the session when the IdP rejects an early refresh, and does not ask again at once', async () => {
    mockIdp(() => json({ error: 'invalid_grant' }, 400));
    const token = await jwt(valid(), true);
    expect(token).toMatchObject({ accessToken: 'A', refreshToken: 'R1' });
    expect(token.error).toBeUndefined();
    await jwt(token, true);
    expect(tokenCalls()).toHaveLength(1);
  });

  it('ends the session when the IdP rejects the refresh of an expired token', async () => {
    mockIdp(() => json({ error: 'invalid_grant' }, 400));
    const token = await jwt({ ...valid(), accessTokenExpires: 1 }, true);
    expect(token.error).toBe('RefreshAccessTokenError');
    expect(token.accessToken).toBeUndefined();
  });

  it('keeps the current token when the IdP is down or there is no refresh token', async () => {
    mockIdp(() => json({}, 503));
    expect(await jwt(valid(), true)).toMatchObject({ accessToken: 'A', refreshToken: 'R1' });
    const noRefresh = { ...valid(), refreshToken: undefined };
    expect(await jwt(noRefresh, true)).toBe(noRefresh);
  });
});
