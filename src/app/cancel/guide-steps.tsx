import { GUIDES_CHECKED, type CancelGuide } from '@/lib/core/cancel-guides';

/** A guide's steps, notes and official link: shared by the app and /cancel. */
export function GuideSteps({
  guide,
  large = false,
}: {
  guide: CancelGuide;
  large?: boolean;
}) {
  return (
    <>
      <ol
        className={`mt-4 list-decimal pl-5 leading-relaxed ${
          large
            ? 'space-y-3 text-[18px] marker:text-(--st-yellow)'
            : 'space-y-2 text-[15px]'
        }`}
      >
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {guide.notes.length > 0 && (
        <ul
          className={`mt-4 space-y-1.5 leading-relaxed text-(--st-dim) ${
            large ? 'text-[16px]' : 'text-[14px]'
          }`}
        >
          {guide.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <a
        href={guide.url}
        target="_blank"
        rel="noopener noreferrer"
        className="st-btn-outline mt-5"
      >
        Open the official help page
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5">
          <path
            d="M6 3h7v7M13 3 4 12"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
          />
        </svg>
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      <p className="mt-3 text-[13px] text-(--st-dim)">
        Checked {GUIDES_CHECKED}. Menus change; if a step doesn’t match, the
        official page is the one to follow.
      </p>
    </>
  );
}
