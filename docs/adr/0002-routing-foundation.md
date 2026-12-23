# ADR 0002: Routing Foundation on the Next.js App Router

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-08 |
| **Authors** | Engineering |
| **Reviewers** | _TBD_ |
| **Supersedes** | — |
| **Related** | CADC-16309 (session events/logs pages), [ADR 0001](./0001-client-state-management.md) |

---

## Summary

Keep the **Next.js App Router** as the only router. Before adding more pages, put five things in place so routing has one clear path. Fix the routing bugs found in review as part of the same work:

1. **One route registry** (`src/lib/routes.ts`) that owns every in-app path and encodes its parameters.
2. **One navigation primitive**: `next/link` / `useRouter`, never hand-built `${basePath}/…` strings for in-app links.
3. **One shell**: a `(portal)` route group whose layout holds the app chrome, the auth gate, and the default 404, error, and loading pages.
4. **One auth decision**: middleware and pages use `getAuthMode()` / `isOIDCAuth()`; redirects keep the base path.
5. **One upstream URL builder**: BFF routes build Skaha, storage, and AC URLs through helpers that encode every path segment.

No new router library is needed.

---

## Context

### Current routes

| Path | Kind | Notes |
|------|------|-------|
| `/` | page | Sessions dashboard |
| `/sessions/[id]/events` | page | Full-page events (CADC-16309) |
| `/sessions/[id]/logs` | page | Full-page logs (CADC-16309) |
| `/oidc-callback` | page | Legacy; only bounces to `/` |
| `/api/**` | route handlers | BFF to Skaha, storage, AC, access |

The app chrome (`PortalLayout`) and all providers are in the root `layout.tsx`. `basePath` comes from `NEXT_PUBLIC_BASE_PATH` (e.g. `/science-portal`).

### Problems found in review

| # | Severity | Problem | Where |
|---|----------|---------|-------|
| B1 | Bug | OIDC redirect drops `basePath`. `new URL('/', req.nextUrl)` resolves to the host root, so users land outside the portal. | `middleware.ts` |
| B2 | Bug | Middleware decides the auth mode from `NEXT_USE_CANFAR` only, but `getAuthMode()` also accepts `NEXT_PUBLIC_USE_CANFAR`. With only the public flag set, CANFAR mode is treated as OIDC: every page bounces to `/` and every API call returns 401. | `middleware.ts` |
| B3 | Bug (security) | Route params are put into upstream URLs unencoded. Next decodes `%2F`, so `/api/sessions/..%2F..%2Fx/events` becomes `{skaha}/v1/session/../../x`, which reaches another Skaha path with the user's credentials. | `api/sessions/[id]/**`, `api/storage/**/[username]` |
| G1 | Gap | In-app links are plain `<a href={basePath + …}>`, so each click reloads the whole app and drops the React Query cache. | `SessionLogPage.tsx` ("Back to Home") |
| G2 | Gap | No `not-found.tsx`, `error.tsx`, or `loading.tsx`. Bad URLs and page errors show unstyled default screens. | `src/app` |
| G3 | Gap | No per-page titles. Every tab reads the same. | `layout.tsx`, pages |
| G4 | Gap | Each page renders its own "Sign in to continue". New pages can forget it. | `SessionsDashboard.tsx`, `SessionLogPage.tsx` |
| G5 | Gap | `/api/auth/*` is excluded from middleware (needed for NextAuth), so `permissions`, `user/[username]`, `session`, and `sso-url` must check auth themselves. Not yet audited. | `middleware.ts` matcher |
| G6 | Cleanup | `/oidc-callback` only bounces to `/`; the real OIDC callback is `/api/auth/callback/oidc`. Still referenced as the redirect URI in `.env.example` and the `auth-config` fallback, so it stays until no SKA IAM client registers it. | `src/app/oidc-callback` |

Every gap gets worse with each page we add. Fixing them once, in shared places, is cheaper than fixing them per page.

---

## Decision

### Target layout

```
middleware.ts                       ← uses isOIDCAuth(); basePath-safe redirect
src/
  lib/
    routes.ts                       ← in-app path registry (no basePath)
    upstream/
      skaha.ts                      ← skahaSessionUrl(base, id, view?) — encodes id
      storage.ts                    ← storageFilesUrl / storageUserUrl / storageHomeNodeUrl
  app/
    layout.tsx                      ← <html>, providers, title.template
    not-found.tsx                   ← styled 404; wraps itself in PortalLayout
    (portal)/
      layout.tsx                    ← PortalLayout (app bar, login modal)
      error.tsx                     ← styled error boundary with retry
      loading.tsx                   ← page-level skeleton
      page.tsx                      ← dashboard
      sessions/[id]/events/page.tsx
      sessions/[id]/logs/page.tsx
      <future pages>/page.tsx
    api/**                          ← BFF; builds upstream URLs via lib/upstream
```

