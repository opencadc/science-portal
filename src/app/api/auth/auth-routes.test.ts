import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The OIDC branch of forwardAuthHeader imports NextAuth; keep it out of these tests.
vi.mock('@/auth', () => ({ auth: vi.fn(async () => null), handlers: {} }));

const LOGIN_API = 'https://cadc-west-01.canfar.net/ac';
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv('NEXT_USE_CANFAR', '');
  vi.stubEnv('NEXT_PUBLIC_USE_CANFAR', 'true'); // only the public flag: must still be CANFAR
  vi.stubEnv('LOGIN_API', LOGIN_API);
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ username: 'alice', granted: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function req(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

describe('forwardAuthHeader', () => {
  it('uses the CANFAR branch when only NEXT_PUBLIC_USE_CANFAR=true', async () => {
    const { forwardAuthHeader } = await import('@/app/api/lib/api-utils');
    const headers = await forwardAuthHeader(
      req('/api/sessions', { authorization: 'Bearer t', cookie: 'CADC_SSO=x' }),
    );
    expect(headers).toEqual({ Authorization: 'Bearer t', Cookie: 'CADC_SSO=x' });
  });
});

describe('GET /api/auth/user/[username]', () => {
  const params = (username: string) => ({ params: Promise.resolve({ username }) });

  it('returns 401 without credentials and does not call upstream', async () => {
    const { GET } = await import('./user/[username]/route');
    const res = await GET(req('/api/auth/user/alice'), params('alice'));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards caller credentials and encodes the username', async () => {
    const { GET } = await import('./user/[username]/route');
    const res = await GET(req('/api/auth/user/x', { authorization: 'Bearer t' }), params('../bob'));
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${LOGIN_API}/users/..%2Fbob`);
    expect(init.headers).toMatchObject({ Authorization: 'Bearer t' });
  });
});

describe('GET /api/auth/permissions', () => {
  const qs = '?username=alice&resource=ivo%3A%2F%2Fcadc.nrc.ca%2Fx&permission=read';

  it('returns 401 without credentials and does not call upstream', async () => {
    const { GET } = await import('./permissions/route');
    const res = await GET(req(`/api/auth/permissions${qs}`), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards caller credentials', async () => {
    const { GET } = await import('./permissions/route');
    const res = await GET(req(`/api/auth/permissions${qs}`, { cookie: 'CADC_SSO=x' }), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Cookie: 'CADC_SSO=x' });
  });
});

describe('GET /api/auth/status (CANFAR)', () => {
  it('reports signed out when upstream says 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));
    const { GET } = await import('./status/route');
    const res = await GET(req('/api/auth/status'), { params: Promise.resolve({}) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authenticated: false });
    expect(fetchMock.mock.calls[0][0]).toBe(`${LOGIN_API}/whoami`);
  });
});
