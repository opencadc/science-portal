'use client';

import React, { useCallback, useState } from 'react';
import { Typography, Box, Tooltip, ButtonBase, Popover, IconButton, Skeleton } from '@mui/material';
import SessionsIcon from '@mui/icons-material/MonitorOutlined';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTheme } from '@mui/material/styles';
import { UsageRing } from '@/app/components/UsageRing/UsageRing';
import { WidgetErrorNotice } from '@/app/components/WidgetErrorNotice/WidgetErrorNotice';
import { tokens } from '@/app/design-system/tokens';
import {
  USAGE_RING_SIZE,
  clampUsagePct,
  usageFillColor,
  usageTrackColor,
} from '@/app/design-system/usageMeter';
import { MAX_INTERACTIVE_SESSIONS } from '@/lib/sessions/sessionQuota';
import type { PortalErrorDescription } from '@/lib/api/describe-error';
import type { SessionQuotaWidgetProps } from '@/app/types/SessionQuotaWidgetProps';

const TITLE = 'Interactive Sessions Limit';

export function SessionQuotaPanel({
  count: knownCount,
  max,
  isLoading,
  isFetching,
  error,
  onRetry,
  onClose,
  onRefresh,
}: {
  count?: number;
  max: number;
  isLoading: boolean;
  isFetching: boolean;
  error?: PortalErrorDescription;
  onRetry?: () => void;
  onClose: () => void;
  onRefresh?: () => void;
}) {
  const theme = useTheme();
  const count = knownCount ?? 0;
  const usage = max > 0 ? clampUsagePct((count / max) * 100) : 0;
  const usedColor = usageFillColor(usage, theme);
  const trackColor = usageTrackColor(theme);
  const showError = Boolean(error) && !isLoading;

  return (
    <Box sx={{ width: '100%', maxWidth: 320, p: 2 }}>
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
        ) : (
          <Typography variant="body2" sx={{ minWidth: 0, flex: 1, fontWeight: 600 }}>
            {TITLE}
          </Typography>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
          {onRefresh && (
            <Tooltip title="Refresh sessions">
              <span>
                <IconButton
                  size="small"
                  onClick={onRefresh}
                  disabled={isLoading || isFetching}
                  aria-label="refresh sessions"
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          )}
          <IconButton size="small" onClick={onClose} aria-label="close session details">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {error && showError && (
        <WidgetErrorNotice
          error={error}
          hasStaleData={knownCount !== undefined}
          isRetrying={isFetching}
          onRetry={onRetry}
        />
      )}

      {showError && knownCount === undefined ? null : (
        <>
          <Box sx={{ mb: 1.25 }}>
            {isLoading ? (
              <Skeleton width={72} height={24} />
            ) : (
              <Typography
                variant="body1"
                sx={{ fontWeight: 600, fontFamily: tokens.typography.fontFamily.mono }}
              >
                {count} / {max}
              </Typography>
            )}
          </Box>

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
                  width: `${usage}%`,
                  minWidth: usage > 0 ? 4 : 0,
                  backgroundColor: usedColor,
                  borderRadius: tokens.borderRadius.fullCSS,
                }}
              />
            )}
          </Box>

          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {[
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
            {!isLoading && count >= max && (
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
                At the limit
              </Typography>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}

export function SessionQuotaWidgetImpl({
  count: knownCount,
  max = MAX_INTERACTIVE_SESSIONS,
  isLoading = false,
  isFetching = false,
  error,
  onRetry,
  onRefresh,
}: SessionQuotaWidgetProps) {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const count = knownCount ?? 0;
  const usage = max > 0 ? clampUsagePct((count / max) * 100) : 0;
  const usedColor = usageFillColor(usage, theme);
  const trackColor = usageTrackColor(theme);
  const ariaLabel = isLoading
    ? `${TITLE}, loading`
    : error
      ? `${TITLE} unavailable. ${error.title}. Show details.`
      : `${TITLE}, ${count} of ${max}. Show details.`;
  const tooltip =
    error && !isLoading ? `${TITLE} unavailable: ${error.title}` : `${TITLE} — click for details`;

  const handleClose = useCallback(() => {
    setAnchorEl(null);
  }, []);

  const handleToggle = useCallback((event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl((current) => (current ? null : event.currentTarget));
  }, []);

  return (
    <Box sx={{ display: 'inline-flex' }}>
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
            icon={<SessionsIcon />}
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
        <SessionQuotaPanel
          count={knownCount}
          max={max}
          isLoading={isLoading}
          isFetching={isFetching}
          error={error}
          onRetry={onRetry}
          onClose={handleClose}
          onRefresh={onRefresh}
        />
      </Popover>
    </Box>
  );
}
