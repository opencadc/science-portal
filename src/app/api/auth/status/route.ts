// Updated: 1760993000
/**
 * Auth Status API Route
 *
 * GET /api/auth/status
 * Returns current authentication status and user information (whoami)
 *
 * OIDC Mode: Decodes JWT token from Authorization header
 * CANFAR Mode: Calls /ac/whoami
 */

import { NextRequest } from 'next/server';
import {
  withErrorHandling,
  errorResponse,
  successResponse,
  fetchExternalApi,
  forwardAuthHeader,
  validateMethod,
  methodNotAllowed,
} from '@/app/api/lib/api-utils';
import { serverApiConfig } from '@/app/api/lib/server-config';
import { createLogger } from '@/app/api/lib/logger';
import { API_TIMEOUTS, HTTP_STATUS } from '@/app/api/lib/http-constants';
import { getPublicRuntimeConfigFromEnv } from '@/lib/config/public-runtime-config';
import { isOIDCAuth } from '@/lib/config/auth-config';

export interface User {
  username: string;
  email?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  institute?: string;
  internalID?: string;
  numericID?: string;
  uid?: number;
  gid?: number;
  homeDirectory?: string;
  identities?: Array<{
    type: string;
    value: string | number;
  }>;
  groups?: string[];
}

export interface AuthStatus {
  authenticated: boolean;
  user?: User;
}

// CADC API response types
interface CADCIdentityItem {
  identity?: {
    '@type'?: string;
    $?: string | number;
  };
}

interface CADCUserResponse {
  user?: CADCUserDetails;
  posixDetails?: CADCPosixDetails;
  personalDetails?: CADCPersonalDetails;
  identities?: {
    $?: CADCIdentityItem[];
  };
  internalID?: {
    uri?: { $?: string };
  };
}

interface CADCUserDetails {
  posixDetails?: CADCPosixDetails;
  personalDetails?: CADCPersonalDetails;
  identities?: {
    $?: CADCIdentityItem[];
  };
  internalID?: {
    uri?: { $?: string };
  };
}

interface CADCPosixDetails {
  username?: { $?: string };
  uid?: { $?: number };
  gid?: { $?: number };
  homeDirectory?: { $?: string };
}

interface CADCPersonalDetails {
  firstName?: { $?: string };
  lastName?: { $?: string };
  email?: { $?: string };
  institute?: { $?: string };
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { basePath } = getPublicRuntimeConfigFromEnv();
  const authAPIEndpoint = `${basePath}/api/auth`;
  const logger = createLogger(`${authAPIEndpoint}/status`, 'GET');

  if (!validateMethod(request, ['GET'])) {
    logger.logError(HTTP_STATUS.METHOD_NOT_ALLOWED, 'Method not allowed');
    return methodNotAllowed(['GET']);
  }

  logger.logRequest(request);

  // OIDC mode: clients read auth state via `useSession()` against NextAuth's
  // built-in `/api/auth/session`. This route is CANFAR-only in practice;
  // we keep the endpoint reachable in OIDC mode for any external caller by
  // deriving the status from the NextAuth session directly (no JWT decode).
  if (isOIDCAuth()) {
    const { auth } = await import('@/auth');
    const session = await auth();
    if (!session?.user || session.error === 'RefreshAccessTokenError') {
      return successResponse<AuthStatus>({ authenticated: false });
    }
    const sessionUser = session.user;
    const result: AuthStatus = {
      authenticated: true,
      user: {
        username:
          sessionUser.username || sessionUser.email?.split('@')[0] || sessionUser.name || 'user',
        email: sessionUser.email || undefined,
        displayName: sessionUser.name || undefined,
        firstName: sessionUser.firstName || undefined,
        lastName: sessionUser.lastName || undefined,
      },
    };
    logger.logSuccess(HTTP_STATUS.OK, result);
    return successResponse<AuthStatus>(result);
  }

