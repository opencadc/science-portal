import { SkahaApiLinkActionsImpl } from '@/app/implementation/skahaApiLinkActions';
import type { SkahaApiLinkActionsProps } from '@/app/types/SkahaApiLinkActionsProps';

/**
 * Header buttons that open or copy the direct Skaha URL for a session's events or logs.
 *
 * @example
 * ```tsx
 * <SkahaApiLinkActions sessionId="abc123" logView="logs" />
 * ```
 */
export const SkahaApiLinkActions = (props: SkahaApiLinkActionsProps) => {
  return <SkahaApiLinkActionsImpl {...props} />;
};
