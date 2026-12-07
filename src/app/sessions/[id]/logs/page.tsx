import { SessionLogPage } from '@/lib/features/sessions/SessionLogPage';

export default async function SessionLogsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SessionLogPage sessionId={id} logView="logs" />;
}
