import Link from 'next/link';
import { TOOLS, TOOLS_PATH } from '@/lib/tools';
import { Logo } from './Logo';

const navLink = 'inline-flex h-9 items-center rounded-[10px] px-3 text-sm font-medium text-fg-3 transition-colors hover:bg-surface-subtle hover:text-fg';

/** Sticky top bar inside the 1440px frame (thin vertical rules, like the page bands). */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-stroke-subtle bg-page/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 border-x border-stroke-subtle px-5 sm:px-10">
        <Logo />
        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            {TOOLS.map((t) => (
              <li key={t.id} className="hidden lg:block">
                <Link href={t.href} className={navLink}>
                  {t.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href={TOOLS_PATH} className={navLink}>
                All tools
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
