import type { SessionLogView } from '@/lib/sessions/skahaLinks';

/**
 * Props for the SkahaApiLinkActions component
 */
export interface SkahaApiLinkActionsProps {
  /**
   * Session whose Skaha events/logs URL is offered
   */
  sessionId: string;

  /**
   * Which Skaha plain-text view the buttons point at
   */
  logView: SessionLogView;
}
