import { describe, expect, it } from 'vitest';
import { getOidcIssuerPathUrl, getOidcOpenIdConfigurationUrl } from './auth-config';

describe('OIDC issuer URLs', () => {
  it.each([
    ['https://host/dex', 'https://host/dex/'],
    ['https://host/dex/', 'https://host/dex/'],
    ['https://host', 'https://host/'],
    ['https://host//', 'https://host/'],
  ])('%s keeps its path', (issuer, base) => {
    expect(getOidcIssuerPathUrl(issuer, 'token')).toBe(`${base}token`);
    expect(getOidcOpenIdConfigurationUrl(issuer)).toBe(`${base}.well-known/openid-configuration`);
  });
});
