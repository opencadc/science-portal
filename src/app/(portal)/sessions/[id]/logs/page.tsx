import type { Metadata } from 'next';
import { SessionLogPage } from '@/lib/features/sessions/SessionLogPage';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Logs · ${id}` };
}

export default async function SessionLogsPage({ params }: Props) {
  const { id } = await params;
  return <SessionLogPage sessionId={id} logView="logs" />;
}
