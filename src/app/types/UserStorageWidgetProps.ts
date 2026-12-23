import type { PortalErrorDescription } from '@/lib/api/describe-error';
import type { StorageData } from '@/lib/storage/parseVOSpaceXML';

export interface UserStorageWidgetProps {
  title?: string;
  isLoading?: boolean;
  isFetching?: boolean;
  data?: StorageData | null;
  /** Failed load. With `data` present, that data is shown as out of date. */
  error?: PortalErrorDescription;
  /** Adds "Try again" to the error notice. */
  onRetry?: () => void;
  onRefresh?: () => void;
  showRefreshButton?: boolean;
  emptyMessage?: string;
  dateFormatter?: (date: string) => string;
  fileSizeFormatter?: (bytes: number) => string;
}
