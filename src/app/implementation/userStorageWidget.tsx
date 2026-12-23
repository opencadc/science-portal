'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Typography, Box, Skeleton, Tooltip, Popover, IconButton, ButtonBase } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import StorageIcon from '@mui/icons-material/FolderOutlined';
import { useTheme } from '@mui/material/styles';
import type { UserStorageWidgetProps } from '@/app/types/UserStorageWidgetProps';
import type { StorageData } from '@/lib/storage/parseVOSpaceXML';
import type { PortalErrorDescription } from '@/lib/api/describe-error';
import { WidgetErrorNotice } from '@/app/components/WidgetErrorNotice/WidgetErrorNotice';
import { UsageRing } from '@/app/components/UsageRing/UsageRing';
import { tokens } from '@/app/design-system/tokens';
import { USAGE_RING_SIZE, usageFillColor, usageTrackColor } from '@/app/design-system/usageMeter';
import { formatRelativeToNow } from '@/lib/utils/relative-time';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

/** Decimal units (1 GB = 10^9 bytes), the way production quotas are set. */
const convertToFileSize = (bytes: number): string => {
  if (!bytes || bytes === 0) return '0 B';
  const thresh = 1000;
  if (Math.abs(bytes) < thresh) return `${bytes} B`;

  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let u = -1;
  let size = bytes;

  do {
    size /= thresh;
    ++u;
  } while (Math.abs(size) >= thresh && u < units.length - 1);

  return `${size.toFixed(size < 10 ? 2 : 1)} ${units[u]}`;
};

/**
 * Parse storage API `date` as a UTC instant (VOSpace node date for used size / totals).
 * Naive `YYYY-MM-DD …` values are treated as UTC wall time, not local.
 */
const parseStorageApiUtc = (raw: string): dayjs.Dayjs | null => {
  const s = raw.trim();
  if (!s) return null;

  const utcLiteral = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?\s*UTC$/i);
  if (utcLiteral) {
    const stamp = `${utcLiteral[1]} ${utcLiteral[2]}${utcLiteral[3] ?? ''}`;
    const fmt = utcLiteral[3] ? 'YYYY-MM-DD HH:mm:ss.SSS' : 'YYYY-MM-DD HH:mm:ss';
    const d = dayjs.utc(stamp, fmt);
    return d.isValid() ? d : null;
  }

  if (/[zZ]$|[+-]\d{2}:\d{2}$|[+-]\d{4}$/.test(s)) {
    const d = dayjs(s);
    return d.isValid() ? d.utc() : null;
  }

  const naive = s.match(/^(\d{4}-\d{2}-\d{2})([ T])(\d{2}:\d{2}:\d{2})(\.\d+)?$/);
  if (naive) {
    const stamp = `${naive[1]} ${naive[3]}${naive[4] ?? ''}`;
    const fmt = naive[4] ? 'YYYY-MM-DD HH:mm:ss.SSS' : 'YYYY-MM-DD HH:mm:ss';
    const d = dayjs.utc(stamp, fmt);
    return d.isValid() ? d : null;
  }

  const loose = dayjs.utc(s);
  if (loose.isValid()) return loose;

  const localFallback = dayjs(s);
  return localFallback.isValid() ? localFallback : null;
};

const formatStorageDateLocalDefault = (raw: string): string => {
  const instant = parseStorageApiUtc(raw);
  if (!instant) return 'Unknown';

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(instant.toDate());
};

const formatRelativeStorageModified = (raw: string, nowMs: number): string => {
  const instant = parseStorageApiUtc(raw);
  if (!instant) return 'Unknown';
  return formatRelativeToNow(instant.valueOf(), nowMs);
};

function displayStoragePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return '';
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

function formatUsagePct(usage: number): string {
  if (usage > 0 && usage < 0.1) return '<0.1%';
  return `${usage.toFixed(usage < 10 ? 1 : 0)}%`;
}

/** Text for used / limit / percentage. Values the service left out are named, not shown as 0. */
function storageLabels(
  data: StorageData | null,
  fileSizeFormatter: (bytes: number) => string,
): { primary: string; secondary: string } {
  const size = data?.size ?? null;
  const quota = data?.quota ?? null;
  const usage = data?.usage ?? null;
  if (size === null) {
    return {
      primary: 'Usage not reported',
      secondary: quota === null ? '' : `quota ${fileSizeFormatter(quota)}`,
    };
  }
  if (quota === null || usage === null) {
    return { primary: `${fileSizeFormatter(size)} used`, secondary: 'no quota reported' };
  }
  return {
    primary: `${formatUsagePct(usage)} full`,
    secondary: `${fileSizeFormatter(size)} / ${fileSizeFormatter(quota)}`,
  };
}

