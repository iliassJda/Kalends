import type { ReactNode } from 'react';

/**
 * Pictograms for the app's section signs, drawn like the landing page's
 * signage: solid 2px strokes with mitred joins on a 24px grid.
 */
const PATHS = {
  ticket: (
    <>
      <path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z" />
      <path d="M15 6v12" strokeDasharray="2 2" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4z" />
      <path d="M10 21h4" />
    </>
  ),
  phone: (
    <>
      <path d="M7 2h10v20H7z" />
      <path d="M11 18h2" />
    </>
  ),
  calendar: (
    <>
      <path d="M3 5h18v16H3z" />
      <path d="M3 10h18M8 2v5M16 2v5" />
      <path d="M7 14h3v3H7z" fill="currentColor" stroke="none" />
    </>
  ),
  forward: (
    <>
      <path d="M3 5h18v14H3z" />
      <path d="m3 5 9 7 9-7" />
    </>
  ),
  household: (
    <>
      <path d="M3 11 12 3l9 8" />
      <path d="M5 9v12h14V9" />
      <path d="M10 21v-6h4v6" />
    </>
  ),
  person: (
    <>
      <path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />
      <path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
} as const;

export type Pictogram = keyof typeof PATHS;

export function Icon({
  name,
  className = 'size-5',
}: {
  name: Pictogram;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="miter"
      strokeLinecap="square"
    >
      {PATHS[name]}
    </svg>
  );
}

/**
 * A square sign plate. It lights up signal yellow when what it stands for is
 * switched on, so the page shows its state before anyone reads a word.
 */
export function Plate({
  name,
  lit,
  size = 'md',
}: {
  name: Pictogram;
  lit: boolean;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center ${
        size === 'sm' ? 'size-8' : 'size-11'
      } ${
        lit
          ? 'bg-(--st-yellow) text-(--st-ink)'
          : 'border border-(--st-rule) bg-(--st-housing) text-(--st-dim)'
      }`}
    >
      <Icon name={name} className={size === 'sm' ? 'size-4' : 'size-5'} />
    </span>
  );
}

export type Status = {
  /** Short state, like "On", "Off" or "Plus". */
  label: string;
  /** Whether the thing is switched on (lights the plate). */
  on: boolean;
  /** Needs Plus to use: shown as a yellow-outlined tag. */
  plus?: boolean;
  /** One line of detail for the overview, like "09:00 · 30, 7 and 1 days". */
  detail?: string;
};

export function StatusTag({ status }: { status: Status }) {
  if (status.plus) {
    return (
      <span className="st-label inline-flex h-6 items-center border border-(--st-yellow) px-2 text-(--st-yellow)!">
        {status.label}
      </span>
    );
  }
  return (
    <span
      className={`st-label inline-flex items-center gap-2 ${
        status.on ? 'text-(--st-white)!' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-2 ${
          status.on ? 'bg-(--st-yellow)' : 'border border-(--st-dim)'
        }`}
      />
      {status.label}
    </span>
  );
}

/** One settings section: a sign (plate, title, state), a lead line and the controls. */
export function SettingsSection({
  id,
  icon,
  title,
  status,
  lead,
  children,
}: {
  id: string;
  icon: Pictogram;
  title: string;
  status?: Status;
  lead?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-8 border-t border-(--st-rule) pt-8 pb-14 first:border-t-0 first:pt-0"
    >
      <div className="flex items-center gap-4">
        <Plate name={icon} lit={status?.on ?? false} />
        <h2
          id={`${id}-heading`}
          className="st-heading min-w-0 flex-1 text-[30px] sm:text-[34px]"
        >
          {title}
        </h2>
        {status && <StatusTag status={status} />}
      </div>
      {lead && (
        <p className="mt-4 max-w-[52ch] text-[16px] leading-relaxed text-(--st-dim)">
          {lead}
        </p>
      )}
      <div className="mt-6">{children}</div>
    </section>
  );
}
