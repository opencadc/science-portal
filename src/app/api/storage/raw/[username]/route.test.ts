import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/app/api/lib/api-utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/api/lib/api-utils')>()),
  forwardAuthHeader: async () => ({}),
}));

import { GET } from './route';

function call() {
  return GET(new NextRequest('http://localhost/api/storage/raw/admin'), {
    params: Promise.resolve({ username: 'admin' }),
  });
}

describe('GET /api/storage/raw/[username]', () => {
  beforeEach(() => {
    vi.stubEnv('SERVICE_STORAGE_API', 'http://upstream.test/nodes/home/');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('passes an upstream 404 and its message through', async () => {
    vi.stubGlobal('fetch', async () => new Response('NodeNotFound: vos://x/home/admin', { status: 404 }));
    const response = await call();
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ details: 'NodeNotFound: vos://x/home/admin' });
  });

  it('reports 502 when a 200 is not a VOSpace node', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Sign in</html>'));
    expect((await call()).status).toBe(502);
  });
});
