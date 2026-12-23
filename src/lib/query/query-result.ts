/**
 * Shared React Query helpers for dashboard widgets.
 * Only transient failures are retried; empty vs error is the caller's job.
 */

import { portalErrorKind } from '@/lib/api/describe-error';
import { PortalApiError } from '@/lib/api/http-error';

export function queryErrorMessage(error: unknown): string | undefined {
  if (error instanceof Error) {
    const message = error.message.trim();
    return message || undefined;
  }
  return undefined;
}

export function joinQueryErrors(errors: unknown[]): string | undefined {
  const unique = [
    ...new Set(
      errors.map(queryErrorMessage).filter((message): message is string => Boolean(message)),
    ),
  ];
  return unique.length > 0 ? unique.join(' · ') : undefined;
}

const MAX_RETRIES = 3;
/** A timed-out request already took up to 30 s, so repeat it only once. */
const MAX_TIMEOUT_RETRIES = 1;

/**
 * Retry only failures that may clear up on their own: network errors, 429, 5xx
 * and (once) timeouts. Other 4xx, such as 401, 403 or 404, fail straight away.
 */
export function retryTransientFailure(failureCount: number, error: unknown): boolean {
  if (error instanceof PortalApiError) {
    switch (portalErrorKind(error)) {
      case 'timeout':
        return failureCount < MAX_TIMEOUT_RETRIES;
      case 'rate-limited':
      case 'unavailable':
        return !isAuthFailureText(error.message) && failureCount < MAX_RETRIES;
      default:
        return false;
    }
  }
  const message = error instanceof Error ? error.message : String(error);
  return !isAuthFailureText(message) && failureCount < MAX_RETRIES;
}

/** Java services sometimes report an auth failure under another status. */
function isAuthFailureText(message: string): boolean {
  return /\b401\b|\b403\b|NotAuthenticated|PermissionDenied|AccessControlException/.test(message);
}
