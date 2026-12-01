import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';

/** Brand mark: dark rounded square with a rising line (same artwork as app/icon.svg). */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="7" fill="#1c1d1f" />
      <path d="M8 22l5-6 4 3 7-9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 rounded-lg text-[15px] font-semibold tracking-[-0.01em] text-fg">
      <LogoMark />
      {SITE_NAME}
      <span className="font-normal text-caption">ASO Tools</span>
    </Link>
  );
}
