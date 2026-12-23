'use client';

import { useCallback } from 'react';
import NextLink from 'next/link';
import { Box, Button, CircularProgress, Container } from '@mui/material';
import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { DashboardWidget } from '@/app/components/DashboardWidget/DashboardWidget';
import { SessionEventLogView } from '@/app/components/SessionEventLogView/SessionEventLogView';
import { SkahaApiLinkActions } from '@/app/components/SkahaApiLinkActions/SkahaApiLinkActions';
import { RequireAuth } from '@/app/components/RequireAuth/RequireAuth';
import { routes } from '@/lib/routes';
import { useAuthStatus } from '@/lib/hooks/useAuth';
import { useSessionEventLog, useSessions } from '@/lib/hooks/useSessions';
import type { SessionLogView } from '@/lib/sessions/skahaLinks';

export interface SessionLogPageProps {
  sessionId: string;
  logView: SessionLogView;
}

/**
 * Full-page view of a session's Skaha events or logs.
 */
export function SessionLogPage({ sessionId, logView }: SessionLogPageProps) {
  const { data: authStatus, isLoading: authLoading } = useAuthStatus();
  const isAuthenticated = authStatus?.authenticated ?? false;

  const { data: sessions } = useSessions(isAuthenticated);
  const sessionName = sessions?.find((s) => s.id === sessionId)?.sessionName ?? sessionId;

  const {
    data: rawData,
    isLoading: isLoadingLog,
    isFetching,
    error: queryError,
    refetch,
  } = useSessionEventLog(sessionId, logView, isAuthenticated);

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const isLogsView = logView === 'logs';
  const titleLabel = isLogsView ? 'Container Logs' : 'Container Events';
  const isLoading = authLoading || (isAuthenticated && isLoadingLog);
  const error = queryError?.message ?? null;

  return (
    <Box component="main" sx={{ flex: 1, pt: { xs: 3, md: 4 } }}>
      <Container maxWidth="xl" sx={{ mb: 4, px: { xs: 2, sm: 3 } }}>
        <Button
          component={NextLink}
          href={routes.home()}
          startIcon={<ArrowBackIcon />}
          size="small"
          sx={{ mb: 2 }}
        >
          Back to Home
        </Button>

        <RequireAuth
          description={`Sign in to view ${isLogsView ? 'logs' : 'events'} for this session.`}
        >
          <DashboardWidget
            title={`${titleLabel} - ${sessionName}`}
            isLoading={isLoading}
            isFetching={isAuthenticated && isFetching}
            error={error}
            onRefresh={handleRefresh}
            refreshAriaLabel={isLogsView ? 'refresh logs' : 'refresh events'}
            refreshTooltip={isLogsView ? 'Refresh logs' : 'Refresh events'}
            headerActions={<SkahaApiLinkActions sessionId={sessionId} logView={logView} />}
          >
            {isLoading ? (
              <Box display="flex" justifyContent="center" alignItems="center" py={4}>
                <CircularProgress />
              </Box>
            ) : (
              <SessionEventLogView
                rawData={rawData}
                logView={logView}
                hasError={!!error}
                maxEvents={1000}
                forceRawView={isLogsView}
                defaultView={isLogsView ? 'raw' : 'table'}
              />
            )}
          </DashboardWidget>
        </RequireAuth>
      </Container>
    </Box>
  );
}
