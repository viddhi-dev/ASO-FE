// Page sections shared by the marketing and tool pages (theme project's band layout).
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { TOOLS, TOOLS_PATH, type Tool } from '@/lib/tools';
import { IconTile, Pill, SectionHeading } from './ui';

/** Full-width band inside the framed page; alternates white / off-white. */
export function Band({ id, alt, children, className = '' }: { id?: string; alt?: boolean; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 border-b border-stroke-subtle px-5 py-20 sm:px-10 sm:py-24 lg:px-14 ${alt ? 'bg-page-alt' : 'bg-page'} ${className}`}>
      {children}
    </section>
  );
}

/** Centered hero with the faint vertical-line backdrop; `children` render below the intro. */
export function PageHero({ pill, title, intro, children }: { pill: ReactNode; title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-stroke-subtle px-5 pt-16 pb-20 sm:px-10 sm:pt-20">
      <div aria-hidden className="bg-lines pointer-events-none absolute inset-x-0 top-0 h-[28rem] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto max-w-5xl text-center">
        <Pill>
          {pill} <ChevronRight className="size-3" aria-hidden />
        </Pill>
        <h1 className="mt-6 text-4xl font-semibold tracking-[-0.02em] text-fg sm:text-5xl lg:text-[56px] lg:leading-[1.05]">{title}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-fg-3 sm:text-lg">{intro}</p>
      </div>
      {children}
    </section>
  );
}

function ToolCard({ tool, headingLevel: Heading = 'h2' }: { tool: Tool; headingLevel?: 'h2' | 'h3' }) {
  const Icon = tool.icon;
  return (
    <Link href={tool.href} className="group flex h-full flex-col rounded-xl border border-stroke-subtle bg-white p-6 transition-shadow hover:shadow-panel">
      <IconTile>
        <Icon />
      </IconTile>
      <Heading className="mt-5 text-base font-medium text-fg">{tool.title}</Heading>
      <p className="mt-2 text-sm leading-relaxed text-fg-3">{tool.text}</p>
      <ul className="mt-4 space-y-1.5 text-sm text-fg-2">
        {tool.details.map((d) => (
          <li key={d} className="flex items-center gap-2">
            <Check className="size-3.5 shrink-0 text-positive" aria-hidden /> {d}
          </li>
        ))}
      </ul>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-medium text-accent-text">
        Open tool <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}

/** Grid of tool cards (home page and /tools hub). */
export function ToolGrid({ tools = TOOLS }: { tools?: readonly Tool[] }) {
  return (
    // Two tools sit centered side by side; three or more use the theme's 3-column grid.
    <ul className={`relative mx-auto mt-12 grid gap-4 sm:grid-cols-2 ${tools.length > 2 ? 'max-w-6xl lg:grid-cols-3' : 'max-w-4xl'}`}>
      {tools.map((t) => (
        <li key={t.id}>
          <ToolCard tool={t} />
        </li>
      ))}
    </ul>
  );
}

/** Cross-links to the other free tools (the current one is left out). */
export function MoreToolsSection({ current }: { current: Tool['id'] }) {
  return (
    <Band>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <SectionHeading eyebrow="More free tools" title="Keep growing your app." />
        <Link
          href={TOOLS_PATH}
          className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-[10px] border border-stroke bg-white px-4 text-sm font-medium text-fg hover:bg-page-alt lg:self-auto"
        >
          All tools <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.filter((t) => t.id !== current).map((t) => (
          <li key={t.id}>
            <ToolCard tool={t} headingLevel="h3" />
          </li>
        ))}
      </ul>
    </Band>
  );
}
