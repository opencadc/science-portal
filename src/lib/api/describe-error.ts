import { PortalApiError } from '@/lib/api/http-error';

export type PortalErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'rate-limited'
  | 'timeout'
  | 'unavailable'
  | 'network'
  | 'invalid-response'
  | 'unknown';

export type PortalErrorDescription = {
  kind: PortalErrorKind;
  /** What went wrong, in portal wording. */
  title: string;
  /** What the user can do about it. */
  advice: string;
  /** Sanitized upstream line and/or HTTP status, for support requests. */
  detail?: string;
};

type DescribeOptions = {
  /** What could not be loaded, mid-sentence: `home storage`, `sessions`. */
  subject: string;
  /** Replaces the generic 404 wording when the caller knows what is missing. */
  notFound?: { title: string; advice: string };
};

/** Browsers report an unreachable server as a TypeError; the wording differs per engine. */
const NETWORK_ERROR = /failed to fetch|load failed|networkerror|network error|fetch failed/i;

export function portalErrorKind(error: unknown): PortalErrorKind {
  if (error instanceof PortalApiError) {
    const { status } = error;
    if (status === 401) return 'unauthorized';
    if (status === 403) return 'forbidden';
    if (status === 404 || status === 410) return 'not-found';
    if (status === 408 || status === 504) return 'timeout';
    if (status === 429) return 'rate-limited';
    if (status >= 500) return 'unavailable';
    return 'unknown';
  }
  if (error instanceof TypeError && NETWORK_ERROR.test(error.message)) return 'network';
  // `response.json()` on a 200 that is not JSON, e.g. a proxy login page.
  if (error instanceof SyntaxError) return 'invalid-response';
  return 'unknown';
}

/** Turn a failed query into text a widget can show. Undefined when there is no error. */
export function describePortalError(
  error: unknown,
  { subject, notFound }: DescribeOptions,
): PortalErrorDescription | undefined {
  if (!error) return undefined;
  const kind = portalErrorKind(error);
  return { kind, ...wording(kind, subject, notFound), detail: errorDetail(error) };
}

function wording(
  kind: PortalErrorKind,
  subject: string,
  notFound: DescribeOptions['notFound'],
): { title: string; advice: string } {
  switch (kind) {
    case 'unauthorized':
      return {
        // Other services may still accept the login, so signing out is not the first step.
        title: `The ${subject} service did not accept your sign-in`,
        advice:
          'Try again in a few minutes. If this continues, sign out and back in, or contact support.',
      };
    case 'forbidden':
      return {
        title: `No permission to view ${subject}`,
        advice: 'Contact support if you should have access.',
      };
    case 'not-found':
      return (
        notFound ?? {
          title: `Could not find ${subject}`,
          advice: 'Contact support if this continues.',
        }
      );
    case 'rate-limited':
      return {
        title: `Too many requests for ${subject}`,
        advice: 'Wait a minute, then try again.',
      };
    case 'timeout':
      return {
        title: `Loading ${subject} took too long`,
        advice: 'The service may be busy. Try again shortly.',
      };
    case 'unavailable':
      return {
        title: `The service for ${subject} is not working right now`,
        advice: 'Try again shortly. Contact support if this continues.',
      };
    case 'network':
      return {
        title: 'Could not reach the portal',
        advice: 'Check your network or VPN connection, then try again.',
      };
    case 'invalid-response':
      return {
        title: `Received an unreadable response for ${subject}`,
        advice: 'Reload the page. Contact support if this continues.',
      };
    case 'unknown':
      return {
        title: `Could not load ${subject}`,
        advice: 'Try again. Contact support if this continues.',
      };
  }
}

function errorDetail(error: unknown): string | undefined {
  if (!(error instanceof PortalApiError)) return undefined;
  return error.detail ? `${error.detail} (HTTP ${error.status})` : `HTTP ${error.status}`;
}