  // CANFAR mode: Forward Authorization header to CANFAR whoami
  const authHeaders = await forwardAuthHeader(request);
  const externalUrl = `${serverApiConfig.login.baseUrl}/whoami`;

  logger.logExternalCall(externalUrl, 'GET', {
    ...authHeaders,
    Accept: 'application/json',
  });

  const response = await fetchExternalApi(
    externalUrl,
    {
      method: 'GET',
      headers: {
        ...authHeaders,
        Accept: 'application/json',
      },
    },
    API_TIMEOUTS.DEFAULT,
  );

  logger.logExternalResponse(response.status, response.statusText);

  // If not authenticated, return unauthenticated status instead of error
  if (!response.ok) {
    if (response.status === HTTP_STATUS.UNAUTHORIZED || response.status === HTTP_STATUS.FORBIDDEN) {
      logger.info('User not authenticated', { status: response.status });
      const result: AuthStatus = { authenticated: false };
      logger.logSuccess(HTTP_STATUS.OK, result);
      return successResponse<AuthStatus>(result);
    }

    // For other errors, return error response
    const statusCode = response.status;
    let errorMessage = 'Failed to get authentication status';

    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorMessage;
      logger.logExternalResponse(statusCode, response.statusText, errorData);
    } catch {
      // If error response is not JSON, use default message
    }

    logger.logError(statusCode, errorMessage);
    return errorResponse(errorMessage, statusCode);
  }

  const cadcResponse = (await response.json()) as CADCUserResponse;
  logger.logExternalResponse(response.status, response.statusText, cadcResponse);

  // Parse CADC's complex XML-based JSON structure
  const cadcUser: CADCUserDetails = cadcResponse.user || cadcResponse;

  // Extract username from posixDetails or identities (convert to string)
  const usernameValue =
    cadcUser.posixDetails?.username?.$ ||
    cadcUser.identities?.$?.find((i: CADCIdentityItem) => i.identity?.['@type'] === 'HTTP')
      ?.identity?.$ ||
    '';
  const username = String(usernameValue);

  // Extract personal details (convert to string)
  const firstName = String(cadcUser.personalDetails?.firstName?.$ || '');
  const lastName = String(cadcUser.personalDetails?.lastName?.$ || '');
  const email = String(cadcUser.personalDetails?.email?.$ || '');
  const institute = String(cadcUser.personalDetails?.institute?.$ || '');

  // Extract internal IDs (convert to string)
  const internalID = String(cadcUser.internalID?.uri?.$ || '');

  // Extract numeric ID from identities (convert to string)
  const numericIdentity = cadcUser.identities?.$?.find(
    (i: CADCIdentityItem) => i.identity?.['@type'] === 'CADC',
  );
  const numericID = String(numericIdentity?.identity?.$ || '');

  // Extract POSIX details
  const uid = cadcUser.posixDetails?.uid?.$ || 0;
  const gid = cadcUser.posixDetails?.gid?.$ || 0;
  const homeDirectory = String(cadcUser.posixDetails?.homeDirectory?.$ || '');

  // Parse all identities
  const identities =
    cadcUser.identities?.$?.map((item: CADCIdentityItem) => ({
      type: item.identity?.['@type'] || '',
      value: item.identity?.$ || '',
    })) || [];

  // Create complete user object with all CADC data
  const user: User = {
    username,
    email,
    displayName: firstName && lastName ? `${firstName} ${lastName}` : username,
    firstName,
    lastName,
    institute,
    internalID,
    numericID,
    uid: typeof uid === 'number' ? uid : parseInt(uid, 10),
    gid: typeof gid === 'number' ? gid : parseInt(gid, 10),
    homeDirectory,
    identities,
  };

  logger.info('User authenticated', { username: user.username, uid: user.uid });

  const result: AuthStatus = {
    authenticated: true,
    user,
  };

  logger.logSuccess(HTTP_STATUS.OK, result);
  return successResponse<AuthStatus>(result);
});
