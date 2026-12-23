'use client';

import NextLink from 'next/link';
import { Box, Button, Container, Typography } from '@mui/material';
import { Home as HomeIcon } from '@mui/icons-material';
import type { StatusPageProps } from '@/app/types/StatusPageProps';
import { routes } from '@/lib/routes';

export function StatusPageImpl({ code, title, description, actions }: StatusPageProps) {
  return (
    <Box component="main" id="main-content" sx={{ flex: 1 }}>
      <Container maxWidth="sm" sx={{ py: { xs: 10, md: 14 }, textAlign: 'center' }}>
        {code && (
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ display: 'block', mb: 1, letterSpacing: '0.1em' }}
          >
            {code}
          </Typography>
        )}
        <Typography
          variant="h3"
          component="h1"
          sx={{ letterSpacing: '-0.025em', lineHeight: 1.12, mb: 1.5 }}
        >
          {title}
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ mb: 4, lineHeight: 1.6, maxWidth: 420, mx: 'auto' }}
        >
          {description}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
          {actions}
          <Button
            component={NextLink}
            href={routes.home()}
            variant={actions ? 'outlined' : 'contained'}
            startIcon={<HomeIcon />}
          >
            Back to Home
          </Button>
        </Box>
      </Container>
    </Box>
  );
}
