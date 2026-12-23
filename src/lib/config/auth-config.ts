/**
 * Authentication Configuration
 *
 * Handles dual authentication modes:
 * - CANFAR: Custom authentication with CANFAR API
 * - OIDC: OpenID Connect authentication via NextAuth
 */

import { getProcessEnv } from '@/lib/config/safe-process-env';

export type AuthMode = 'CANFAR' | 'OIDC';

export interface OIDCConfig {
  issuer: string;
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  redirectUrl: string;
  scope: string;
}

export interface AuthConfig {
  mode: AuthMode;
  oidc?: OIDCConfig;
}

/**
 * Get the current authentication mode from environment variables
 */
export function getAuthMode(): AuthMode {
  const useCanfar =
    getProcessEnv('NEXT_USE_CANFAR') === 'true' ||
    getProcessEnv('NEXT_PUBLIC_USE_CANFAR') === 'true';
  return useCanfar ? 'CANFAR' : 'OIDC';
}

/**
 * Check if currently using CANFAR authentication
 */
export function isCanfarAuth(): boolean {
  return getAuthMode() === 'CANFAR';
}

/**
 * Check if currently using OIDC authentication
 */
export function isOIDCAuth(): boolean {
  return getAuthMode() === 'OIDC';
}

/**
 * If `NEXT_OIDC_URI` is an absolute URL with an accidental extra slash after the host
 * (e.g. `https://host//`, pathname `//`), oauth4webapi’s discovery path join uses
 * one `//` → `/` fix and the pathname can stay `//.well-known/...` — the exact broken
 * URL you see from undici. Coalesce runs of slashes in the path; root becomes `/`.
 * Result still matches a normal IdP `issuer` of `https://host/`.
 */
export function normalizeOidcIssuerUrl(issuer: string): string {
  const u = new URL(issuer.trim());
  u.pathname = u.pathname.replace(/\/+/g, '/') || '/';
  return u.href;
}

/**
 * Resolve a path under the issuer. The base needs a trailing slash: without it,
 * `new URL('token', 'https://host/dex')` drops the issuer path (`https://host/token`).
 */
function resolveUnderIssuer(issuer: string, path: string): string {
  const base = normalizeOidcIssuerUrl(issuer);
  return new URL(path, base.endsWith('/') ? base : `${base}/`).href;
}

/**
 * OpenID configuration URL. Resolves `.well-known/openid-configuration` against a
 * normalized issuer so path joins match what we pass to NextAuth / oauth4webapi even
 * if `issuer` is passed through unnormalized (e.g. `https://host//`).
 */
export function getOidcOpenIdConfigurationUrl(issuer: string): string {
  return resolveUnderIssuer(issuer, '.well-known/openid-configuration');
}

/**
 * Join a path segment (e.g. `token`) relative to the issuer, keeping any issuer path. Normalizes `issuer`
 * first (same as `getOIDCConfig().issuer` / NextAuth).
 */
export function getOidcIssuerPathUrl(issuer: string, pathSegment: string): string {
  return resolveUnderIssuer(issuer, pathSegment);
}

/**
 * Get OIDC configuration from environment variables
 * @param allowMissing - If true, returns dummy config when vars are missing (for build time)
 */
export function getOIDCConfig(allowMissing = false): OIDCConfig {
  const issuer = getProcessEnv('NEXT_OIDC_URI') || getProcessEnv('NEXT_PUBLIC_OIDC_URI');
  const clientId =
    getProcessEnv('NEXT_OIDC_CLIENT_ID') || getProcessEnv('NEXT_PUBLIC_OIDC_CLIENT_ID');
  const clientSecret = getProcessEnv('NEXT_OIDC_CLIENT_SECRET') || '';
  const callbackUrl =
    getProcessEnv('NEXT_OIDC_CALLBACK_URI') || getProcessEnv('NEXT_PUBLIC_OIDC_CALLBACK_URI');
  const redirectUrl =
    getProcessEnv('NEXT_OIDC_REDIRECT_URI') || getProcessEnv('NEXT_PUBLIC_OIDC_REDIRECT_URI');
  // Include offline_access so the IdP can issue refresh tokens (required by many providers; omit via env if unsupported).
  const scope =
    getProcessEnv('NEXT_OIDC_SCOPE') ||
    getProcessEnv('NEXT_PUBLIC_OIDC_SCOPE') ||
    'openid profile email offline_access';
  const isBuildTime = getProcessEnv('NEXT_PHASE') === 'phase-production-build';

  if (!issuer || !clientId || !callbackUrl || !redirectUrl) {
    // During build time or when explicitly allowed, return dummy config
    if (isBuildTime || allowMissing) {
      console.warn('⚠️ OIDC config missing - using dummy values (build time)');
      return {
        issuer: normalizeOidcIssuerUrl(issuer || 'https://example.com/'),
        clientId: clientId || 'dummy-client-id',
        clientSecret: clientSecret || 'dummy-secret',
        callbackUrl: callbackUrl || 'http://localhost:3000/',
        redirectUrl: redirectUrl || 'http://localhost:3000/oidc-callback',
        scope,
      };
    }

    throw new Error(
      'Missing required OIDC configuration. Please check your environment variables:\n' +
        `- NEXT_OIDC_URI: ${issuer ? '✓' : '✗'}\n` +
        `- NEXT_OIDC_CLIENT_ID: ${clientId ? '✓' : '✗'}\n` +
        `- NEXT_OIDC_CLIENT_SECRET: ${clientSecret ? '✓' : '✗'}\n` +
        `- NEXT_OIDC_CALLBACK_URI: ${callbackUrl ? '✓' : '✗'}\n` +
        `- NEXT_OIDC_REDIRECT_URI: ${redirectUrl ? '✓' : '✗'}`,
    );
  }

  return {
    issuer: normalizeOidcIssuerUrl(issuer),
    clientId,
    clientSecret,
    callbackUrl,
    redirectUrl,
    scope,
  };
}

/**
 * Get complete authentication configuration
 */
export function getAuthConfig(): AuthConfig {
  const mode = getAuthMode();

  if (mode === 'OIDC') {
    return {
      mode,
      oidc: getOIDCConfig(),
    };
  }

  return { mode };
}

/**
 * Validate authentication configuration
 */
export function validateAuthConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const mode = getAuthMode();

  if (mode === 'OIDC') {
    try {
      getOIDCConfig();
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Invalid OIDC configuration');
    }
  } else if (mode === 'CANFAR') {
    const loginApi = getProcessEnv('LOGIN_API') || getProcessEnv('NEXT_PUBLIC_LOGIN_API');
    if (!loginApi) {
      errors.push('Missing LOGIN_API or NEXT_PUBLIC_LOGIN_API for CANFAR authentication');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
