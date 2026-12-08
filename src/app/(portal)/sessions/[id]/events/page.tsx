import type { Metadata } from 'next';
import { SessionLogPage } from '@/lib/features/sessions/SessionLogPage';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Events · ${id}` };
}

export default async function SessionEventsPage({ params }: Props) {
  const { id } = await params;
  return <SessionLogPage sessionId={id} logView="events" />;
}
