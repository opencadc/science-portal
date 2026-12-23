'use client';

import { Alert, AlertTitle, Button, Typography } from '@mui/material';
import type { PortalErrorDescription } from '@/lib/api/describe-error';

type WidgetErrorNoticeProps = {
  error: PortalErrorDescription;
  /** Older data is still shown below the notice. */
  hasStaleData?: boolean;
  isRetrying?: boolean;
  onRetry?: () => void;
};

/** Failed-load notice for the header popovers (home storage, session limit). */
export function WidgetErrorNotice({
  error,
  hasStaleData = false,
  isRetrying = false,
  onRetry,
}: WidgetErrorNoticeProps) {
  return (
    <Alert severity="error" sx={{ mb: hasStaleData ? 1.5 : 0, wordBreak: 'break-word' }}>
      <AlertTitle sx={{ fontSize: 'body2.fontSize' }}>{error.title}</AlertTitle>
      <Typography variant="body2">{error.advice}</Typography>
      {error.detail && (
        <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.75 }}>
          {error.detail}
        </Typography>
      )}
      {hasStaleData && (
        <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 600 }}>
          The numbers below are out of date.
        </Typography>
      )}
      {onRetry && (
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          onClick={onRetry}
          disabled={isRetrying}
          sx={{ mt: 1 }}
        >
          {isRetrying ? 'Trying…' : 'Try again'}
        </Button>
      )}
    </Alert>
  );
}
