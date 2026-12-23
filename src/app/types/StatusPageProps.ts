import type { ReactNode } from 'react';

export interface StatusPageProps {
  /** Small label above the title, e.g. "404". */
  code?: string;
  title: string;
  description: string;
  /** Extra actions shown before the "Back to Home" button (e.g. "Try again"). */
  actions?: ReactNode;
}
