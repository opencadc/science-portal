'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import type { SkahaApiLinkActionsProps } from '@/app/types/SkahaApiLinkActionsProps';
import { useApiRoutes } from '@/lib/hooks/useApiRoutes';
import { usePublicRuntimeConfig } from '@/lib/providers/PublicRuntimeConfigProvider';
import { getSsoHandoffUrl } from '@/lib/api/login';
import { buildSkahaSessionViewUrl } from '@/lib/sessions/skahaLinks';

const COPIED_RESET_MS = 2000;

function absoluteUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  return new URL(path, window.location.origin).toString();
}

/**
 * "Open" + "Copy" header buttons for session events/logs.
 *
 * CANFAR mode: opening goes through the access service's SSO hand-off so the
 * new tab holds a `CADC_SSO` cookie when it lands on Skaha. Copy offers the
 * Skaha API URL.
 *
 * OIDC mode: SKA IAM tokens cannot be turned into a cookie, so a browser tab
 * on Skaha gets a 401. Open and copy use the portal API route instead. That
 * route adds the Bearer token from the NextAuth session and returns the same
 * plain text.
 */
export const SkahaApiLinkActionsImpl: React.FC<SkahaApiLinkActionsProps> = ({
  sessionId,
  logView,
}) => {
  const { skahaApiUrl, useCanfar } = usePublicRuntimeConfig();
  const { sessions: sessionRoutes } = useApiRoutes();
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);

  const skahaUrl = buildSkahaSessionViewUrl(skahaApiUrl, sessionId, logView);
  const portalApiPath = sessionRoutes[logView](sessionId);
  const noun = logView === 'logs' ? 'logs' : 'events';
  const copyUrl = useCanfar ? skahaUrl : absoluteUrl(portalApiPath);

  useEffect(() => {
    if (!copied) return;
    const timeoutId = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => window.clearTimeout(timeoutId);
  }, [copied]);

  const handleOpen = useCallback(async () => {
    if (!skahaUrl) return;
    // Open synchronously inside the click so popup blockers allow it, then
    // point it at the SSO URL once we have it.
    const win = window.open('', '_blank');
    if (!win) return;
    win.opener = null;
    setOpening(true);
    try {
      win.location.href = await getSsoHandoffUrl(skahaUrl);
    } catch (error) {
      console.error('SSO hand-off failed; opening Skaha without it:', error);
      win.location.href = skahaUrl;
    } finally {
      setOpening(false);
    }
  }, [skahaUrl]);

  const handleCopy = useCallback(async () => {
    if (!copyUrl) return;
    try {
      await navigator.clipboard.writeText(copyUrl);
      setCopied(true);
    } catch (error) {
      console.error('Failed to copy API URL:', error);
    }
  }, [copyUrl]);

  if (!copyUrl) return null;

  const copyTooltip = copied ? (
    'Copied'
  ) : (
    <Box>
      <Typography variant="body2" component="div" sx={{ fontWeight: 600, mb: 0.5 }}>
        {useCanfar ? 'Copy Skaha API URL' : 'Copy portal API URL'}
      </Typography>
      <Typography variant="caption" component="div" sx={{ wordBreak: 'break-all', mb: 0.5 }}>
        {copyUrl}
      </Typography>
      <Typography variant="caption" component="div">
        {useCanfar
          ? 'Calling Skaha directly requires authentication: a canfar.net login cookie (“Open in Skaha” sets one), an Authorization: Bearer token, or a CADC certificate.'
          : 'This portal URL uses your Science Portal login and returns the same plain text. A browser tab cannot call Skaha directly.'}
      </Typography>
    </Box>
  );

  return (
    <>
      {useCanfar ? (
        <Tooltip title={`Open ${noun} in Skaha (signs this browser in to canfar.net)`}>
          <span>
            <IconButton
              aria-label={`open ${noun} in skaha`}
              onClick={() => void handleOpen()}
              disabled={opening}
              size="small"
            >
              <OpenInNewIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : (
        <Tooltip title={`Open raw ${noun}`}>
          <IconButton
            component="a"
            href={portalApiPath}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`open raw ${noun}`}
            size="small"
          >
            <OpenInNewIcon />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title={copyTooltip}>
        <IconButton
          aria-label={useCanfar ? `copy skaha ${noun} url` : `copy ${noun} api url`}
          onClick={() => void handleCopy()}
          size="small"
        >
          {copied ? <CheckIcon color="success" /> : <ContentCopyIcon />}
        </IconButton>
      </Tooltip>
    </>
  );
};
