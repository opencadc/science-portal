/**
 * Storage upstream URL builders for BFF route handlers.
 *
 * `username` comes from a decoded route param and `path` from a decoded query
 * param, so both are encoded here: `username` as one segment, `path` segment by
 * segment. Paths containing `.` or `..` segments are rejected (return `null`) so
 * a request can't climb out of the user's own tree.
 */

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Encode a slash-separated relative path. Leading, trailing and repeated slashes
 * are dropped. Returns `null` for `.`/`..` segments; `''` for an empty path.
 */
export function encodeStoragePath(path: string): string | null {
  const segments = path.split('/').filter((s) => s !== '');
  if (segments.some((s) => s === '.' || s === '..')) return null;
  return segments.map(encodeURIComponent).join('/');
}

/** `{base}/users/{username}/{suffix}` — e.g. `quota`. */
export function storageUserUrl(storageBaseUrl: string, username: string, suffix: string): string {
  return `${trimTrailingSlashes(storageBaseUrl)}/users/${encodeURIComponent(username)}/${suffix}`;
}

/**
 * `{base}/users/{username}/files[/{path}]`, or `null` when `path` is not a safe
 * relative path.
 */
export function storageFilesUrl(
  storageBaseUrl: string,
  username: string,
  path = '',
): string | null {
  const encodedPath = encodeStoragePath(path);
  if (encodedPath === null) return null;
  const files = storageUserUrl(storageBaseUrl, username, 'files');
  return encodedPath ? `${files}/${encodedPath}` : files;
}

/** VOSpace home node: `{base}/{username}` (base is e.g. `…/arc/nodes/home/`). */
export function storageHomeNodeUrl(storageBaseUrl: string, username: string): string {
  return `${trimTrailingSlashes(storageBaseUrl)}/${encodeURIComponent(username)}`;
}
