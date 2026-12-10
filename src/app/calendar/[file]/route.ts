import type { NextRequest } from 'next/server';
import { buildCalendar, isFeedToken, type FeedItem } from '@/lib/core/calendar';
import { todayIn } from '@/lib/core/dates';
import { visibleItemsFilter } from '@/lib/server/household';
import { supabaseAdmin } from '@/lib/server/supabase';

const notFound = () =>
  new Response('Not found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store' },
  });

/**
 * A person's private calendar feed at /calendar/<token>.ics. Calendar apps
 * fetch it without signing in, so the long random token is the only key:
 * it is looked up with the service role and nothing else is accepted.
 */
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<'/calendar/[file]'>,
) {
  const { file } = await ctx.params;
  const token = file.endsWith('.ics') ? file.slice(0, -4) : file;
  if (!isFeedToken(token)) return notFound();

  const { data: feed } = await supabaseAdmin
    .from('calendar_feeds')
    .select('user_id')
    .eq('token', token)
    .maybeSingle();
  if (!feed) return notFound();
  const visible = await visibleItemsFilter(feed.user_id);

  const [{ data: profile }, { data: items, error }] = await Promise.all([
    supabaseAdmin
      .from('profiles')
      .select('time_zone')
      .eq('id', feed.user_id)
      .maybeSingle(),
    supabaseAdmin
      .from('items')
      .select(
        'id, kind, name, key_date, recurrence_unit, recurrence_interval, amount, currency, unused_since',
      )
      .or(visible)
      .order('key_date'),
  ]);
  if (error) {
    return new Response('Try again later', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '600' },
    });
  }

  const body = buildCalendar({
    items: (items ?? []) as FeedItem[],
    today: todayIn(profile?.time_zone ?? 'Europe/Brussels'),
    appUrl: process.env.APP_URL ?? 'http://localhost:3000',
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="kalends.ics"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
