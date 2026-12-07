import { isOIDCAuth } from '@/lib/config/auth-config';
import { getProcessEnv } from '@/lib/config/safe-process-env';

/**
 * Get Skaha API base URL based on auth mode
 * - OIDC mode: Uses NEXT_PUBLIC_SRC_SKAHA_API (src.canfar.net/skaha - accepts SKA IAM tokens)
 * - CANFAR mode: Uses SKAHA_API (ws-uv.canfar.net/skaha - accepts CANFAR auth)
 */
export function getSkahaBaseUrl(): string {
  if (isOIDCAuth()) {
    // OIDC mode: Use SRC Skaha API that accepts SKA IAM tokens
    const srcSkahaApi =
      getProcessEnv('NEXT_PUBLIC_SRC_SKAHA_API') ||
      getProcessEnv('SRC_SKAHA_API') ||
      'https://src.canfar.net/skaha';
    return srcSkahaApi;
  } else {
    // CANFAR mode: Use standard CANFAR Skaha API
    const canfarSkahaApi = getProcessEnv('SKAHA_API') || getProcessEnv('NEXT_PUBLIC_SKAHA_API');
    return canfarSkahaApi || '';
  }
}
