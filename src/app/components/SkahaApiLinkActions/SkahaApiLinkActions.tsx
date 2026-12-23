import { SkahaApiLinkActionsImpl } from '@/app/implementation/skahaApiLinkActions';
import type { SkahaApiLinkActionsProps } from '@/app/types/SkahaApiLinkActionsProps';

/**
 * Header buttons that open or copy a session's events or logs URL.
 * CANFAR copies the Skaha URL; OIDC copies the portal API URL.
 *
 * @example
 * ```tsx
 * <SkahaApiLinkActions sessionId="abc123" logView="logs" />
 * ```
 */
export const SkahaApiLinkActions = (props: SkahaApiLinkActionsProps) => {
  return <SkahaApiLinkActionsImpl {...props} />;
};
