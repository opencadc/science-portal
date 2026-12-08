import type { Metadata } from 'next';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { ThemeProvider } from '@/app/theme/ThemeContext';
import { SkipNavigation } from '@/app/components/SkipNavigation/SkipNavigation';
import { ClientErrorBoundary } from '@/app/components/ClientErrorBoundary';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { QueryProvider } from '@/lib/providers/QueryProvider';
import { NuqsProvider } from '@/lib/providers/NuqsProvider';
import { PublicRuntimeConfigProvider } from '@/lib/providers/PublicRuntimeConfigProvider';
import { getPublicRuntimeConfigFromEnv } from '@/lib/config/public-runtime-config';
import './globals.css';

/** Re-read deployment env on every request so container runtime vars reach the client. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'CANFAR - Canadian Advanced Network for Astronomical Research',
    template: '%s · CANFAR Science Portal',
  },
  description: 'Empowering astronomical research through advanced computing',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publicRuntimeConfig = getPublicRuntimeConfigFromEnv();

  return (
    <html lang="en">
      <body>
        <AppRouterCacheProvider>
          <PublicRuntimeConfigProvider value={publicRuntimeConfig}>
            <QueryProvider>
              <NuqsProvider>
                <AuthProvider>
                  <ThemeProvider>
                    <ClientErrorBoundary>
                      <SkipNavigation />
                      {children}
                    </ClientErrorBoundary>
                  </ThemeProvider>
                </AuthProvider>
              </NuqsProvider>
            </QueryProvider>
          </PublicRuntimeConfigProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
