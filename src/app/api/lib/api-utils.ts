/**
 * API Route Utilities
 *
 * Shared utilities for Next.js API routes including error handling,
 * response formatting, and request validation.
 */

import { NextRequest, NextResponse } from 'next/server';
import { clipUntrustedDetails } from '@/lib/api/http-error';
import { isOIDCAuth } from '@/lib/config/auth-config';
import { HTTP_STATUS, HTTP_STATUS_NAMES, API_TIMEOUTS } from './http-constants';
import {
  headersToRecord,
  isProductionLog,
  redactBodyText,
  redactHeaderRecord,
  redactSecrets,
} from './redact';

/**
 * Standard API error response
 */
export interface ApiError {
  error: string;
  message: string;
  status: number;
  details?: unknown;
}

/**
 * Creates a standardized error response
 */
export function errorResponse(
  message: string,
  status: number = HTTP_STATUS.INTERNAL_SERVER_ERROR,
  details?: unknown,
): NextResponse<ApiError> {
  return NextResponse.json(
    {
      error: getErrorName(status),
      message,
      status,
      details: clipUntrustedDetails(details),
    },
    { status },
  );
}

/**
 * Creates a standardized success response
 */
export function successResponse<T>(data: T, status: number = HTTP_STATUS.OK): NextResponse<T> {
  // Handle 204 No Content - must not have a body
  if (status === HTTP_STATUS.NO_CONTENT) {
    return new NextResponse(null, {
      status: HTTP_STATUS.NO_CONTENT,
    }) as NextResponse<T>;
  }
  return NextResponse.json(data, { status });
}

/**
 * Gets error name from status code
 */
function getErrorName(status: number): string {
  return HTTP_STATUS_NAMES[status] || 'Error';
}

/**
 * Validates HTTP method
 */
export function validateMethod(request: NextRequest, allowedMethods: string[]): boolean {
  return allowedMethods.includes(request.method);
}

/**
 * Extracts and validates JSON body from request
 */
export async function getRequestBody<T>(request: NextRequest): Promise<T> {
  try {
    return await request.json();
  } catch {
    throw new Error('Invalid JSON in request body');
  }
}

/**
 * Fetches from external API with error handling and logging
 */
export async function fetchExternalApi(
  url: string,
  options: RequestInit = {},
  timeout: number = API_TIMEOUTS.DEFAULT,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  const method = options.method || 'GET';
  if (!isProductionLog()) {
    console.info(`[upstream] ${method} ${url}`);
    const headers = headersToRecord(options.headers);
    if (Object.keys(headers).length > 0) {
      console.info('[upstream] headers', redactHeaderRecord(headers));
    }
    if (typeof options.body === 'string' && options.body.length > 0) {
      console.info('[upstream] body', redactBodyText(options.body));
    }
  }

  const startTime = Date.now();

  try {
    // Don't send credentials (cookies) in OIDC mode - only Bearer tokens
    const isOIDC = isOIDCAuth();

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      credentials: isOIDC ? 'omit' : 'include', // omit cookies in OIDC mode
    });

    clearTimeout(timeoutId);

    const duration = Date.now() - startTime;
    const line = `[upstream] ${method} ${url} -> ${response.status} ${duration}ms`;
    if (response.ok) console.info(line);
    else console.warn(line);

    if (!isProductionLog()) {
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        try {
          const payload = await response.clone().json();
          const summary = Array.isArray(payload)
            ? { count: payload.length, sample: redactSecrets(payload.slice(0, 1)) }
            : redactSecrets(payload);
          console.info('[upstream] json', summary);
        } catch {
          console.info('[upstream] json', '(unable to parse)');
        }
      }
    }

    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    const duration = Date.now() - startTime;

    const message = error instanceof Error ? error.message : String(error);
    console.error(`[upstream] ${method} ${url} failed after ${duration}ms: ${message}`);

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`External API timeout after ${timeout}ms`);
    }
    throw error;
  }
}

/**
 * Forwards the incoming `Cookie` header onto an outbound upstream request.
 * Used by CANFAR mode so the upstream (cadc-west-01.canfar.net) can verify the
 * `.canfar.net`-scoped `CADC_SSO` cookie.
 */
