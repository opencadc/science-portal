'use client';

import { useCallback } from 'react';
import { Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { DashboardWidget } from '@/app/components/DashboardWidget/DashboardWidget';
import { SessionEventLogView } from '@/app/components/SessionEventLogView/SessionEventLogView';
import { SkahaApiLinkActions } from '@/app/components/SkahaApiLinkActions/SkahaApiLinkActions';
import { useAuthStatus } from '@/lib/hooks/useAuth';
import { useSessionEventLog, useSessions } from '@/lib/hooks/useSessions';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import type { SessionLogView } from '@/lib/sessions/skahaLinks';

export interface SessionLogPageProps {
  sessionId: string;
  logView: SessionLogView;
}

/**
 * Full-page view of a session's Skaha events or logs.
 */
export function SessionLogPage({ sessionId, logView }: SessionLogPageProps) {
  const { basePath } = usePublicRuntimeConfig();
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
        <Button href={`${basePath}/`} startIcon={<ArrowBackIcon />} size="small" sx={{ mb: 2 }}>
          Back to sessions
        </Button>

        {!authLoading && !isAuthenticated ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Typography variant="h5" component="h1" gutterBottom>
              Sign in to continue
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
              }}
            >
              Sign in to view {isLogsView ? 'logs' : 'events'} for this session.
            </Typography>
          </Box>
        ) : (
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
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  py: 4,
                }}
              >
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
        )}
      </Container>
    </Box>
  );
}
