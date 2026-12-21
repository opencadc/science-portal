import { describe, expect, it } from 'vitest';
import {
  buildSkahaSessionViewUrl,
  isCanfarHost,
  isSkahaSessionUrl,
  isUrlOnOrigin,
  resolveAccessSsoUrl,
} from './skahaLinks';

const SKAHA = 'https://ws-uv.canfar.net/skaha';
const ACCESS = 'https://www.canfar.net/access';

describe('isCanfarHost', () => {
  it.each([
    ['www.canfar.net', true],
    ['canfar.net', true],
    ['WWW.CANFAR.NET', true],
    ['localhost', false],
    ['src.skao.int', false],
    ['canfar.net.evil.example', false],
    ['evilcanfar.net', false],
  ])('%s → %s', (hostname, expected) => {
    expect(isCanfarHost(hostname)).toBe(expected);
  });
});

describe('buildSkahaSessionViewUrl', () => {
  it('builds events and logs URLs', () => {
    expect(buildSkahaSessionViewUrl(SKAHA, 'abc123', 'events')).toBe(
      'https://ws-uv.canfar.net/skaha/v1/session/abc123?view=events',
    );
    expect(buildSkahaSessionViewUrl(`${SKAHA}/`, 'abc123', 'logs')).toBe(
      'https://ws-uv.canfar.net/skaha/v1/session/abc123?view=logs',
    );
  });

  it('returns null without a base URL or session id', () => {
    expect(buildSkahaSessionViewUrl('', 'abc123', 'events')).toBeNull();
    expect(buildSkahaSessionViewUrl(SKAHA, '', 'events')).toBeNull();
  });
});

describe('isSkahaSessionUrl', () => {
  it('accepts session URLs on the configured Skaha host', () => {
    expect(isSkahaSessionUrl(`${SKAHA}/v1/session/abc123?view=logs`, SKAHA)).toBe(true);
  });

  it('rejects other hosts, paths and schemes', () => {
    expect(isSkahaSessionUrl('https://evil.example/skaha/v1/session/abc123', SKAHA)).toBe(false);
    expect(isSkahaSessionUrl(`${SKAHA}/v1/image`, SKAHA)).toBe(false);
    expect(isSkahaSessionUrl('https://ws-uv.canfar.net/other/v1/session/x', SKAHA)).toBe(false);
    expect(isSkahaSessionUrl('http://ws-uv.canfar.net/skaha/v1/session/x', 'http://ws-uv.canfar.net/skaha')).toBe(false);
    expect(isSkahaSessionUrl('not a url', SKAHA)).toBe(false);
    expect(isSkahaSessionUrl(`${SKAHA}/v1/session/x`, '')).toBe(false);
  });
});

describe('isUrlOnOrigin', () => {
  it('accepts URLs on the same origin', () => {
    expect(isUrlOnOrigin('https://www.canfar.net/science-portal/?x=1', 'https://www.canfar.net')).toBe(true);
    expect(isUrlOnOrigin('http://localhost:3000/', 'http://localhost:3000')).toBe(true);
  });

  it('rejects other origins and a missing Origin header', () => {
    expect(isUrlOnOrigin('https://evil.example/', 'https://www.canfar.net')).toBe(false);
    expect(isUrlOnOrigin('http://www.canfar.net/', 'https://www.canfar.net')).toBe(false);
    expect(isUrlOnOrigin('https://www.canfar.net/', null)).toBe(false);
    expect(isUrlOnOrigin('not a url', 'https://www.canfar.net')).toBe(false);
  });
});

describe('resolveAccessSsoUrl', () => {
  it('resolves a root-relative body against the access host', () => {
    expect(resolveAccessSsoUrl(ACCESS, '/access/sso?cookieValue=t&referer=r&sites=a\n')).toBe(
      'https://www.canfar.net/access/sso?cookieValue=t&referer=r&sites=a',
    );
  });

  it('resolves a path-relative body under the access service', () => {
    expect(resolveAccessSsoUrl(ACCESS, 'sso?cookieValue=t')).toBe(
      'https://www.canfar.net/access/sso?cookieValue=t',
    );
  });

  it('rejects empty bodies and other origins', () => {
    expect(resolveAccessSsoUrl(ACCESS, '  ')).toBeNull();
    expect(resolveAccessSsoUrl(ACCESS, 'https://evil.example/access/sso')).toBeNull();
    expect(resolveAccessSsoUrl(ACCESS, '//evil.example/access/sso')).toBeNull();
  });
});
