'use client';

import { useActionState, useState } from 'react';
import {
  addDays,
  daysBetween,
  parseDate,
  type LocalDate,
} from '@/lib/core/dates';
import {
  REMINDER_DAY_OPTIONS,
  reminderDayLabel,
  type SettingsField,
} from '@/lib/core/settings';
import { saveSettings, type SettingsState } from './actions';

const inputClass = 'st-input';

type Example = { name: string; date: LocalDate };

type Props = {
  timeZones: string[];
  /** Today in the person's time zone. */
  today: LocalDate;
  /** The person's upcoming dates, soonest first, to preview reminders on. */
  examples: Example[];
  /** Whether notifications are on for at least one device. */
  pushOn: boolean;
  initial: {
    timeZone: string;
    reminderTime: string;
    emailReminders: boolean;
    defaultDays: number[];
  };
};

const QUARTER_HOURS = Array.from({ length: 96 }, (_, i) => {
  const h = String(Math.floor(i / 4)).padStart(2, '0');
  const m = String((i % 4) * 15).padStart(2, '0');
  return `${h}:${m}`;
});

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function formatDay(date: LocalDate) {
  const { year, month, day } = parseDate(date);
  return dayFormat.format(new Date(Date.UTC(year, month - 1, day)));
}

function Tiles({ text, tone }: { text: string; tone?: string }) {
  return (
    <span className={`st-static-tiles ${tone ?? ''}`} aria-hidden="true">
      {Array.from(text.padStart(3, ' ')).map((ch, i) => (
        <span key={i}>{ch === ' ' ? ' ' : ch}</span>
      ))}
    </span>
  );
}

/**
 * What the chosen settings mean for a real date: which days the reminders
 * would go out, at what time, and by which channel. Updates as you choose.
 */
