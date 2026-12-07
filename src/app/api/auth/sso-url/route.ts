/**
 * SSO Hand-off URL Route (CANFAR mode only)
 *
 * POST /api/auth/sso-url { targetURL }
 *
 * Exchanges the caller's CANFAR token for the access service's SSO URL.
 * `targetURL` must be a Skaha session URL ("Open in Skaha") or a page on the
 * caller's own origin (post-login hand-off).
 * The browser must navigate to the returned URL itself: each 303 hop sets
 * `CADC_SSO` for that host's domain and the final hop lands on `targetURL`.
 * Following those redirects here would keep the cookies on the server.
 */

import { NextRequest } from 'next/server';
import {
  withErrorHandling,
  validateMethod,
  methodNotAllowed,
  errorResponse,
  successResponse,
  fetchExternalApi,
  getBearerToken,
} from '@/app/api/lib/api-utils';
import { API_TIMEOUTS, HTTP_STATUS } from '@/app/api/lib/http-constants';
import { serverApiConfig } from '@/app/api/lib/server-config';
import { createLogger } from '@/app/api/lib/logger';
import { isCanfarAuth } from '@/lib/config/auth-config';
import { isSkahaSessionUrl, isUrlOnOrigin, resolveAccessSsoUrl } from '@/lib/sessions/skahaLinks';

export interface SsoUrlRequest {
  targetURL: string;
}

export interface SsoUrlResponse {
  url: string;
}

export const POST = withErrorHandling(async (request: NextRequest) => {
  const logger = createLogger('/api/auth/sso-url', 'POST');
  logger.logRequest(request);

  if (!validateMethod(request, ['POST'])) {
    return methodNotAllowed(['POST']);
  }

  if (!isCanfarAuth()) {
    return errorResponse('SSO hand-off is only available in CANFAR mode', HTTP_STATUS.NOT_FOUND);
  }

  const token = getBearerToken(request);
  if (!token) {
    return errorResponse('Not authenticated', HTTP_STATUS.UNAUTHORIZED);
  }

  let body: SsoUrlRequest;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON in request body', HTTP_STATUS.BAD_REQUEST);
  }

  const targetURL = typeof body?.targetURL === 'string' ? body.targetURL : '';
  const isAllowedTarget =
    isSkahaSessionUrl(targetURL, serverApiConfig.skaha.baseUrl) ||
    isUrlOnOrigin(targetURL, request.headers.get('origin'));
  if (!isAllowedTarget) {
    return errorResponse(
      'targetURL must be a Skaha session URL or a page on this portal',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const accessBaseUrl = serverApiConfig.access.baseUrl;
  const form = new URLSearchParams({ cookieValue: token, targetURL });

  const response = await fetchExternalApi(
    `${accessBaseUrl.replace(/\/+$/, '')}/sso`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/plain',
      },
      body: form.toString(),
      redirect: 'manual',
    },
    API_TIMEOUTS.DEFAULT,
  );

  if (!response.ok) {
    logger.logError(response.status, 'Access service rejected the SSO request');
    return errorResponse('Failed to start single sign-on', response.status);
  }

  const url = resolveAccessSsoUrl(accessBaseUrl, await response.text());
  if (!url) {
    logger.logError(HTTP_STATUS.BAD_GATEWAY, 'Access service returned an unusable SSO URL');
    return errorResponse('Access service returned an invalid SSO URL', HTTP_STATUS.BAD_GATEWAY);
  }

  logger.logSuccess(HTTP_STATUS.OK);
  return successResponse<SsoUrlResponse>({ url });
});
