'use client';

import React, { useCallback } from 'react';
import { Button, IconButton, Tooltip } from '@mui/material';
import {
  Flag as FlagIcon,
  Description as LogsIcon,
  OpenInFull as OpenInFullIcon,
} from '@mui/icons-material';
import type { EventsModalProps } from '@/app/types/EventsModalProps';
import { PortalModal } from '@/app/components/PortalModal/PortalModal';
import { SessionEventLogView } from '@/app/components/SessionEventLogView/SessionEventLogView';
import { SkahaApiLinkActions } from '@/app/components/SkahaApiLinkActions/SkahaApiLinkActions';
import { useSessionEventLog } from '@/lib/hooks/useSessions';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import { buildSessionLogPagePath } from '@/lib/sessions/skahaLinks';

/**
 * EventsModal implementation
 */
export const EventsModalImpl: React.FC<EventsModalProps> = ({
  open,
  sessionId,
  sessionName = 'Session',
  onClose,
  logView = 'events',
  maxEvents = 100,
  showRefreshButton = true,
  forceRawView = false,
  defaultView = 'table',
}) => {
  const { basePath } = usePublicRuntimeConfig();

  const {
    data: rawData,
    isLoading,
    isFetching,
    error: queryError,
    refetch,
  } = useSessionEventLog(sessionId, logView, open);

  const error = queryError?.message ?? null;

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  // Same convention as DashboardWidget:
  // - isLoading: initial fetch, nothing cached yet → spinner + progress bar
  // - isFetching: background refetch → keep stale content visible + progress bar
  const isLogsView = logView === 'logs';
  const titleLabel = isLogsView ? 'Container Logs' : 'Container Events';
  const noun = isLogsView ? 'logs' : 'events';

  return (
    <PortalModal
      open={open}
      onClose={onClose}
      title={`${titleLabel} - ${sessionName}`}
      icon={isLogsView ? <LogsIcon /> : <FlagIcon />}
      isLoading={isLoading}
      isFetching={isFetching}
      maxWidth="lg"
      titleId="events-modal-title"
      onRefresh={showRefreshButton ? handleRefresh : undefined}
      refreshAriaLabel={isLogsView ? 'refresh logs' : 'refresh events'}
      refreshTooltip={isLogsView ? 'Refresh logs' : 'Refresh events'}
      headerActions={
        sessionId && (
          <>
            <Tooltip title={`Open ${noun} in a full page`}>
              <IconButton
                component="a"
                href={buildSessionLogPagePath(basePath, sessionId, logView)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`open ${noun} in a full page`}
                size="small"
              >
                <OpenInFullIcon />
              </IconButton>
            </Tooltip>
            <SkahaApiLinkActions sessionId={sessionId} logView={logView} />
          </>
        )
      }
      error={
        error && !isLoading ? (
          <>
            {error}
            <Button size="small" onClick={handleRefresh} sx={{ ml: 2 }}>
              Retry
            </Button>
          </>
        ) : undefined
      }
    >
      <SessionEventLogView
        rawData={rawData}
        logView={logView}
        isLoading={isLoading}
        hasError={!!error}
        maxEvents={maxEvents}
        forceRawView={forceRawView}
        defaultView={defaultView}
      />
    </PortalModal>
  );
};
