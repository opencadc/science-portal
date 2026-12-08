'use client';

import { useEffect } from 'react';
import { Button } from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import { StatusPage } from '@/app/components/StatusPage/StatusPage';

/**
 * Error boundary for portal pages. Renders inside `(portal)/layout.tsx`, so the
 * app bar stays usable.
 */
export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Portal page error:', error);
  }, [error]);

  return (
    <StatusPage
      title="Something went wrong"
      description="This page hit an unexpected error. Try again, or go back to the home page."
      actions={
        <Button variant="contained" startIcon={<RefreshIcon />} onClick={reset}>
          Try again
        </Button>
      }
    />
  );
}
