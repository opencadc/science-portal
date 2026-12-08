import { PortalLayout } from '@/app/components/PortalLayout/PortalLayout';

/**
 * Shell for all portal pages: app bar (with login modal), logout reset.
 * Pages that need a different shell go in another route group, e.g. `(bare)`.
 */
export default function PortalGroupLayout({ children }: { children: React.ReactNode }) {
  return <PortalLayout>{children}</PortalLayout>;
}
