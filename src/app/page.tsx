import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero, ToolGrid } from '@/components/sections';
import { TOOLS_PATH } from '@/lib/tools';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <PageHero
      pill="Free tools for app growth"
      title="Free ASO tools for app teams"
      intro="Check keyword density in your App Store and Google Play metadata and read the text on your screenshots. No login required."
    >
      <div className="relative mt-8 flex justify-center">
        <Link href={TOOLS_PATH} className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-fg px-4 text-sm font-medium text-white hover:bg-black">
          Browse all tools <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ToolGrid />
    </PageHero>
  );
}
