import { listDlqJobs } from '@/lib/supabase-server';
import { DlqConsole } from '@/components/DlqConsole';

export const dynamic = 'force-dynamic';

export default async function OpsDlqPage() {
  const { jobs, previewMode } = await listDlqJobs();
  return <DlqConsole initialJobs={jobs} previewMode={previewMode} />;
}
