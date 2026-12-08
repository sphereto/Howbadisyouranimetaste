# Dropped

A satirical roast of your MyAnimeList anime or manga list. Entertainment only.

Pick anime or manga, import your MAL export, answer a few questions, get roasted. There is no AI model: a small rule-based engine writes the roast from your list, your answers and what MyAnimeList says about your titles.

## How it works

1. Your `.xml` or `.xml.gz` export is read in the browser. It is never uploaded.
2. Up to 40 title ids (the ones most worth joking about) go to `/api/mal`, which looks them up on the MyAnimeList API: score, rank, popularity, genres, length.
3. `src/lib/engine.ts` ranks findings (a dropped masterpiece, an inflated rating, a 12 percent finish rate) and writes them up from templates. Same seed, same roast.

Nothing is stored. If MyAnimeList cannot be reached, the roast still works from the export alone.

## Structure

```
src/
  app.ts              UI glue (still awaiting a typed rewrite)
  index.html          page template with the meta tags (%SITE_URL% is filled at build)
  types.ts            shared types
  lib/                typed, tested logic: mal (export parser), stats, engine, meta, text, known titles, spines
api/
  mal.ts              looks titles up on the MyAnimeList API (holds the client id)
  test.ts             tester behind ADMIN_TOKEN
  _mal.ts             fetching, caching, concurrency
public/
  key-test.html, favicon.svg, og.png, robots.txt, spines/, assets/ (css, wood.jpg)
test/                 node:test suites in TypeScript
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
- The rate limit in `api/mal.ts` is per instance. Use Upstash or Vercel KV for a strict one.
- The MAL lookup caches public title data in memory for a few hours; nothing about the person is kept.

## License

MIT, see [LICENSE](LICENSE). Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues as described in [SECURITY.md](SECURITY.md).
