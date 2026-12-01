import type { Metadata } from 'next';
import { KeywordDensityTool } from '@/components/keyword-density/KeywordDensityTool';
import { MoreToolsSection, PageHero } from '@/components/sections';
import { OPEN_GRAPH_BASE } from '@/lib/site';
import { getTool } from '@/lib/tools';

const tool = getTool('keyword-density');
const TITLE = 'Free ASO Keyword Density Checker for App Store & Play Store';

export const metadata: Metadata = {
  title: TITLE,
  description: tool.description,
  alternates: { canonical: tool.href },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: tool.description, url: tool.href },
};

export default function KeywordDensityCheckerPage() {
  return (
    <>
      <PageHero
        pill="Free ASO tool for App Store & Google Play"
        title={tool.title}
        intro="Paste your app title, subtitle and description to see 1, 2 and 3-word keyword density, character use per field and keyword stuffing warnings."
      >
        <KeywordDensityTool />
      </PageHero>
      <MoreToolsSection current={tool.id} />
    </>
  );
}
