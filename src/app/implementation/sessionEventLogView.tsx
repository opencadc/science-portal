'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Typography,
  Box,
  Chip,
  Alert,
  Tooltip,
  FormControlLabel,
  Checkbox,
  Paper,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Error as ErrorIcon,
  Schedule as ScheduleIcon,
  CloudDownload as CloudDownloadIcon,
  CloudDone as CloudDoneIcon,
  PlayCircle as PlayCircleIcon,
  Flag as FlagIcon,
} from '@mui/icons-material';
import type { EventType, EventReason } from '@/app/types/EventsModalProps';
import type { SessionEventLogViewProps } from '@/app/types/SessionEventLogViewProps';
import { parseEventLog } from '@/lib/sessions/parseEventLog';

/**
 * Format timestamp for display
 */
const formatTimestamp = (timestamp: string | null): string => {
  if (!timestamp) return '-';

  try {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return timestamp;
  }
};

/**
 * Get icon for event reason
 */
const getEventIcon = (reason: EventReason) => {
  switch (reason) {
    case 'Scheduled':
      return <ScheduleIcon fontSize="small" />;
    case 'Pulling':
      return <CloudDownloadIcon fontSize="small" />;
    case 'Pulled':
      return <CloudDoneIcon fontSize="small" />;
    case 'Created':
    case 'Started':
      return <PlayCircleIcon fontSize="small" />;
    case 'Failed':
    case 'BackOff':
    case 'Unhealthy':
      return <ErrorIcon fontSize="small" />;
    default:
      return <FlagIcon fontSize="small" />;
  }
};

/**
 * Get chip color for event type
 */
const getEventTypeColor = (type: EventType): 'success' | 'warning' | 'error' | 'default' => {
  switch (type) {
    case 'Normal':
      return 'success';
    case 'Warning':
      return 'warning';
    case 'Error':
      return 'error';
    default:
      return 'default';
  }
};

/**
 * Table / raw rendering of a session's Skaha events or logs.
 * Shared by the events/logs modals and the dedicated pages.
 */
export const SessionEventLogViewImpl: React.FC<SessionEventLogViewProps> = ({
  rawData,
  logView,
  isLoading = false,
  hasError = false,
  maxEvents = 100,
  forceRawView = false,
  defaultView = 'table',
}) => {
  const theme = useTheme();
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));
  const [showRawView, setShowRawView] = useState(forceRawView || defaultView === 'raw');

  // Whitespace-only bodies (e.g. "\n") count as empty — the endpoint returns
  // 200 before the container has produced output.
  const hasRawContent = !!rawData?.trim();

  const { events, hasParseErrors: parseError } = useMemo(() => {
    if (!rawData) return { events: [], hasParseErrors: false };
    return parseEventLog(rawData);
  }, [rawData]);

  const sortedEvents = useMemo(() => {
    return [...events]
      .sort((a, b) => {
        const timeA = a.lastTime || a.firstTime || '';
        const timeB = b.lastTime || b.firstTime || '';
        return timeB.localeCompare(timeA);
      })
      .slice(0, maxEvents);
  }, [events, maxEvents]);

  useEffect(() => {
    if (parseError && !showRawView) {
      setShowRawView(true);
    }
  }, [parseError, showRawView]);

  const isLogsView = logView === 'logs';

  if (isLoading) return null;

  return (
    <>
      {/* View toggle and parse error warning (hidden when parsing is disabled) */}
      {!forceRawView && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: 2,
          }}
        >
          <FormControlLabel
            control={
              <Checkbox
                checked={showRawView}
                onChange={(e) => setShowRawView(e.target.checked)}
                color="primary"
              />
            }
            label="Raw view"
          />
          {parseError && !showRawView && (
            <Alert severity="warning" sx={{ flex: 1, ml: 2 }}>
              Some events could not be parsed. Enable raw view to see all data.
            </Alert>
          )}
        </Box>
      )}

      {/* Raw view display */}
      {showRawView && hasRawContent && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            backgroundColor:
              theme.palette.mode === 'dark' ? theme.palette.grey[900] : theme.palette.grey[50],
          }}
        >
          <Typography
            component="pre"
            variant="body2"
            sx={{
              fontFamily: 'monospace',
              fontSize: '0.875rem',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              m: 0,
            }}
          >
            {rawData}
          </Typography>
        </Paper>
      )}

      {/* Raw view empty state: the endpoint can return 200 with an empty body
          (e.g. logs of a container that hasn't started), which would otherwise
          leave the view blank. */}
      {!hasError && showRawView && !hasRawContent && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            py: 4,
          }}
        >
          <Typography variant="h6" gutterBottom>
            {isLogsView ? 'No logs available' : 'No events available'}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
            }}
          >
            {isLogsView
              ? 'The container has not produced any output yet.'
              : 'No container events have been recorded for this session yet.'}
          </Typography>
        </Box>
      )}

      {/* Table view display */}
      {!hasError && !showRawView && sortedEvents.length === 0 && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            py: 4,
          }}
        >
          <Typography variant="h6" gutterBottom>
            No events available
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
            }}
          >
            No container events have been recorded for this session yet.
          </Typography>
        </Box>
      )}

      {!showRawView && sortedEvents.length > 0 && (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Reason</TableCell>
                {!isTablet && <TableCell>Message</TableCell>}
                <TableCell>First Time</TableCell>
                <TableCell>Last Time</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedEvents.map((event) => (
                <TableRow key={event.id} hover>
                  <TableCell>
                    <Chip
                      label={event.type}
                      color={getEventTypeColor(event.type)}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                      }}
                    >
                      {getEventIcon(event.reason)}
                      <Typography variant="body2">{event.reason}</Typography>
                    </Box>
                  </TableCell>
                  {!isTablet && (
                    <TableCell>
                      <Tooltip title={event.message} placement="top">
                        <Typography
                          variant="body2"
                          sx={{
                            maxWidth: 400,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {event.message}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                  )}
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      {formatTimestamp(event.firstTime)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'text.secondary',
                      }}
                    >
                      {formatTimestamp(event.lastTime)}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
    </>
  );
};
