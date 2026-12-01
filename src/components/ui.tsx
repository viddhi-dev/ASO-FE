// Small presentational building blocks (Tailwind), ported from the theme project.
// No hooks here, so these render as Server Components unless a Client Component imports them.
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { CircleAlert, Info, LoaderCircle, TriangleAlert } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
// `disabled:` styles a natively disabled button, `aria-disabled:` one that is unavailable but keeps focus.
const BUTTON: Record<ButtonVariant, string> = {
  primary: 'bg-fg text-white hover:bg-black disabled:bg-fg/40 aria-disabled:bg-fg/40',
  secondary: 'border border-stroke bg-white text-fg hover:bg-page-alt disabled:text-caption aria-disabled:text-caption aria-disabled:hover:bg-white',
  ghost: 'text-fg-3 hover:bg-surface-subtle hover:text-fg disabled:text-disabled aria-disabled:text-caption aria-disabled:hover:bg-transparent',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
};

/**
 * Themed button. `loading` (and `aria-disabled`) make it unavailable without the native `disabled` attribute:
 * a button that becomes disabled while focused drops keyboard focus to <body>. Clicks are ignored meanwhile,
 * including the form submit of a `type="submit"` button.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  ref,
  'aria-disabled': ariaDisabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  const sizing = size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm';
  const unavailable = Boolean(loading) || ariaDisabled === true || ariaDisabled === 'true';
  return (
    <button
      type="button"
      {...rest}
      ref={ref}
      disabled={disabled}
      aria-disabled={unavailable || undefined}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (unavailable) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed aria-disabled:cursor-not-allowed ${sizing} ${BUTTON[variant]} ${className}`}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

type Tone = 'green' | 'amber' | 'red' | 'gray' | 'blue';
const BADGE: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  gray: 'bg-surface-subtle text-fg-2 ring-stroke-subtle',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
};

export function Badge({ tone = 'gray', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE[tone]}`}>
      {children}
    </span>
  );
}

const ALERT = {
  info: { cls: 'border-sky-200 bg-sky-50 text-sky-900', icon: Info },
  warn: { cls: 'border-amber-200 bg-amber-50 text-amber-900', icon: TriangleAlert },
  error: { cls: 'border-red-200 bg-red-50 text-red-900', icon: CircleAlert },
} as const;

export function Alert({ tone = 'info', children, testId }: { tone?: keyof typeof ALERT; children: ReactNode; testId?: string }) {
  const { cls, icon: Icon } = ALERT[tone];
  return (
    <div role={tone === 'error' ? 'alert' : undefined} data-testid={testId} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${cls}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function DemoDataBanner({ detail }: { detail?: string }) {
  return (
    <Alert tone="warn">
      Demo data — generated values, not real App Store rankings.{detail ? ` ${detail}` : ''}
    </Alert>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-stroke-subtle bg-white ${className}`}>{children}</section>;
}

/** Featured frame: light grey shell with layered shadow around a white card. */
export function Panel({ children, label, className = '' }: { children: ReactNode; label?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-surface-subtle/80 px-1.5 pb-1.5 shadow-panel ${label ? '' : 'pt-1.5'} ${className}`}>
      {label && <div className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-fg-3">{label}</div>}
      <div className="rounded-xl border border-black/5 bg-white">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  muted,
  align = 'left',
  id,
}: {
  eyebrow?: string;
  title: string;
  muted?: string;
  align?: 'left' | 'center';
  id?: string;
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      {eyebrow && <p className="mb-4 text-sm text-fg-3">{eyebrow}</p>}
      <h2 id={id} className="h-section text-fg">
        {title}
        {muted && <span className="text-caption"> {muted}</span>}
      </h2>
    </div>
  );
}

/** Pill: rounded-full, white, 1px stroke, 11–12px medium text. */
export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-stroke-subtle bg-white px-2.5 py-1 text-xs font-medium text-fg-3 ${className}`}>{children}</span>
  );
}

export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 px-4 py-10 text-center text-fg-3">
      {icon}
      <p className="font-medium text-fg-2">{title}</p>
      {message && <p className="text-sm">{message}</p>}
      {action}
    </div>
  );
}

/** Rank with tier colour: top 10 green, 11–50 indigo, beyond that plain. */
export function RankPosition({ position }: { position: number | null }) {
  if (position === null) return <span className="text-caption">Not ranked</span>;
  const tier =
    position <= 10 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : position <= 50 ? 'bg-accent-soft text-accent-text ring-accent-soft' : 'text-fg ring-transparent';
  return <span className={`inline-flex min-w-10 justify-center rounded-md px-1.5 py-0.5 text-sm font-semibold tabular-nums ring-1 ring-inset ${tier}`}>#{position}</span>;
}

const AVATAR_COLORS = ['#145f45', '#0e7490', '#16a34a', '#b45309', '#be185d', '#6d28d9'];

export function AppAvatar({ name, iconUrl, size = 40 }: { name: string; iconUrl?: string; size?: number }) {
  if (iconUrl) {
    // Store icons come from many CDNs at tiny fixed sizes; next/image would need every host allow-listed.
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="shrink-0 rounded-[22%] object-cover" src={iconUrl} alt="" width={size} height={size} />;
  }
  const color = AVATAR_COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-[22%] font-bold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.4 }}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Small square icon frame used on tool cards and feature grids. */
export function IconTile({ children }: { children: ReactNode }) {
  return <span className="grid size-8 place-items-center rounded-lg border border-stroke-subtle bg-white text-fg-2 [&>svg]:size-4">{children}</span>;
}

export const inputClass =
  'w-full rounded-[10px] border border-stroke bg-white px-3 py-2 text-sm text-fg placeholder:text-caption focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent-soft disabled:bg-surface-subtle aria-[invalid=true]:border-red-400';
