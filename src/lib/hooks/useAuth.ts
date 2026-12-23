'use client';

/**
 * Unified Authentication Hooks
 *
 * Provides a consistent API for authentication that works with both:
 * - CANFAR custom auth (when NEXT_USE_CANFAR=true)
 * - OIDC via NextAuth (when NEXT_USE_CANFAR=false)
 */

import { useEffect } from 'react';
import { useSession, signIn as nextAuthSignIn, signOut as nextAuthSignOut } from 'next-auth/react';
import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import {
  login as canfarLogin,
  logout as canfarLogout,
  getAuthStatus as canfarGetAuthStatus,
  getUserDetails,
  checkPermission,
  getSsoHandoffUrl,
  type User,
  type LoginCredentials,
  type AuthStatus,
} from '@/lib/api/login';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import { isCanfarHost } from '@/lib/sessions/skahaLinks';

function useAuthBasePath(): string {
  const { basePath } = usePublicRuntimeConfig();
  return basePath || '/';
}

/**
 * Query keys for auth
 */
export const authKeys = {
  all: ['auth'] as const,
  status: () => [...authKeys.all, 'status'] as const,
  user: (username: string) => [...authKeys.all, 'user', username] as const,
  permission: (username: string, resource: string, permission: string) =>
    [...authKeys.all, 'permission', username, resource, permission] as const,
};

/**
 * Get current authentication status
 * Works with both CANFAR and OIDC auth
 */
export function useAuthStatus(options?: Omit<UseQueryOptions<AuthStatus>, 'queryKey' | 'queryFn'>) {
  const { data: session, status } = useSession();
  const { useCanfar: isCanfar } = usePublicRuntimeConfig();

  // For CANFAR mode, use existing auth status check
  const canfarAuthStatus = useQuery({
    queryKey: authKeys.status(),
    queryFn: () => canfarGetAuthStatus(),
    enabled: isCanfar,
    staleTime: 60000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 1,
    ...options,
  });

  // In OIDC mode, directly return NextAuth session state (no React Query).
  // `update()` sets status to 'loading' but keeps the session. Reporting that as
  // signed out would make useLogoutReset reload the page on every session check.
  if (!isCanfar) {
    const oidcAuthStatus: AuthStatus =
      status !== 'unauthenticated' && session?.user
        ? {
            authenticated: true,
            user: {
              username: session.user.username || session.user.email?.split('@')[0] || 'user',
              email: session.user.email || undefined,
              displayName: session.user.name || undefined,
              firstName: session.user.firstName || undefined,
              lastName: session.user.lastName || undefined,
            },
          }
        : { authenticated: false };

    // Return in React Query format for compatibility
    return {
      data: oidcAuthStatus,
      isLoading: status === 'loading' && !session,
      isError: false,
      error: null,
      refetch: () => Promise.resolve({ data: oidcAuthStatus }),
    } as ReturnType<typeof useQuery<AuthStatus>>;
  }

  return canfarAuthStatus;
}

/**
 * Get user details
 */
export function useUserDetails(
  username: string,
  options?: Omit<UseQueryOptions<User>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: authKeys.user(username),
    queryFn: () => getUserDetails(username),
    enabled: !!username,
    ...options,
  });
}

/**
 * Check user permission
 */
export function usePermission(
  username: string,
  resource: string,
  permission: 'read' | 'write' | 'execute',
  options?: Omit<UseQueryOptions<boolean>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: authKeys.permission(username, resource, permission),
    queryFn: () => checkPermission(username, resource, permission),
    enabled: !!username && !!resource,
    ...options,
  });
}

/**
 * Login mutation
 * Automatically uses the correct auth method based on environment
 */
export interface LoginResult {
  user: User;
  /**
   * CANFAR mode only: access-service URL that sets `CADC_SSO` and lands back on
   * the current page. The caller navigates to it after its own success handling.
   * `null` in OIDC mode, when the portal is not on a `canfar.net` host, or when
   * the hand-off could not be prepared.
   */
  ssoUrl: string | null;
}

export function useLogin(options?: UseMutationOptions<LoginResult, Error, LoginCredentials>) {
  const queryClient = useQueryClient();
  const { useCanfar: isCanfar } = usePublicRuntimeConfig();
  const callbackBase = useAuthBasePath();

  return useMutation({
    mutationFn: async (credentials: LoginCredentials): Promise<LoginResult> => {
      if (isCanfar) {
        // CANFAR auth
        const user = await canfarLogin(credentials);
        let ssoUrl: string | null = null;
        if (isCanfarHost(window.location.hostname)) {
          try {
            ssoUrl = await getSsoHandoffUrl(window.location.href);
          } catch (error) {
            // Login already succeeded with the Bearer token; SSO is a bonus.
            console.warn('CADC_SSO hand-off skipped:', error);
          }
        }
        return { user, ssoUrl };
      } else {
        // OIDC auth - redirect to NextAuth signin
        // Note: OIDC doesn't use username/password, but we'll trigger the flow
        await nextAuthSignIn('oidc', { callbackUrl: callbackBase });
        // Return a placeholder user as the actual auth happens via redirect
        return {
          user: { username: credentials.username } as User,
          ssoUrl: null,
        };
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.status() });
    },
    ...options,
  });
}

/**
 * Logout mutation
 * Automatically uses the correct auth method based on environment
 */
export function useLogout(options?: UseMutationOptions<void, Error, void>) {
  const queryClient = useQueryClient();
  const { useCanfar: isCanfar } = usePublicRuntimeConfig();
  const callbackBase = useAuthBasePath();

  return useMutation({
    mutationFn: async () => {
      if (isCanfar) {
        // CANFAR logout
        await canfarLogout();
      } else {
        const { clearAuth } = await import('@/lib/auth/token-storage');
        clearAuth();
        await nextAuthSignOut({ callbackUrl: callbackBase });
      }
    },
    onSuccess: () => {
      queryClient.clear();
    },
    ...options,
  });
}

/**
 * Hook to trigger OIDC login
 * Only works in OIDC mode
 */
export function useOIDCLogin() {
  const { useCanfar: isCanfar } = usePublicRuntimeConfig();
  const callbackBase = useAuthBasePath();

  return {
    login: async () => {
      if (!isCanfar) {
        try {
          await nextAuthSignIn('oidc', { callbackUrl: callbackBase });
        } catch (error) {
          console.error('Failed to initiate OIDC login:', error);
          throw error;
        }
      }
    },
    isOIDCMode: !isCanfar,
  };
}

/**
 * Sync auth mode from environment to localStorage on mount
 */
export function useAuthModeSync() {
  const { useCanfar } = usePublicRuntimeConfig();
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('AUTH_MODE', useCanfar ? 'CANFAR' : 'OIDC');
    }
  }, [useCanfar]);
}
