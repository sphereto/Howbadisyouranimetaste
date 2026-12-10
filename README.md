# Dropped

A satirical roast of your MyAnimeList anime or manga list. Entertainment only.

Pick anime or manga, import your MAL export, answer a few questions, get roasted. There is no AI model: a small rule-based engine writes the roast from your list, your answers and what MyAnimeList says about your titles.

## How it works

1. Your `.xml` or `.xml.gz` export is read in the browser. It is never uploaded. Besides titles, statuses and scores it reads start and finish dates, tag counts, comment lengths, rewatch counts, priorities and media types. Comment and tag text is never kept.
2. Up to 100 title ids (the ones most worth joking about, plus a stratified sample of everything else) go to `/api/mal`, which looks them up on the MyAnimeList API: score, rank, popularity, genres, length, year, type. If MyAnimeList is slow, whatever arrived in time is used.
3. The engine in `src/lib/engine/` runs a registry of detectors over your list, ranks what they find by how damning it is, and writes it up in one harsh voice. Same seed, same roast.

What you get, all from the same engine:

- **The roast**: two paragraphs, built from single-title findings (a dropped masterpiece, an inflated rating), habits (a 12 percent finish rate), cross-tabs (you finish short things and drop long ones, per genre, era, popularity, rating) and dated behavior (a graveyard of things started years ago, weekend binges, a phase in one month).
- **The report card**: four letter grades.
- **The profile**: which kind of bad consumer you are (13 archetypes, scored from the whole list) with trait meters.
- **The oracle**: for each title in your plan pile, the chance you drop it, predicted from how you treat titles like it.
- **The rescue plan**: an ordered finish queue, cheapest win first, with time cost, plus a cut list.
- **Second lists**: judge a friend's export head to head, or compare an older export of yours with this one. Both run in the browser.

Nothing is stored. If MyAnimeList cannot be reached, the roast still works from the export alone; the cross-tabs even work from export totals.

## Structure

```
src/
  app.ts              UI glue: the typewriter, gallery and flow (still untyped, by choice, see docs/ARCHITECTURE.md)
  ui/                 typed, tested UI: views.ts (HTML builders), scenes.ts (the scene registry)
  index.html          page template with the meta tags (%SITE_URL% is filled at build)
  types.ts            shared types
  lib/
    mal.ts, stats.ts, meta.ts, text.ts, known.ts, vocab.ts, samples.ts, spines.ts
    analysis/         cross-tab buckets, genre allow list, dated timeline (shared by everything below)
    engine/           the roast engine, one concern per file (see docs/ARCHITECTURE.md)
api/
  mal.ts              looks titles up on the MyAnimeList API (holds the client id)
  test.ts             tester behind ADMIN_TOKEN
  _mal.ts             fetching, caching, concurrency
public/
  key-test.html, favicon.svg, og.png, robots.txt, spines/, assets/ (css, wood.jpg)
test/                 node:test suites in TypeScript; fixtures/legacy-golden.json pins the original roast wording
scripts/              build.ts, check.ts
```

## Setup

1. Register a free app at https://myanimelist.net/apiconfig and copy its **Client ID**.
2. Push to GitHub and import the repo in Vercel (it runs `npm run build` and serves `public/`).
3. Add `MAL_CLIENT_ID` in Project Settings, Environment Variables (see `.env.example` for the optional ones).
4. Deploy.

## Develop

```
npm install
npm run ci          typecheck, checks, tests, build
npx vercel dev      run the site and the API locally (needs MAL_CLIENT_ID in .env.local)
```

Add `?sample` (or `?sample=manga`) to the URL to try the flow with a demo list and no file.

## Test your client id

Set `ADMIN_TOKEN` in Vercel, redeploy, open `/key-test.html` and enter the token. It makes one real request for an anime and one for a manga and reports status and timing. Without `ADMIN_TOKEN` the endpoint returns 404. The page is unlinked and `noindex`; the token is the lock.

## Bookshelf spines

The landing page shows a floating wooden shelf with real spines. To add a book, crop the spine from the cover scan, save it in `public/spines/` (about 720px tall, JPG), and add an entry to `src/lib/spines.ts` with `src` and `ar` (image width divided by height). `lean: true` tilts a book against its left neighbour. Only use art you have the rights to; covers belong to their publishers.

## Notes

- Titles are only named in the roast if they are on the built-in list or MyAnimeList marks them safe (`nsfw: white`). Anything else is "something i will not name".
- The rate limit in `api/mal.ts` is per instance (default 80 lookups per IP per 10 minutes, `RATE_MAX`). Use Upstash or Vercel KV for a strict one.
- A second list's ids are looked up the same way as yours, and nothing about either list is kept.
- The MAL lookup caches public title data in memory for a few hours; nothing about the person is kept.

## License

MIT, see [LICENSE](LICENSE). Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues as described in [SECURITY.md](SECURITY.md).
