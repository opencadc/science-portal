import { describe, expect, it } from 'vitest';
import { describePortalError, portalErrorKind } from './describe-error';
import { PortalApiError, errorFromPortalResponse } from './http-error';

const api = (status: number, detail?: string) => new PortalApiError(`failed: ${status}`, status, detail);

describe('portalErrorKind', () => {
  it.each([
    [400, 'unknown'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [408, 'timeout'],
    [429, 'rate-limited'],
    [500, 'unavailable'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [504, 'timeout'],
  ])('maps HTTP %i to %s', (status, kind) => {
    expect(portalErrorKind(api(status))).toBe(kind);
  });

  it.each(['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.'])(
    'recognises the browser network error "%s"',
    (message) => {
      expect(portalErrorKind(new TypeError(message))).toBe('network');
    },
  );

  it('does not report a programming TypeError as a network problem', () => {
    expect(portalErrorKind(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(
      'unknown',
    );
  });

  it('recognises a 200 body that is not JSON', async () => {
    const error = await new Response('<html>login</html>').json().catch((e: unknown) => e);
    expect(portalErrorKind(error)).toBe('invalid-response');
  });
});

describe('describePortalError', () => {
  it('returns undefined without an error', () => {
    expect(describePortalError(null, { subject: 'sessions' })).toBeUndefined();
  });

  it('describes the missing Cavern home folder from the real response body', async () => {
    const error = await errorFromPortalResponse(
      new Response(
        JSON.stringify({
          error: 'Not Found',
          message: 'Failed to fetch storage data',
          status: 404,
          details: 'NodeNotFound: vos://cadc.nrc.ca~cavern/home/admin\n',
        }),
        { status: 404 },
      ),
      'Failed to fetch storage summary',
    );
    const notFound = { title: 'Home folder not found for admin', advice: 'Contact support.' };
    expect(describePortalError(error, { subject: 'home storage', notFound })).toEqual({
      kind: 'not-found',
      ...notFound,
      detail: 'NodeNotFound: vos://cadc.nrc.ca~cavern/home/admin (HTTP 404)',
    });
  });

  it('does not suggest signing out first when one service answers 401', () => {
    const result = describePortalError(api(401), { subject: 'home storage' });
    expect(result?.title).toBe('The home storage service did not accept your sign-in');
    expect(result?.advice).toMatch(/^Try again/);
  });

  it('always has a title and advice, and shows the status without an upstream line', () => {
    for (const status of [400, 401, 403, 404, 429, 500, 504]) {
      const result = describePortalError(api(status), { subject: 'sessions' });
      expect(result?.title).toBeTruthy();
      expect(result?.advice).toBeTruthy();
      expect(result?.detail).toBe(`HTTP ${status}`);
    }
  });

  it('does not show the text of errors that did not come from the portal API', () => {
    expect(describePortalError(new Error('secret'), { subject: 'sessions' })?.detail).toBeUndefined();
  });
});
