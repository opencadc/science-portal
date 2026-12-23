import type { PortalErrorDescription } from '@/lib/api/describe-error';

export interface SessionQuotaWidgetProps {
  /** Active interactive sessions counting toward the Skaha quota. Undefined when never loaded. */
  count?: number;
  /** Max interactive sessions. Defaults to MAX_INTERACTIVE_SESSIONS. */
  max?: number;
  isLoading?: boolean;
  isFetching?: boolean;
  /** Failed load. With `count` present, that count is shown as out of date. */
  error?: PortalErrorDescription;
  /** Adds "Try again" to the error notice. */
  onRetry?: () => void;
  onRefresh?: () => void;
}