The `(portal)` folder does not change any URL. Existing links and bookmarks keep working.

### 1. Route registry: `src/lib/routes.ts`

```ts
const seg = encodeURIComponent;

export const routes = {
  home: () => '/',
  sessionEvents: (id: string) => `/sessions/${seg(id)}/events`,
  sessionLogs: (id: string) => `/sessions/${seg(id)}/logs`,
} as const;

/** Only for new tabs, emails, or outside pages. In-app navigation never needs it. */
export function absolutePath(basePath: string, path: string): string {
  return `${basePath.replace(/\/+$/, '')}${path}`;
}
```

Rules:
- Paths **do not** include `basePath`. `next/link` and `useRouter` add it.
- Every parameter is encoded here, so callers never call `encodeURIComponent`.
- `buildSessionLogPagePath` is replaced by `absolutePath(basePath, routes.sessionEvents(id))` (still needed for the modal's open-in-new-tab button).

### 2. Navigation (fixes G1)

- In-app links: `<Button component={Link} href={routes.home()}>`, `<Link>`, `router.push(routes.x())`.
- New-tab or outside links: `<a href={absolutePath(basePath, routes.x())} target="_blank">`.
- Outside services (Skaha raw view, OpenStack, docs, …) stay as configured absolute URLs.

### 3. `(portal)` shell (fixes G2, G3, G4)

- Move `PortalLayout` from the root layout to `(portal)/layout.tsx`. The root layout keeps only `<html>`, providers, and `ClientErrorBoundary`. Pages that need a different shell later (full-screen viewer, public landing page) get their own group, e.g. `(bare)`.
- Add `error.tsx` and `loading.tsx` in `(portal)`, and `not-found.tsx` at the app root. Unmatched URLs always use the root `not-found` (a group's `not-found` only handles `notFound()` calls inside that group), so the root one wraps itself in `PortalLayout`. The 404 and error pages share a `StatusPage` view with a "Back to Home" link.
- Add `title: { default: 'CANFAR Science Portal', template: '%s · CANFAR Science Portal' }` in the root layout. Each page exports `metadata`, or `generateMetadata` for `[id]` routes (e.g. `Events · {id}`).
- **Auth gate:** a `RequireAuth` client component (in `src/app/components/RequireAuth/`) that uses `useAuthStatus()` and renders a `SignInPrompt` when signed out. Pages opt in by wrapping their content in it. The dashboard keeps its larger signed-out landing view, built from the same `SignInPrompt`. The Sign in button logic (CANFAR login modal or OIDC redirect) lives in one `useSignIn()` hook.
- **Logo link:** the app bar renders app paths (`isAppPath`) through `next/link`. Before this, the logo's plain `href="/"` went to the host root when a base path was set.

### 4. Middleware (fixes B1, B2)

```ts
import { isOIDCAuth } from '@/lib/config/auth-config';

export default auth((req) => {
  if (!isOIDCAuth()) return NextResponse.next();
  // … public-path and session checks unchanged …
  const home = req.nextUrl.clone();
  home.pathname = '/';
  home.search = '';
  return NextResponse.redirect(home); // NextURL keeps basePath
});
```

- Add tests for: CANFAR mode with only `NEXT_PUBLIC_USE_CANFAR=true` passes through, and an OIDC redirect with `basePath=/science-portal` lands on `/science-portal/`.

### 5. Upstream URL builders (fixes B3)

The builders are pure functions that take the base URL as an argument, so they can be tested without server config.

```ts
// src/lib/upstream/skaha.ts
export function skahaSessionUrl(skahaBaseUrl: string, id: string, view?: 'events' | 'logs'): string {
  const url = `${skahaBaseUrl.replace(/\/+$/, '')}/v1/session/${encodeURIComponent(id)}`;
  return view ? `${url}?view=${view}` : url;
}
```

- Use it in `api/sessions/[id]/route.ts`, `[id]/events`, `[id]/logs`, and `[id]/renew`.
- `src/lib/upstream/storage.ts`: `storageFilesUrl`, `storageUserUrl` (quota) and `storageHomeNodeUrl` (raw VOSpace node). They encode `username`, and encode each segment of `path` (keeping `/` between segments). A `path` with a `.` or `..` segment returns `null`, and the route answers 400.
- Unit tests: an `id` of `../../x` encodes to `..%2F..%2Fx`; a storage `path` containing `..` is rejected.

### 6. Auth audit for `/api/auth/*` (G5)

Confirm that `permissions`, `user/[username]`, `session`, and `sso-url` return 401 when there is no session in both modes. Add tests where any is missing.

**Audit result (Phase 3):**

| Route | Finding | Change |
|-------|---------|--------|
| `session`, `status` | Decided the mode from `NEXT_USE_CANFAR` only (same bug as B2). Both correctly report "signed out" rather than 401. | Use `isOIDCAuth()` |
| `api-utils` `forwardAuthHeader`, `fetchExternalApi` | Same B2 mode check. With only `NEXT_PUBLIC_USE_CANFAR=true`, no CANFAR credentials reached any upstream. | Use `isOIDCAuth()` |
| `permissions`, `user/[username]` | Forwarded the raw `Cookie` header (in OIDC mode that includes the NextAuth session cookie) to the AC service, and ran with no credentials at all. No in-app callers. | Forward `forwardAuthHeader()` credentials; return 401 when there are none (`requireUpstreamAuth`) |
| `sso-url` | Already returns 401 without a Bearer token and 404 in OIDC mode. | None |

Client URL builders (`lib/config/api.ts`, `lib/api/skaha.ts`) now also encode IDs and usernames, so an ID containing `/` reaches the right BFF route.

### Typed routes

`typedRoutes: true` is on. Literal `href`s are checked against real pages. Next only accepts dynamic segments that are literals, so `routes.ts` casts paths with runtime IDs to `Route`; to keep those casts honest it lists each dynamic page as `PageProps<'/sessions/[id]/events'>`, which fails to compile if that page is renamed or removed. Add new dynamic pages to that list.

### 7. Cleanup (G6)

Remove `src/app/oidc-callback` only after confirming with ops that no SKA IAM client still registers `/oidc-callback` as a redirect URI, and after pointing `.env.example` and the `auth-config` fallback at `/api/auth/callback/oidc`. OIDC mode itself is unaffected: login goes through `/api/auth/callback/oidc`.

---

## Rollout

Each phase is one PR that can ship on its own.

| Phase | Scope | Fixes | Risk |
|-------|-------|-------|------|
| **1. Fixes** | Middleware mode check + basePath-safe redirect; `lib/upstream` builders and their use in all `[id]` / `[username]` routes; tests | B1, B2, B3 | Low; no URL changes |
| **2. Foundation** | `routes.ts`; `next/link` everywhere in-app; `(portal)` group; `not-found` / `error` / `loading`; title template + per-page metadata; `RequireAuth` | G1–G4 | Low–medium; moves files, no URL changes |
| **3. Hardening** | `/api/auth/*` auth audit; remove `/oidc-callback`; turn on `typedRoutes` | G5, G6 | Low |

Phase 1 should land first because it fixes live bugs. New pages start after Phase 2, which matches ADR 0001's foundation-first approach.

### Checklist for adding a page (after Phase 2)

1. Add the path to `routes.ts`.
2. Create `src/app/(portal)/<path>/page.tsx` that only reads params and renders a component from `src/lib/features/<area>/`.
3. Export `metadata` / `generateMetadata`.
4. Wrap the content in `RequireAuth` if it needs a signed-in user.
5. Link to it with `next/link` and `routes.x()`.
6. If it calls a new upstream, add a builder in `lib/upstream`.

---

## Alternatives considered

| Option | Why not |
|--------|---------|
| Add React Router or TanStack Router | Duplicates the App Router, conflicts with server components and `basePath`, adds a dependency. |
| Keep `${basePath}/…` strings and add helpers per feature | That is today's pattern; it causes G1 and spreads encoding rules across files. |
| Enforce auth only in middleware | CANFAR mode has no NextAuth session to check in middleware; per-page or layout gating is needed in both modes anyway. |

## Consequences

- **Positive:** one place to add or rename a path; consistent 404/error/loading pages and titles; no full reloads in-app; path traversal to Skaha and storage closed; CANFAR/OIDC behaviour is the same in middleware and app.
- **Negative:** Phase 2 moves page files into `(portal)/`, which touches imports and may conflict with in-flight branches.
- **Follow-up:** revisit `typedRoutes` once it is stable in our Next version; update `CONTRIBUTING.md` with the page checklist.
