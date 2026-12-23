'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SessionProvider, getSession, useSession, signOut } from 'next-auth/react';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import { authApiBasePathFromAppBasePath } from '@/lib/config/auth-base-path';
import { clearAuth } from '@/lib/auth/token-storage';
import {
  FORCE_REFRESH_UPDATE,
  createUnauthorizedRecovery,
  wrapFetchWithUnauthorizedHandler,
} from '@/lib/auth/unauthorized-recovery';

/** Poll session below access-token lifetime so useSession picks up refreshed tokens (seconds per next-auth). */
const SESSION_REFETCH_INTERVAL_SECONDS = 5 * 60;

/**
 * When OIDC refresh fails, NextAuth sets session.error; sign out so the user can re-authenticate.
 */
function OIDCRefreshErrorRecovery() {
  const { data: session, status } = useSession();
  const { useCanfar: isCanfar, basePath } = usePublicRuntimeConfig();

  useEffect(() => {
    if (isCanfar || status !== 'authenticated') {
      return;
    }
    if (session?.error !== 'RefreshAccessTokenError') {
      return;
    }
    clearAuth();
    const callbackUrl = basePath && basePath !== '' ? basePath : '/';
    void signOut({ callbackUrl });
  }, [isCanfar, status, session?.error, basePath]);

  return null;
}

/**
 * Reacts to portal API 401s instead of waiting for the next session poll (up to
 * 5 minutes): renews the access token once, then reloads the queries that failed.
 * If it cannot be renewed, the failed panel keeps its error and the user stays
 * signed in; only an expired login leads to OIDCRefreshErrorRecovery.
 */
function OIDCFetch401Listener() {
  const { data: session, update } = useSession();
  const { useCanfar: isCanfar } = usePublicRuntimeConfig();
  const queryClient = useQueryClient();
  const latestRef = useRef({ accessToken: session?.accessToken, update });

  useEffect(() => {
    latestRef.current = { accessToken: session?.accessToken, update };
  }, [session?.accessToken, update]);

  useEffect(() => {
    if (isCanfar || typeof window === 'undefined') return;

    const recover = createUnauthorizedRecovery({
      getAccessToken: () => latestRef.current.accessToken,
      refreshSession: () => latestRef.current.update(FORCE_REFRESH_UPDATE),
      isSessionGone: async () => (await getSession()) === null,
      onTokenRenewed: () => {
        void queryClient.refetchQueries({
          type: 'active',
          predicate: (query) => query.state.status === 'error',
        });
      },
      // The reloaded page finds no session and shows the sign-in prompt.
      onSessionGone: () => window.location.reload(),
    });

    const original = window.fetch;
    window.fetch = wrapFetchWithUnauthorizedHandler(original, (settled) => void recover(settled));
    return () => {
      window.fetch = original;
    };
  }, [isCanfar, queryClient]);

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { basePath } = usePublicRuntimeConfig();
  const authBasePath = authApiBasePathFromAppBasePath(basePath);

  return (
    <SessionProvider basePath={authBasePath} refetchInterval={SESSION_REFETCH_INTERVAL_SECONDS}>
      <OIDCRefreshErrorRecovery />
      <OIDCFetch401Listener />
      {children}
    </SessionProvider>
  );
}