export function forwardCookies(clientRequest: NextRequest): HeadersInit {
  const cookieHeader = clientRequest.headers.get('cookie');
  return cookieHeader ? { Cookie: cookieHeader } : {};
}

/**
 * Build auth headers to forward to the upstream service.
 *
 * - OIDC mode: extracts the NextAuth session's access token and returns
 *   `Authorization: Bearer <jwt>`.
 * - CANFAR mode: returns both the client's `Authorization` header (if any —
 *   sessionStorage Bearer fallback used in local dev) **and** the client's
 *   `Cookie` header (the actual production SSO signal: `.canfar.net`-scoped
 *   `CADC_SSO`). Either one is sufficient for upstream to authenticate the
 *   caller; the cookie path is what unlocks single-sign-on across CANFAR apps.
 */
export async function forwardAuthHeader(clientRequest: NextRequest): Promise<HeadersInit> {
  if (isOIDCAuth()) {
    // In OIDC mode, get the JWT from NextAuth session (server-side)
    const { auth } = await import('@/auth');
    const session = await auth();

    // If the most recent refresh attempt failed, the access token in session is
    // stale; forwarding it would just cause upstream 401s. Send nothing and let
    // the client-side OIDCRefreshErrorRecovery sign the user out.
    if (session?.error === 'RefreshAccessTokenError') {
      return {};
    }

    if (session?.accessToken) {
      return { Authorization: `Bearer ${session.accessToken}` };
    }
    return {};
  }

  // CANFAR mode: forward both auth signals. Upstream will use whichever it
  // recognises. Cookie is the SSO path (Set-Cookie issued by the access
  // service on `.canfar.net`); Authorization is the sessionStorage fallback
  // still useful for local dev where `.canfar.net` cookies can't reach
  // localhost.
  const authHeader = clientRequest.headers.get('authorization');
  const cookieHeaders = forwardCookies(clientRequest);
  return {
    ...(authHeader ? { Authorization: authHeader } : {}),
    ...cookieHeaders,
  };
}

/**
 * Auth headers for an upstream call that must not run anonymously.
 * Returns `null` when the caller sent no credentials (route should answer 401).
 */
export async function requireUpstreamAuth(clientRequest: NextRequest): Promise<HeadersInit | null> {
  const headers = await forwardAuthHeader(clientRequest);
  return Object.keys(headers).length > 0 ? headers : null;
}

/** Standard 401 for a request without credentials. */
export function unauthorized(): NextResponse {
  return errorResponse('Authentication required', HTTP_STATUS.UNAUTHORIZED);
}

/**
 * Extracts Bearer token from Authorization header
 *
 * @returns The token string or null if not found
 */
export function getBearerToken(clientRequest: NextRequest): string | null {
  const authHeader = clientRequest.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.substring(7); // Remove 'Bearer ' prefix
}

/**
 * Copies cookies from external API response to client response
 */
export function copyCookies(
  externalResponse: Response,
  clientResponse: NextResponse,
): NextResponse {
  const setCookieHeaders = externalResponse.headers.get('set-cookie');
  if (setCookieHeaders) {
    clientResponse.headers.set('set-cookie', setCookieHeaders);
  }
  return clientResponse;
}

/**
 * Handles method not allowed
 */
export function methodNotAllowed(allowedMethods: string[]): NextResponse {
  return errorResponse(
    `Method not allowed. Allowed methods: ${allowedMethods.join(', ')}`,
    HTTP_STATUS.METHOD_NOT_ALLOWED,
  );
}

/**
 * Wraps API route handler with error handling
 */
export function withErrorHandling<TContext = { params: Promise<Record<string, string>> }>(
  handler: (request: NextRequest, context: TContext) => Promise<NextResponse>,
) {
  return async (request: NextRequest, context: TContext): Promise<NextResponse> => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error('API Route Error:', error);

      if (error instanceof Error) {
        // Handle specific error types
        if (error.message.includes('timeout')) {
          return errorResponse('Request timeout', HTTP_STATUS.GATEWAY_TIMEOUT, error.message);
        }
        if (error.message.includes('Invalid JSON')) {
          return errorResponse('Invalid request body', HTTP_STATUS.BAD_REQUEST, error.message);
        }
        return errorResponse(error.message, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }

      return errorResponse('An unexpected error occurred', HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  };
}
