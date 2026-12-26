import { notFound } from 'next/navigation';
import { getCaseByToken } from '@/lib/supabase-server';
import { ClientPortalWorkspace } from '@/components/ClientPortalWorkspace';

export const dynamic = 'force-dynamic';

export default async function TokenizedClientPortalPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { caseData, previewMode } = await getCaseByToken(token);

  if (!caseData) {
    notFound();
  }

  return <ClientPortalWorkspace token={token} caseData={caseData} previewMode={previewMode} />;
}
