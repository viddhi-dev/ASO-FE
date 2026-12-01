import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';
import { TOOLS, TOOLS_PATH } from '@/lib/tools';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl(TOOLS_PATH), changeFrequency: 'weekly', priority: 0.8 },
    ...TOOLS.map((t) => ({ url: absoluteUrl(t.href), changeFrequency: 'weekly' as const, priority: 0.9 })),
  ];
}
