'use client';

import { useCallback, useRef } from 'react';
import { useOIDCLogin } from '@/lib/hooks/useAuth';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import { useAuthModalActions, useOidcLoginPending } from '@/lib/stores';

/**
 * Start sign-in for the current auth mode.
 * - CANFAR: opens the login modal (mounted by the app bar in `PortalLayout`).
 * - OIDC: starts the IdP redirect; `isPending` stays true until it settles.
 */
export function useSignIn(): { signIn: () => void; isPending: boolean } {
  const { useCanfar } = usePublicRuntimeConfig();
  const isOIDCMode = !useCanfar;

  const { openLogin, setOidcLoginPending } = useAuthModalActions();
  const isPending = useOidcLoginPending();
  const { login: oidcLogin } = useOIDCLogin();
  const inFlightRef = useRef(false);

  const signIn = useCallback(() => {
    if (!isOIDCMode) {
      openLogin('manual');
      return;
    }
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setOidcLoginPending(true);
    void oidcLogin()
      .catch((error: unknown) => {
        console.error('OIDC sign-in failed:', error);
      })
      .finally(() => {
        inFlightRef.current = false;
        setOidcLoginPending(false);
      });
  }, [isOIDCMode, oidcLogin, openLogin, setOidcLoginPending]);

  return { signIn, isPending };
}
