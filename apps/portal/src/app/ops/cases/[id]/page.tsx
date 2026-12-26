import { notFound } from 'next/navigation';
import { getOpsCaseById } from '@/lib/supabase-server';
import { CaseHitlWorkbench } from '@/components/CaseHitlWorkbench';

export const dynamic = 'force-dynamic';

export default async function OpsCaseInspectorPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { caseData, previewMode } = await getOpsCaseById(id);

  if (!caseData) {
    notFound();
  }

  return <CaseHitlWorkbench caseData={caseData} previewMode={previewMode} />;
}
