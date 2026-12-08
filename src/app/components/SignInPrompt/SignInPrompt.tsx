import { SignInPromptImpl } from '@/app/implementation/signInPrompt';
import type { SignInPromptProps } from '@/app/types/SignInPromptProps';

/**
 * "Sign in to continue" view with a working Sign in button for the current
 * auth mode (CANFAR login modal or OIDC redirect).
 */
export const SignInPrompt = (props: SignInPromptProps) => {
  return <SignInPromptImpl {...props} />;
};
