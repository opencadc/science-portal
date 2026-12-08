import { describe, expect, it } from 'vitest';
import { absolutePath, isAppPath, routes } from './routes';

describe('routes', () => {
  it('builds paths without basePath', () => {
    expect(routes.home()).toBe('/');
    expect(routes.sessionEvents('abc123')).toBe('/sessions/abc123/events');
    expect(routes.sessionLogs('abc123')).toBe('/sessions/abc123/logs');
    expect(routes.sessionLog('abc123', 'logs')).toBe('/sessions/abc123/logs');
  });

  it('encodes ids as one path segment', () => {
    expect(routes.sessionEvents('a/b?c#d')).toBe('/sessions/a%2Fb%3Fc%23d/events');
  });
});

describe('absolutePath', () => {
  it('prefixes the base path', () => {
    expect(absolutePath('/science-portal', routes.sessionLogs('abc123'))).toBe(
      '/science-portal/sessions/abc123/logs',
    );
    expect(absolutePath('/science-portal/', routes.home())).toBe('/science-portal/');
    expect(absolutePath('', routes.sessionEvents('abc123'))).toBe('/sessions/abc123/events');
  });
});

describe('isAppPath', () => {
  it.each([
    ['/', true],
    ['/sessions/x/events', true],
    ['//evil.example/x', false],
    ['https://www.canfar.net/', false],
    ['mailto:support@example.com', false],
    ['#main', false],
  ])('%s → %s', (href, expected) => {
    expect(isAppPath(href)).toBe(expected);
  });
});
