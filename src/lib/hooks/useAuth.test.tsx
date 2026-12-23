import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { getPublicRuntimeConfigFromEnv } from '@/lib/config/public-runtime-config';
import { PublicRuntimeConfigProvider } from '@/lib/providers/PublicRuntimeConfigProvider';
import { useAuthStatus } from './useAuth';

const { useSession } = vi.hoisted(() => ({ useSession: vi.fn() }));
vi.mock('next-auth/react', () => ({ useSession, signIn: vi.fn(), signOut: vi.fn() }));

function Probe() {
  const { data, isLoading } = useAuthStatus();
  return `${data?.authenticated ? 'in' : 'out'}${isLoading ? ' loading' : ''}`;
}

function render(data: unknown, status: string) {
  useSession.mockReturnValue({ data, status });
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <PublicRuntimeConfigProvider value={{ ...getPublicRuntimeConfigFromEnv(), useCanfar: false }}>
        <Probe />
      </PublicRuntimeConfigProvider>
    </QueryClientProvider>,
  );
}

describe('useAuthStatus (OIDC)', () => {
  const session = { user: { username: 'alice' } };
  it.each([
    ['first load', undefined, 'loading', 'out loading'],
    ['signed in', session, 'authenticated', 'in'],
    ['session check while signed in', session, 'loading', 'in'],
    ['signed out', null, 'unauthenticated', 'out'],
  ])('%s', (_name, data, status, expected) => {
    expect(render(data, status)).toBe(expected);
  });
});
