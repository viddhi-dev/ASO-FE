import type { Metadata } from 'next';
import { ScreenshotTextTool } from '@/components/screenshot-text/ScreenshotTextTool';
import { MoreToolsSection, PageHero } from '@/components/sections';
import { OPEN_GRAPH_BASE } from '@/lib/site';
import { getTool } from '@/lib/tools';

const tool = getTool('screenshot-text');
const TITLE = 'Free App Screenshot Text Extractor for App Store & Play Store';

export const metadata: Metadata = {
  title: TITLE,
  description: tool.description,
  alternates: { canonical: tool.href },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: tool.description, url: tool.href },
};

export default function ScreenshotTextExtractorPage() {
  return (
    <>
      <PageHero
        pill="Free ASO tool for App Store & Google Play"
        title={tool.title}
        intro="Find an app or upload its screenshots to read every caption, split headlines from UI text and see which keywords your screenshots cover."
      >
        <ScreenshotTextTool />
      </PageHero>
      <MoreToolsSection current={tool.id} />
    </>
  );
}
