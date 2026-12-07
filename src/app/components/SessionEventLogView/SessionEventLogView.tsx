import { SessionEventLogViewImpl } from '@/app/implementation/sessionEventLogView';
import type { SessionEventLogViewProps } from '@/app/types/SessionEventLogViewProps';

/**
 * Table / raw view of a session's Skaha events or logs.
 *
 * @example
 * ```tsx
 * <SessionEventLogView rawData={data} logView="events" isLoading={isLoading} />
 * ```
 */
export const SessionEventLogView = (props: SessionEventLogViewProps) => {
  return <SessionEventLogViewImpl {...props} />;
};
