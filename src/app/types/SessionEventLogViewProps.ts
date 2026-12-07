import type { SessionLogView } from '@/lib/sessions/skahaLinks';

/**
 * Props for the SessionEventLogView component
 */
export interface SessionEventLogViewProps {
  /**
   * Raw plain-text body from Skaha (`view=events` or `view=logs`)
   */
  rawData: string | undefined;

  /**
   * Which Skaha log the data came from. Drives empty-state copy.
   */
  logView: SessionLogView;

  /**
   * Initial load in progress; nothing is rendered until it finishes
   */
  isLoading?: boolean;

  /**
   * Whether the fetch failed (hides empty states)
   */
  hasError?: boolean;

  /**
   * Maximum number of events to display in the table
   */
  maxEvents?: number;

  /**
   * Force raw view mode (hides the parsing toggle)
   */
  forceRawView?: boolean;

  /**
   * Default view mode (table or raw)
   */
  defaultView?: 'table' | 'raw';
}
