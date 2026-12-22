import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getPublicRuntimeConfigFromEnv } from '@/lib/config/public-runtime-config';
import { PublicRuntimeConfigProvider } from '@/lib/providers/PublicRuntimeConfigProvider';
import type { SessionLogView } from '@/lib/sessions/skahaLinks';
import { SkahaApiLinkActionsImpl } from './skahaApiLinkActions';

function render(useCanfar: boolean, logView: SessionLogView) {
  const value = {
    ...getPublicRuntimeConfigFromEnv(),
    basePath: '/science-portal',
    skahaApiUrl: 'https://skaha.example/skaha',
    useCanfar,
  };
  return renderToStaticMarkup(
    <PublicRuntimeConfigProvider value={value}>
      <SkahaApiLinkActionsImpl sessionId="abc123" logView={logView} />
    </PublicRuntimeConfigProvider>,
  );
}

describe('SkahaApiLinkActions', () => {
  it.each(['events', 'logs'] as const)('OIDC: opens raw %s through the portal API', (view) => {
    const html = render(false, view);
    expect(html).toContain(`href="/science-portal/api/sessions/abc123/${view}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain(`aria-label="open raw ${view}"`);
    expect(html).toContain(`aria-label="copy ${view} api url"`);
    expect(html).not.toContain('in skaha"');
    expect(html).not.toContain(`aria-label="copy skaha ${view} url"`);
  });

  it.each(['events', 'logs'] as const)('CANFAR: keeps the Skaha hand-off for %s', (view) => {
    const html = render(true, view);
    expect(html).toContain(`aria-label="open ${view} in skaha"`);
    expect(html).toContain(`aria-label="copy skaha ${view} url"`);
    expect(html).not.toContain('open raw');
    expect(html).not.toContain('/api/sessions/');
  });
});
