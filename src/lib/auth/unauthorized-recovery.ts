/**
 * Client-side recovery from portal API 401s in OIDC mode.
 *
 * A session can look valid while upstreams reject its access token, e.g. after
 * the IdP is redeployed with new signing keys. Each rejected token is renewed
 * at most once. A service that also rejects the renewed token keeps its error;
 * it must not sign the user out or start a refresh loop.
 */

/** `useSession().update()` payload that asks the `jwt` callback for a new access token. */
export const FORCE_REFRESH_UPDATE = { forceRefresh: true } as const;

/** Longest wait for running requests before renewing the token. */
const SETTLE_TIMEOUT_MS = 5000;

interface RecoverySession {
  accessToken?: string;
  error?: string;
}

interface UnauthorizedRecoveryOptions {
  getAccessToken: () => string | undefined;
  /** Force a token refresh; resolves to nothing when no session came back. */
  refreshSession: () => Promise<RecoverySession | null | undefined>;
  /** Independent check that the login is really gone, not just a failed refresh call. */
  isSessionGone: () => Promise<boolean>;
  onTokenRenewed: () => void;
  onSessionGone: () => void;
}

export function createUnauthorizedRecovery(options: UnauthorizedRecoveryOptions) {
  let running = false;
  let attemptedToken: string | undefined;

  return async function recover(settled: Promise<unknown> = Promise.resolve()): Promise<void> {
    const rejectedToken = options.getAccessToken();
    if (running || (rejectedToken && rejectedToken === attemptedToken)) return;

    running = true;
    attemptedToken = rejectedToken;
    try {
      await settled;
      const session = await options.refreshSession();
      if (!session) {
        attemptedToken = undefined;
        if (await options.isSessionGone()) options.onSessionGone();
        return;
      }
      // With `session.error` set, OIDCRefreshErrorRecovery signs the user out.
      if (!session.error && session.accessToken && session.accessToken !== rejectedToken) {
        options.onTokenRenewed();
      }
    } catch (error) {
      attemptedToken = undefined;
      console.error('Session recovery failed:', error);
    } finally {
      running = false;
    }
  };
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

/** Portal API calls, except `/api/auth/*`, which recovery itself uses. */
function isRecoverableUrl(url: string): boolean {
  return url.includes('/api/') && !url.includes('/api/auth/');
}

/**
 * Wrap `fetch` to report portal API 401s.
 *
 * `onUnauthorized` receives a promise that settles once the other running portal
 * requests have responded. The middleware re-sends the session cookie on each
 * response, so a request that started before a refresh could otherwise put the
 * old tokens back.
 */
export function wrapFetchWithUnauthorizedHandler(
  original: typeof fetch,
  onUnauthorized: (settled: Promise<unknown>) => void,
): typeof fetch {
  const pending = new Set<Promise<Response>>();

  return async function patchedFetch(this: unknown, input, init) {
    const request = original.call(this as typeof globalThis, input, init);
    if (!isRecoverableUrl(requestUrl(input))) return request;

    pending.add(request);
    let response: Response;
    try {
      response = await request;
    } finally {
      pending.delete(request);
    }

    if (response.status === 401) {
      const timeout = new Promise((resolve) => setTimeout(resolve, SETTLE_TIMEOUT_MS));
      onUnauthorized(Promise.race([Promise.allSettled([...pending]), timeout]));
    }
    return response;
  };
}
