import { StatusPageImpl } from '@/app/implementation/statusPage';
import type { StatusPageProps } from '@/app/types/StatusPageProps';

/**
 * Full-page status message (404, error) with a "Back to Home" button.
 */
export const StatusPage = (props: StatusPageProps) => {
  return <StatusPageImpl {...props} />;
};
