'use client';

import { Button, Container, Typography } from '@mui/material';
import type { SignInPromptProps } from '@/app/types/SignInPromptProps';
import { useSignIn } from '@/lib/hooks/useSignIn';

export function SignInPromptImpl({
  title = 'Sign in to continue',
  description,
  size = 'page',
}: SignInPromptProps) {
  const { signIn, isPending } = useSignIn();
  const isPage = size === 'page';

  return (
    <Container
      maxWidth="sm"
      sx={{ py: isPage ? { xs: 10, md: 14 } : { xs: 6, md: 8 }, textAlign: 'center' }}
    >
      <Typography
        variant={isPage ? 'h3' : 'h5'}
        component="h1"
        sx={{ letterSpacing: '-0.025em', lineHeight: 1.12, mb: 1.5 }}
      >
        {title}
      </Typography>
      <Typography
        variant={isPage ? 'body1' : 'body2'}
        color="text.secondary"
        sx={{ mb: isPage ? 4 : 3, lineHeight: 1.6, maxWidth: 420, mx: 'auto' }}
      >
        {description}
      </Typography>
      <Button
        variant="contained"
        size={isPage ? 'large' : 'medium'}
        disabled={isPending}
        onClick={signIn}
        aria-label="Sign in"
      >
        {isPending ? 'Signing in…' : 'Sign in'}
      </Button>
    </Container>
  );
}