function Preview({
  today,
  examples,
  days,
  time,
  email,
  pushOn,
}: {
  today: LocalDate;
  examples: Example[];
  days: number[];
  time: string;
  email: boolean;
  pushOn: boolean;
}) {
  const furthest = Math.max(0, ...days);
  // Prefer the person's soonest date that leaves room for every reminder.
  const own =
    examples.find((e) => daysBetween(today, e.date) >= furthest) ??
    examples.at(-1);
  const example = own ?? {
    name: 'Something renewing',
    date: addDays(today, 45),
  };
  const sorted = [...days].sort((a, b) => b - a);
  const channel =
    email && pushOn
      ? 'Email and phone'
      : email
        ? 'Email'
        : pushOn
          ? 'Phone'
          : null;

  return (
    <div className="st-board p-2 sm:p-2.5">
      <div className="flex items-baseline justify-between gap-4 px-2 pt-1 pb-2.5">
        <span className="st-label">
          {own ? 'Your reminders for' : 'For example'}
        </span>
        <span className="st-label truncate text-(--st-white)!">
          {example.name}
        </span>
      </div>
      <div className="st-face px-3 py-1 sm:px-4">
        {channel === null ? (
          <p className="py-5 text-[15px] text-(--st-dim)">
            Email reminders are off and no phone has notifications on, so
            nothing would be sent. Your items stay as they are.
          </p>
        ) : (
          <ol>
            {sorted.length === 0 && (
              <li className="border-b border-(--st-rule) py-4 text-[15px] text-(--st-dim)">
                No reminder days chosen. Pick at least one below.
              </li>
            )}
            {sorted.map((d) => {
              const on = addDays(example.date, -d);
              const passed = on < today;
              return (
                <li
                  key={d}
                  className="flex items-center gap-4 border-b border-(--st-rule) py-2.5"
                >
                  <Tiles
                    text={d === 0 ? '0' : String(d)}
                    tone={passed ? 'st-tone-dim' : 'st-tone-amber'}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[15px] font-semibold ${passed ? 'text-(--st-dim)' : ''}`}
                    >
                      {formatDay(on)}, {time}
                    </span>
                    <span className="block text-[13px] text-(--st-dim)">
                      {reminderDayLabel(d)}
                    </span>
                  </span>
                  <span className="st-label text-right">
                    {passed ? 'Already passed' : channel}
                  </span>
                </li>
              );
            })}
            <li className="flex items-center gap-4 py-2.5">
              <Tiles text="DUE" tone="st-tone-red" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">
                  {formatDay(example.date)}
                </span>
                <span className="block truncate text-[13px] text-(--st-dim)">
                  {example.name}
                </span>
              </span>
            </li>
          </ol>
        )}
      </div>
    </div>
  );
}

export function SettingsForm({
  timeZones,
  today,
  examples,
  pushOn,
  initial,
}: Props) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveSettings,
    { errors: {} },
  );
  const [email, setEmail] = useState(initial.emailReminders);
  const [days, setDays] = useState(initial.defaultDays);
  const [time, setTime] = useState(initial.reminderTime);

  const error = (field: SettingsField) =>
    state.errors[field] ? (
      <p id={`${field}-error`} className="st-error mt-1.5">
        {state.errors[field]}
      </p>
    ) : null;
  const invalid = (field: SettingsField) => ({
    'aria-invalid': Boolean(state.errors[field]),
    'aria-describedby': state.errors[field] ? `${field}-error` : undefined,
  });

  return (
    <form action={formAction} className="space-y-8">
      <Preview
        today={today}
        examples={examples}
        days={days}
        time={time}
        email={email}
        pushOn={pushOn}
      />

      <fieldset>
        <legend className="st-field-label mb-1!">Remind me, by default</legend>
        <p className="mb-3 text-[14px] text-(--st-dim)">
          Any item can have its own reminder days instead.
        </p>
        <div className="flex flex-wrap gap-2" {...invalid('defaultDays')}>
          {REMINDER_DAY_OPTIONS.map((d) => (
            <label key={d} className="cursor-pointer">
              <input
                type="checkbox"
                name="defaultDays"
                value={d}
                defaultChecked={initial.defaultDays.includes(d)}
                onChange={(e) =>
                  setDays((prev) =>
                    e.target.checked
                      ? [...prev, d]
                      : prev.filter((x) => x !== d),
                  )
                }
                className="peer sr-only"
              />
              <span className="st-toggle">{reminderDayLabel(d)}</span>
            </label>
          ))}
        </div>
        {error('defaultDays')}
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="reminderTime" className="st-field-label">
            Send reminders at
          </label>
          <select
            id="reminderTime"
            name="reminderTime"
            defaultValue={initial.reminderTime}
            onChange={(e) => setTime(e.target.value)}
            className={inputClass}
            {...invalid('reminderTime')}
          >
            {QUARTER_HOURS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {error('reminderTime')}
        </div>
        <div>
          <label htmlFor="timeZone" className="st-field-label">
            Time zone
          </label>
          <select
            id="timeZone"
            name="timeZone"
            defaultValue={initial.timeZone}
            className={inputClass}
            {...invalid('timeZone')}
          >
            {timeZones.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
          {error('timeZone')}
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-[3px] border border-(--st-rule) px-4 py-3.5">
        <input
          type="checkbox"
          name="emailReminders"
          defaultChecked={initial.emailReminders}
          onChange={(e) => setEmail(e.target.checked)}
          className="mt-1 size-4 flex-none accent-(--st-yellow)"
        />
        <span>
          <span className="block text-[16px] font-semibold">
            Send reminders by email
          </span>
          <span className="block text-[14px] text-(--st-dim)">
            Turn this off to stop all reminder emails. Your items stay as they
            are.
          </span>
        </span>
      </label>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="st-btn">
          {pending ? 'Saving…' : 'Save reminders'}
        </button>
        <p aria-live="polite" className="text-[14px]">
          {state.saved && !pending ? (
            <span className="font-semibold text-(--st-white)">Saved.</span>
          ) : state.message ? (
            <span className="text-(--st-red)">{state.message}</span>
          ) : null}
        </p>
      </div>
    </form>
  );
}