type StorageDetailsPanelProps = {
  isLoading?: boolean;
  data?: StorageData | null;
  emptyMessage?: string;
  dateFormatter?: (date: string) => string;
  fileSizeFormatter?: (bytes: number) => string;
};

export function StorageDetailsPanel({
  isLoading = false,
  data = null,
  emptyMessage = 'No storage data available',
  dateFormatter = formatStorageDateLocalDefault,
  fileSizeFormatter = convertToFileSize,
  onClose,
  onRefresh,
  isFetching = false,
  error,
  onRetry,
}: StorageDetailsPanelProps & {
  onClose?: () => void;
  onRefresh?: () => void;
  isFetching?: boolean;
  error?: PortalErrorDescription;
  onRetry?: () => void;
}) {
  const theme = useTheme();
  const [relativeNowMs, setRelativeNowMs] = useState(() => Date.now());
  const displayData = isLoading ? null : data;
  const usage = displayData?.usage ?? 0;
  const hasUsage = displayData?.usage != null;
  const labels = storageLabels(displayData, fileSizeFormatter);
  const usedColor = usageFillColor(usage, theme);
  const trackColor = usageTrackColor(theme);
  const usedPct = Math.min(100, Math.max(0, usage));
  const pathLabel = displayData?.path ? displayStoragePath(displayData.path) : null;

  const sizeTotalsModifiedAbsolute = useMemo(() => {
    return displayData?.date ? dateFormatter(displayData.date) : null;
  }, [displayData?.date, dateFormatter]);

  const sizeTotalsModifiedRelative = useMemo(() => {
    return displayData?.date
      ? formatRelativeStorageModified(displayData.date, relativeNowMs)
      : null;
  }, [displayData?.date, relativeNowMs]);

  useEffect(() => {
    if (!displayData?.date) return;
    setRelativeNowMs(Date.now());
    const intervalId = window.setInterval(() => setRelativeNowMs(Date.now()), 60000);
    return () => window.clearInterval(intervalId);
  }, [displayData?.date]);

  return (
    <Box sx={{ width: '100%', maxWidth: 320, p: 2 }}>
      {(pathLabel || onClose || onRefresh) && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 1,
            mb: 1.25,
          }}
        >
          {isLoading ? (
            <Skeleton width="75%" height={20} sx={{ flex: 1 }} />
          ) : pathLabel ? (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ minWidth: 0, flex: 1, wordBreak: 'break-all' }}
            >
              <Box component="span" sx={{ fontWeight: 600 }}>
                Path:{' '}
              </Box>
              <Box
                component="span"
                sx={{
                  fontFamily: tokens.typography.fontFamily.mono,
                  fontWeight: 400,
                  color: 'text.primary',
                }}
              >
                {pathLabel}
              </Box>
            </Typography>
          ) : (
            <Box sx={{ flex: 1 }} />
          )}
          {(onClose || onRefresh) && (
            <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
              {onRefresh && (
                <Tooltip title="Refresh storage">
                  <span>
                    <IconButton
                      size="small"
                      onClick={onRefresh}
                      disabled={isLoading || isFetching}
                      aria-label="refresh storage"
                    >
                      <RefreshIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
              {onClose && (
                <IconButton size="small" onClick={onClose} aria-label="close storage details">
                  <CloseIcon fontSize="small" />
                </IconButton>
              )}
            </Box>
          )}
        </Box>
      )}

      {error && !isLoading && (
        <WidgetErrorNotice
          error={error}
          hasStaleData={Boolean(displayData)}
          isRetrying={isFetching}
          onRetry={onRetry}
        />
      )}

      {error && !displayData && !isLoading ? null : !displayData && !isLoading ? (
        <Typography variant="body2" color="text.secondary">
          {emptyMessage}
        </Typography>
      ) : (
        <>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 1,
              mb: 1.25,
            }}
          >
            {isLoading ? (
              <>
                <Skeleton width={88} height={24} />
                <Skeleton width={140} height={20} />
              </>
            ) : (
              <>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>
                  {labels.primary}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontFamily: tokens.typography.fontFamily.mono }}
                >
                  {labels.secondary}
                </Typography>
              </>
            )}
          </Box>

          {(isLoading || hasUsage) && (
            <Box
              aria-hidden
              sx={{
                height: 8,
                borderRadius: tokens.borderRadius.fullCSS,
                overflow: 'hidden',
                display: 'flex',
                backgroundColor: trackColor,
                mb: 1.25,
              }}
            >
              {isLoading ? (
                <Skeleton variant="rectangular" width="100%" height={8} />
              ) : (
                <Box
                  sx={{
                    width: `${usedPct}%`,
                    minWidth: usedPct > 0 ? 4 : 0,
                    backgroundColor: usedColor,
                    borderRadius: tokens.borderRadius.fullCSS,
                  }}
                />
              )}
            </Box>
          )}

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {(isLoading || hasUsage) &&
                [
                  { key: 'used', label: 'Used', color: usedColor },
                  { key: 'available', label: 'Available', color: trackColor },
                ].map((item) => (
                  <Box key={item.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '2px',
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {item.label}
                    </Typography>
                  </Box>
                ))}
            </Box>
            {sizeTotalsModifiedRelative &&
              sizeTotalsModifiedRelative !== 'Unknown' &&
              !isLoading && (
                <Tooltip
                  title={sizeTotalsModifiedAbsolute ? `${sizeTotalsModifiedAbsolute}` : 'Unknown'}
                >
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{ flexShrink: 0, textAlign: 'right' }}
                  >
                    Modified {sizeTotalsModifiedRelative}
                  </Typography>
                </Tooltip>
              )}
          </Box>
        </>
      )}
    </Box>
  );
}

