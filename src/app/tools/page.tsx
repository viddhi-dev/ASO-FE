import type { Metadata } from 'next';
import { PageHero, ToolGrid } from '@/components/sections';
import { OPEN_GRAPH_BASE } from '@/lib/site';
import { TOOLS_PATH } from '@/lib/tools';

const DESCRIPTION = 'All free ASO Toolkit tools for App Store and Google Play: keyword density checker and screenshot text extractor.';

export const metadata: Metadata = {
  title: 'All ASO tools',
  description: DESCRIPTION,
  alternates: { canonical: TOOLS_PATH },
  openGraph: { ...OPEN_GRAPH_BASE, title: 'All ASO tools', description: DESCRIPTION, url: TOOLS_PATH },
};

/** Tools hub: one card per tool. */
export default function ToolsPage() {
  return (
    <PageHero pill="Free tools for app growth" title="All tools" intro="Free ASO and growth tools for app teams. No login required.">
      <ToolGrid />
    </PageHero>
  );
}
