# How to write a Kalends blog article

The brief for whoever writes the next article in `content/blog-plan.csv`,
whether that's the autopilot or a person. The site is kalends.me. Kalends
reminds people before subscriptions renew, documents expire and contracts
roll over. Readers are adults living in Belgium and the rest of the EU,
reading in English, often expats.

## The job of an article

Answer one question that someone types into a search engine, completely and
correctly, better than the pages already ranking for it. The reader should be
able to act without opening another tab. Kalends comes in only where it
genuinely helps: remembering a date that comes round again.

## File format

Save it as `content/blog/<slug>.md`, using the slug from the plan. Start with
this front matter, and nothing before it:

```
---
title: "<the plan's title, or a better one that keeps the same search words>"
description: "<one or two sentences, 140 to 160 characters, saying what the reader will learn>"
date: <today, YYYY-MM-DD>
---
```

Then the article in Markdown:

- 900 to 1,500 words. Longer only if the topic truly needs it.
- Open with two or three sentences that answer the question directly. No
  "In today's busy world" introductions.
- Use `##` for sections and `###` for sub-sections. Never `#`: the page adds
  the title itself.
- Prefer short paragraphs, numbered steps for procedures, and a table when
  comparing (validity by age, notice by lease length, prices by plan).
- End with a short `## In short` section of three to five bullets.
- No images, no raw HTML, no emoji.

## Facts and sources

The rules in these articles (validity periods, notice periods, fees, legal
rights) change and differ by region. Getting them wrong is worse than not
writing the article.

- Check facts against official sources: belgium.be, ibz.be, the FPS Foreign
  Affairs and FPS Economy sites, the regional sites (vlaanderen.be,
  wallonie.be, be.brussels), the energy regulators (CREG, VREG, CWaPE,
  Brugel), europa.eu (Your Europe), and the company's own help pages.
- Link to the official page for each key rule, as a normal Markdown link.
- Where a rule differs by region (Flanders, Wallonia, Brussels), say so.
- Give prices and fees as ranges or "about", with the month and year checked,
  e.g. "about €20 (checked December 2026)".
- Whenever you are not sure a fact is current or correct, keep it in the
  text and put a note straight after it for the reviewer:
  `<!-- VERIFY: what to check, and where -->`. These notes never show on the
  site. Use as many as you need; one honest note is better than a confident
  mistake.
- Never invent statistics, quotes, studies or user numbers.

## Links inside kalends.me

Link to at least two pages on the site where they fit naturally:

- The plan's `link_to` page.
- Cancel guides: `/cancel` and `/cancel/<slug>`. The slugs are netflix,
  spotify, disney-plus, amazon-prime, youtube-premium, apple-subscriptions,
  google-play-subscriptions, microsoft-365, adobe, dropbox, chatgpt, audible,
  deezer, hbo-max, playstation-plus, xbox, nintendo-switch-online, basic-fit,
  internet-tv-and-phone, electricity-and-gas.
- Earlier articles: `/blog/<slug>`, only for files that already exist in
  `content/blog`.
- `/register` for creating a free account.

Only link to those paths. Anything else is a broken link and fails the check.

## Voice

Calm, plain and practical, like a well-organised friend. Short sentences.
British spelling. Say what to do and when. No hype, no fear ("Don't get
caught out!"), no exclamation marks, and no filler such as "navigate",
"delve", "crucial", "seamless", "in today's world" or "it's important to
note".

Mention Kalends at most twice: once in the body where a reminder genuinely
helps (for example "Kalends can remind you six months before your passport
expires") and optionally once in "In short". Never claim a feature Kalends
doesn't have. It tracks subscriptions, documents and contracts with dates,
sends reminders by email and notification, shows subscription spending,
alerts on price rises and syncs to your calendar. It does not cancel things
for you, compare prices or give legal advice.

## Choosing new topics

For whoever adds rows to `content/blog-plan.csv`, whether that's the monthly
refill or a person. Each row is `slug,title,angle,link_to`.

- One article per search question that real people type, phrased the way
  they type it ("how long is a belgian passport valid", not "passport
  validity considerations").
- Stay on Kalends' ground: dates that come round again. Documents that
  expire, subscriptions that renew, contracts and leases with notice
  periods, insurance, car inspections, tax deadlines, energy and phone
  contracts. Belgium first, then the EU, for people living here.
- Prefer questions a small site can win: the top results are forums, thin
  pages or outdated ones, not a detailed official page that already answers
  everything.
- Searches from Search Console come first. A query where kalends.me ranks
  8 to 30 with no article written for it is the best topic there is.
- No two rows that answer the same question. Check the plan and
  `content/blog` before adding one.
- `slug`: lowercase words and hyphens, short, with the main search words.
- `angle`: what the article must cover, in one line, so the writer knows
  what makes it better than what already ranks.
- `link_to`: `/register`, `/cancel`, or a `/cancel/<slug>` guide that fits.
