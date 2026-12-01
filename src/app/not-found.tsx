import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/ui';
import { TOOLS_PATH } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={<Compass className="size-8 text-disabled" aria-hidden />}
        title="Page not found"
        message="The page you requested does not exist."
        action={
          <Link href={TOOLS_PATH} className="text-sm font-medium text-accent-text hover:underline">
            Back to all tools
          </Link>
        }
      />
    </div>
  );
}
