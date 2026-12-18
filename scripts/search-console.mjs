// Google Search Console data for the blog, from the free Search Console API.
//
//   node scripts/search-console.mjs report    → this week's rankings report
//                                               as Markdown (for an issue)
//   node scripts/search-console.mjs queries   → the last 28 days' search
//                                               queries as CSV (for planning)
//
// Needs two environment variables:
//   GSC_OAUTH  {"client_id", "client_secret", "refresh_token"} as JSON: a
//              read-only sign-in with your own Google account, made once
//              with `node scripts/search-console-login.mjs`
//   GSC_SITE   the property, e.g. sc-domain:kalends.me (default) or
//              https://kalends.me/
//
// Used by .github/workflows/rankings-report.yml and blog-plan-refill.yml.
// No packages.

import { fileURLToPath } from 'node:url';

export const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://searchconsole.googleapis.com/webmasters/v3/sites';

/** Search Console data is complete about three days after the fact. */
const LAG_DAYS = 3;

/** YYYY-MM-DD for `days` days before `from` (UTC). */
export function isoDate(from, days = 0) {
  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

/** The last full week of data and the week before it. */
export function weekRanges(today = new Date()) {
  const end = LAG_DAYS;
  return {
    current: {
      startDate: isoDate(today, end + 6),
      endDate: isoDate(today, end),
    },
    previous: {
      startDate: isoDate(today, end + 13),
      endDate: isoDate(today, end + 7),
    },
  };
}

/** Trades the stored refresh token for an access token valid for an hour. */
export async function accessToken({ client_id, client_secret, refresh_token }) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id,
      client_secret,
      refresh_token,
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    const hint = text.includes('invalid_grant')
      ? ' The sign-in has expired or was revoked: run `node scripts/search-console-login.mjs` again and update the GSC_OAUTH secret.'
      : '';
    throw new Error(`Google sign-in failed: ${response.status} ${text}${hint}`);
  }
  return (await response.json()).access_token;
}

function client() {
  const raw = process.env.GSC_OAUTH;
  if (!raw) throw new Error('GSC_OAUTH is not set');
  const credentials = JSON.parse(raw);
  const site = process.env.GSC_SITE || 'sc-domain:kalends.me';
  let token; // One sign-in, shared by queries that run at the same time.
  return async function query(body) {
    token ??= accessToken(credentials);
    const response = await fetch(
      `${API}/${encodeURIComponent(site)}/searchAnalytics/query`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${await token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok) {
      throw new Error(
        `Search Console said ${response.status} for ${site}: ${await response.text()}`,
      );
    }
    return (await response.json()).rows ?? [];
  };
}

// ---------------------------------------------------------------- report

const round = (n, digits = 1) => Number(n.toFixed(digits));
const percent = (n) => `${round(n * 100)}%`;

/** Page URL → its path, so tables stay short. */
export const pathOf = (url) => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};

function totals(rows) {
  const clicks = rows.reduce((sum, row) => sum + row.clicks, 0);
  const impressions = rows.reduce((sum, row) => sum + row.impressions, 0);
  // Average position weighted by impressions, as Search Console shows it.
  const position = impressions
    ? rows.reduce((sum, row) => sum + row.position * row.impressions, 0) /
      impressions
    : 0;
  return { clicks, impressions, position };
}

/** "+3", "−2" or "same"; for position, lower is better so the sign flips. */
function change(now, before, { lowerIsBetter = false, digits = 0 } = {}) {
  if (before === undefined) return 'new';
  const diff = round(now - before, digits);
  if (diff === 0) return 'same';
  const better = lowerIsBetter ? diff < 0 : diff > 0;
  const sign = diff > 0 ? '+' : '−';
  return `${sign}${Math.abs(diff)}${better ? ' ▲' : ' ▼'}`;
}

/**
 * The weekly report as Markdown. Rows are Search Console rows:
 * { keys: [...], clicks, impressions, ctr, position }.
 */