export const UserStorageWidgetImpl = React.forwardRef<HTMLDivElement, UserStorageWidgetProps>(
  (
    {
      title = 'Home Storage',
      isLoading = false,
      isFetching = false,
      data = null,
      error,
      onRetry,
      onRefresh,
      showRefreshButton = true,
      emptyMessage = 'No storage data available',
      dateFormatter = formatStorageDateLocalDefault,
      fileSizeFormatter = convertToFileSize,
    },
    ref,
  ) => {
    const theme = useTheme();
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const open = Boolean(anchorEl);

    const usage = data?.usage ?? 0;
    const usedColor = usageFillColor(usage, theme);
    const trackColor = usageTrackColor(theme);
    const labels = storageLabels(data, fileSizeFormatter);
    const summary = data
      ? [labels.primary, labels.secondary].filter(Boolean).join(', ')
      : 'no data';

    const ariaLabel = isLoading
      ? `${title}, loading`
      : error
        ? `${title} unavailable. ${error.title}. Show details.`
        : `${title}, ${summary}. Show details.`;
    const tooltip =
      error && !isLoading ? `${title} unavailable: ${error.title}` : `${title} — click for details`;

    const handleClose = useCallback(() => {
      setAnchorEl(null);
    }, []);

    const handleToggle = useCallback((event: React.MouseEvent<HTMLElement>) => {
      setAnchorEl((current) => (current ? null : event.currentTarget));
    }, []);

    return (
      <Box ref={ref} sx={{ display: 'inline-flex' }}>
        <Tooltip title={open ? '' : tooltip} disableHoverListener={open}>
          <ButtonBase
            onClick={handleToggle}
            aria-label={ariaLabel}
            aria-haspopup="dialog"
            aria-expanded={open}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: USAGE_RING_SIZE,
              height: USAGE_RING_SIZE,
              minHeight: USAGE_RING_SIZE,
              p: 0,
              borderRadius: '50%',
              color: 'text.primary',
              transition: `transform ${tokens.transitions.press.duration} ${tokens.transitions.easing.easeOut}, background-color ${tokens.transitions.duration.fastCSS} ${tokens.transitions.easing.emphasized}`,
              '&:hover': {
                backgroundColor: theme.palette.action.hover,
              },
              '&:active': {
                transform: `scale(${tokens.transitions.press.scale})`,
              },
              '@media (prefers-reduced-motion: reduce)': {
                '&:active': { transform: 'none' },
              },
            }}
          >
            <UsageRing
              usage={usage}
              isLoading={isLoading}
              hasError={Boolean(error)}
              usedColor={usedColor}
              trackColor={trackColor}
              icon={<StorageIcon />}
            />
          </ButtonBase>
        </Tooltip>

        <Popover
          open={open}
          anchorEl={anchorEl}
          onClose={handleClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: { overflow: 'visible', width: 320 },
            },
          }}
        >
          <StorageDetailsPanel
            isLoading={isLoading}
            isFetching={isFetching}
            data={data}
            emptyMessage={emptyMessage}
            dateFormatter={dateFormatter}
            fileSizeFormatter={fileSizeFormatter}
            error={error}
            onRetry={onRetry}
            onClose={handleClose}
            onRefresh={showRefreshButton ? onRefresh : undefined}
          />
        </Popover>
      </Box>
    );
  },
);

UserStorageWidgetImpl.displayName = 'UserStorageWidgetImpl';
