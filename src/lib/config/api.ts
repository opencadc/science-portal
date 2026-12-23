/**
 * API Route Builder
 *
 * Client calls go through Next.js API routes (`/api/*`). External API base
 * URLs are resolved on the server (`server-config`); browser code only needs
 * `basePath` for same-origin routes, supplied at runtime via
 * `PublicRuntimeConfigProvider` / `useApiRoutes()`.
 */

const seg = encodeURIComponent;

export function buildApiRoutes(basePath: string) {
  const prefix = basePath || '';
  return {
    auth: {
      login: `${prefix}/api/auth/login`,
      // logout is handled by a redirect to the CANFAR access service (see
      // `logout()` in src/lib/api/login.ts); no BFF route for it.
      status: `${prefix}/api/auth/status`,
      user: (username: string) => `${prefix}/api/auth/user/${seg(username)}`,
      permissions: `${prefix}/api/auth/permissions`,
    },
    sessions: {
      list: `${prefix}/api/sessions`,
      detail: (id: string) => `${prefix}/api/sessions/${seg(id)}`,
      launch: `${prefix}/api/sessions`,
      delete: (id: string) => `${prefix}/api/sessions/${seg(id)}`,
      renew: (id: string) => `${prefix}/api/sessions/${seg(id)}/renew`,
      logs: (id: string) => `${prefix}/api/sessions/${seg(id)}/logs`,
      events: (id: string) => `${prefix}/api/sessions/${seg(id)}/events`,
      platformLoad: `${prefix}/api/sessions/platform-load`,
      images: `${prefix}/api/sessions/images`,
    },
    storage: {
      quota: (username: string) => `${prefix}/api/storage/quota/${seg(username)}`,
      files: (username: string) => `${prefix}/api/storage/files/${seg(username)}`,
      raw: (username: string) => `${prefix}/api/storage/raw/${seg(username)}`,
    },
  } as const;
}