export function formatReport({ ranges, site, pagesNow, pagesBefore, queries }) {
  const lines = [];
  const now = totals(pagesNow);
  const before = totals(pagesBefore);

  lines.push(
    `Search Console figures for **${site}**, ${ranges.current.startDate} to ${ranges.current.endDate}, compared with the week before.`,
    '',
    '| | This week | Change |',
    '|---|---:|---:|',
    `| Clicks | ${now.clicks} | ${change(now.clicks, before.clicks)} |`,
    `| Impressions | ${now.impressions} | ${change(now.impressions, before.impressions)} |`,
    `| Average position | ${round(now.position)} | ${change(now.position, before.impressions ? before.position : undefined, { lowerIsBetter: true, digits: 1 })} |`,
    '',
  );

  const blogNow = pagesNow.filter((row) =>
    pathOf(row.keys[0]).startsWith('/blog/'),
  );
  const beforeByPage = new Map(pagesBefore.map((row) => [row.keys[0], row]));
  lines.push('## Blog articles', '');
  if (blogNow.length === 0) {
    lines.push(
      'No article showed up in Google search this week. New articles usually take a few weeks.',
      '',
    );
  } else {
    lines.push(
      '| Article | Clicks | Impressions | Position | Position change |',
      '|---|---:|---:|---:|---:|',
    );
    for (const row of [...blogNow].sort(
      (a, b) => b.impressions - a.impressions,
    )) {
      const old = beforeByPage.get(row.keys[0]);
      lines.push(
        `| ${pathOf(row.keys[0])} | ${row.clicks} | ${row.impressions} | ${round(row.position)} | ${change(row.position, old?.position, { lowerIsBetter: true, digits: 1 })} |`,
      );
    }
    lines.push('');
  }

  const top = [...queries].sort(
    (a, b) => b.clicks - a.clicks || b.impressions - a.impressions,
  );
  lines.push('## Top searches', '');
  if (top.length === 0) {
    lines.push('No searches yet.', '');
  } else {
    lines.push(
      '| Search | Page | Clicks | Impressions | Click rate | Position |',
      '|---|---|---:|---:|---:|---:|',
    );
    for (const row of top.slice(0, 15)) {
      lines.push(
        `| ${row.keys[0]} | ${pathOf(row.keys[1])} | ${row.clicks} | ${row.impressions} | ${percent(row.ctr)} | ${round(row.position)} |`,
      );
    }
    lines.push('');
  }

  // Page two of Google, with people actually seeing it: a better title,
  // a missing section or a new article could move these onto page one.
  const close = queries
    .filter(
      (row) => row.position > 8 && row.position <= 20 && row.impressions >= 5,
    )
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 10);
  lines.push('## Almost on page one', '');
  if (close.length === 0) {
    lines.push('Nothing between positions 8 and 20 yet.', '');
  } else {
    lines.push(
      'Searches where kalends.me ranks 8 to 20. Improving the page that ranks, or writing an article for the search, can move these up.',
      '',
      '| Search | Page | Impressions | Position |',
      '|---|---|---:|---:|',
    );
    for (const row of close) {
      lines.push(
        `| ${row.keys[0]} | ${pathOf(row.keys[1])} | ${row.impressions} | ${round(row.position)} |`,
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

async function report() {
  const query = client();
  const ranges = weekRanges();
  const pages = (range) =>
    query({ ...range, dimensions: ['page'], rowLimit: 500 });
  const [pagesNow, pagesBefore, queries] = await Promise.all([
    pages(ranges.current),
    pages(ranges.previous),
    query({ ...ranges.current, dimensions: ['query', 'page'], rowLimit: 500 }),
  ]);
  return formatReport({
    ranges,
    site: process.env.GSC_SITE || 'sc-domain:kalends.me',
    pagesNow,
    pagesBefore,
    queries,
  });
}

// ---------------------------------------------------------------- queries

const csvCell = (value) =>
  /[",\n]/.test(String(value))
    ? `"${String(value).replace(/"/g, '""')}"`
    : String(value);

/** Rows as CSV with the columns query,page,clicks,impressions,position. */
export function formatQueries(rows) {
  const lines = ['query,page,clicks,impressions,position'];
  for (const row of [...rows].sort((a, b) => b.impressions - a.impressions)) {
    lines.push(
      [
        row.keys[0],
        pathOf(row.keys[1]),
        row.clicks,
        row.impressions,
        round(row.position),
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

async function queries() {
  const query = client();
  const today = new Date();
  const rows = await query({
    startDate: isoDate(today, LAG_DAYS + 27),
    endDate: isoDate(today, LAG_DAYS),
    dimensions: ['query', 'page'],
    rowLimit: 300,
  });
  return formatQueries(rows);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const commands = { report, queries };
  const command = commands[process.argv[2]];
  if (!command) {
    console.error('Usage: node scripts/search-console.mjs report|queries');
    process.exit(2);
  }
  command().then(
    (text) => process.stdout.write(`${text}\n`),
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}
