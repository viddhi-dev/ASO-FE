import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';
import { TOOLS, TOOLS_PATH } from '@/lib/tools';
import { ApiStatus } from './ApiStatus';
import { Logo } from './Logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-stroke-subtle bg-page-alt">
      <div className="mx-auto max-w-[1440px] border-x border-stroke-subtle px-5 py-12 sm:px-10 lg:px-14">
        <div className="flex flex-col gap-10 md:flex-row md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-fg-3">Free ASO tools for App Store and Google Play teams. No login required.</p>
          </div>
          <nav aria-label="Footer">
            <p className="text-xs font-medium tracking-wide text-caption uppercase">Tools</p>
            <ul className="mt-3 space-y-2 text-sm">
              {TOOLS.map((t) => (
                <li key={t.id}>
                  <Link href={t.href} className="text-fg-2 hover:text-accent-text">
                    {t.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={TOOLS_PATH} className="text-fg-2 hover:text-accent-text">
                  All tools
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-stroke-subtle pt-6 text-xs text-caption sm:flex-row sm:items-center sm:justify-between">
          <p>© {SITE_NAME}. All rights reserved.</p>
          <ApiStatus />
        </div>
      </div>
    </footer>
  );
}
