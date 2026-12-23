import { describe, expect, it, vi } from 'vitest';
import {
  createUnauthorizedRecovery,
  wrapFetchWithUnauthorizedHandler,
} from './unauthorized-recovery';

function setup(
  refresh: (token: string) => Promise<{ accessToken?: string; error?: string } | null>,
) {
  const state = { token: 'A' };
  const spies = {
    refreshSession: vi.fn(async () => {
      const session = await refresh(state.token);
      if (session?.accessToken) state.token = session.accessToken;
      return session;
    }),
    isSessionGone: vi.fn(async () => true),
    onTokenRenewed: vi.fn(),
    onSessionGone: vi.fn(),
  };
  return {
    state,
    ...spies,
    recover: createUnauthorizedRecovery({ getAccessToken: () => state.token, ...spies }),
  };
}

describe('createUnauthorizedRecovery', () => {
  it('renews once for a burst of 401s, then reloads failed queries', async () => {
    const t = setup(async () => ({ accessToken: 'B' }));
    await Promise.all([t.recover(), t.recover(), t.recover()]);
    expect(t.refreshSession).toHaveBeenCalledTimes(1);
    expect(t.onTokenRenewed).toHaveBeenCalledTimes(1);
  });

  it('stops when a service also rejects the renewed token', async () => {
    // The server cooldown returns B unchanged on the second request.
    const t = setup(async () => ({ accessToken: 'B' }));
    for (let i = 0; i < 5; i += 1) await t.recover();
    expect(t.refreshSession).toHaveBeenCalledTimes(2);
    expect(t.onTokenRenewed).toHaveBeenCalledTimes(1);
    expect(t.onSessionGone).not.toHaveBeenCalled();
  });

  it('does nothing more when one service answers 401 and the token cannot be renewed', async () => {
    const t = setup(async (token) => ({ accessToken: token }));
    for (let i = 0; i < 3; i += 1) await t.recover();
    expect(t.refreshSession).toHaveBeenCalledTimes(1);
    expect(t.onTokenRenewed).not.toHaveBeenCalled();
    expect(t.onSessionGone).not.toHaveBeenCalled();
  });

  it('leaves sign-out to the refresh-error handler', async () => {
    const t = setup(async () => ({ error: 'RefreshAccessTokenError' }));
    await t.recover();
    expect(t.onTokenRenewed).not.toHaveBeenCalled();
    expect(t.onSessionGone).not.toHaveBeenCalled();
  });

  it('reports a missing session only when a second check agrees', async () => {
    const t = setup(async () => null);
    t.isSessionGone.mockResolvedValueOnce(false);
    await t.recover();
    expect(t.onSessionGone).not.toHaveBeenCalled();
    await t.recover();
    expect(t.onSessionGone).toHaveBeenCalledTimes(1);
  });
});

describe('wrapFetchWithUnauthorizedHandler', () => {
  it('reports only portal API 401s outside /api/auth', async () => {
    const handler = vi.fn();
    const status = (url: string) => (url.includes('ok') ? 200 : 401);
    const wrapped = wrapFetchWithUnauthorizedHandler(
      vi.fn(async (input) => new Response('', { status: status(String(input)) })),
      handler,
    );
    await wrapped('/science-portal/api/ok');
    await wrapped('/science-portal/api/auth/session');
    await wrapped('/elsewhere');
    expect(handler).not.toHaveBeenCalled();
    expect((await wrapped('/science-portal/api/sessions')).status).toBe(401);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('settles only after other running portal requests respond', async () => {
    let finishSlow: (r: Response) => void = () => {};
    const slow = new Promise<Response>((resolve) => (finishSlow = resolve));
    let settled: Promise<unknown> = Promise.resolve();
    const wrapped = wrapFetchWithUnauthorizedHandler(
      vi.fn((input) =>
        String(input).includes('slow') ? slow : Promise.resolve(new Response('', { status: 401 })),
      ),
      (s) => (settled = s),
    );
    const slowCall = wrapped('/api/slow');
    await wrapped('/api/sessions');
    const done = vi.fn();
    void settled.then(done);
    await new Promise((r) => setTimeout(r, 0));
    expect(done).not.toHaveBeenCalled();
    finishSlow(new Response(''));
    await slowCall;
    await settled;
    expect(done).toHaveBeenCalled();
  });
});
