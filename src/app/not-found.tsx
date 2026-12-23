import type { Metadata } from 'next';
import { PortalLayout } from '@/app/components/PortalLayout/PortalLayout';
import { StatusPage } from '@/app/components/StatusPage/StatusPage';

export const metadata: Metadata = {
  title: 'Page not found',
};

/**
 * Root 404. Unmatched URLs always use the root `not-found` (not one inside a
 * route group), so it wraps itself in the portal shell.
 */
export default function NotFound() {
  return (
    <PortalLayout>
      <StatusPage
        code="404"
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
      />
    </PortalLayout>
  );
}
