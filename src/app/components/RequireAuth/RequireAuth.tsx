'use client';

import { SignInPrompt } from '@/app/components/SignInPrompt/SignInPrompt';
import { useAuthStatus } from '@/lib/hooks/useAuth';

export interface RequireAuthProps {
  /** Shown under "Sign in to continue" when signed out. */
  description: string;
  children: React.ReactNode;
}

/**
 * Render `children` only for a signed-in user; otherwise a sign-in prompt.
 *
 * While the auth check is in flight `children` stay mounted, so pages can show
 * their own loading state instead of flashing the prompt.
 */
export function RequireAuth({ description, children }: RequireAuthProps) {
  const { data: authStatus, isLoading } = useAuthStatus();
  const isSignedOut = !isLoading && !(authStatus?.authenticated ?? false);

  if (isSignedOut) {
    return <SignInPrompt size="section" description={description} />;
  }
  return <>{children}</>;
}
