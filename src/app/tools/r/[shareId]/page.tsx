import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SharedReportView } from '@/components/export/SharedReportView';

// Shared reports are user content: never indexed (plan section 9), and not in the sitemap.
export const metadata: Metadata = {
  title: 'Shared ASO report',
  robots: { index: false, follow: false },
};

async function SharedReport({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  return <SharedReportView shareId={shareId} />;
}

export default function SharedReportPage({ params }: PageProps<'/tools/r/[shareId]'>) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-10">
      <h1 className="mb-6 text-2xl font-semibold text-fg">Shared ASO report</h1>
      <Suspense fallback={<p className="py-16 text-center text-sm text-fg-3">Loading the shared report…</p>}>
        <SharedReport params={params} />
      </Suspense>
    </section>
  );
}
