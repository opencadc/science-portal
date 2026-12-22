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

/**
 * "Open" + "Copy Skaha API URL" header buttons for session events/logs.
 *
 * CANFAR mode: opening goes through the access service's SSO hand-off so the
 * new tab holds a `CADC_SSO` cookie when it lands on Skaha.
 *
 * OIDC mode: SKA IAM tokens cannot be turned into a cookie, so a new tab on
 * Skaha would get a 401. It opens the portal's own API route instead, which
 * adds the token server-side and returns the same plain text.
 */
export const SkahaApiLinkActionsImpl: React.FC<SkahaApiLinkActionsProps> = ({
  sessionId,
  logView,
}) => {
  const { skahaApiUrl, useCanfar } = usePublicRuntimeConfig();
  const { sessions: sessionRoutes } = useApiRoutes();
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);

  const apiUrl = buildSkahaSessionViewUrl(skahaApiUrl, sessionId, logView);
  const noun = logView === 'logs' ? 'logs' : 'events';

  useEffect(() => {
    if (!copied) return;
    const timeoutId = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => window.clearTimeout(timeoutId);
  }, [copied]);

  const handleOpen = useCallback(async () => {
    if (!apiUrl) return;
    // Open synchronously inside the click so popup blockers allow it, then
    // point it at the SSO URL once we have it.
    const win = window.open('', '_blank');
    if (!win) return;
    win.opener = null;
    setOpening(true);
    try {
      win.location.href = await getSsoHandoffUrl(apiUrl);
    } catch (error) {
      console.error('SSO hand-off failed; opening Skaha without it:', error);
      win.location.href = apiUrl;
    } finally {
      setOpening(false);
    }
  }, [apiUrl]);

  const handleCopy = useCallback(async () => {
    if (!apiUrl) return;
    try {
      await navigator.clipboard.writeText(apiUrl);
      setCopied(true);
    } catch (error) {
      console.error('Failed to copy Skaha API URL:', error);
    }
  }, [apiUrl]);

  if (!apiUrl) return null;

  const copyTooltip = copied ? (
    'Copied'
  ) : (
    <Box>
      <Typography variant="body2" component="div" sx={{ fontWeight: 600, mb: 0.5 }}>
        Copy Skaha API URL
      </Typography>
      <Typography variant="caption" component="div" sx={{ wordBreak: 'break-all', mb: 0.5 }}>
        {apiUrl}
      </Typography>
      <Typography variant="caption" component="div">
        {useCanfar
          ? 'Calling Skaha directly requires authentication: a canfar.net login cookie (“Open in Skaha” sets one), an Authorization: Bearer token, or a CADC certificate.'
          : `Calling Skaha directly requires authentication: send your SKA IAM access token as an Authorization: Bearer header. This URL will not work in a browser tab; use “Open raw ${noun}” instead.`}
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
            href={sessionRoutes[logView](sessionId)}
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
          aria-label={`copy skaha ${noun} url`}
          onClick={() => void handleCopy()}
          size="small"
        >
          {copied ? <CheckIcon color="success" /> : <ContentCopyIcon />}
        </IconButton>
      </Tooltip>
    </>
  );
};
