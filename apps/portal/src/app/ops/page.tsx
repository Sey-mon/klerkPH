import { listOpsCases } from '@/lib/supabase-server';
import { OpsPipelineConsole } from '@/components/OpsPipelineConsole';

export const dynamic = 'force-dynamic';

export default async function OpsPipelinePage() {
  const { cases, previewMode } = await listOpsCases();
  return <OpsPipelineConsole initialCases={cases} previewMode={previewMode} />;
}
