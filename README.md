# The Watch Issue

A satirical AI roast of your MyAnimeList manga and anime lists. Entertainment only.

Export your list from MAL, drop in the `.xml.gz`, pick manga, anime or both, answer a few questions, get roasted. Files are parsed in the browser; only a handful of counts, titles and your chat answers are sent to the AI.

## Structure

```
index.html            the whole app
api/roast.js          Vercel function, holds the OpenRouter key
vercel.json           function timeout
scripts/check.js      syntax check used by CI
.github/workflows/    ci.yml, deploy.yml (optional)
```

## Deploy

1. Push to GitHub and import the repo in Vercel.
2. Add `OPENROUTER_API_KEY` in Project Settings, Environment Variables (see `.env.example` for optional ones).
3. Deploy.

Using `deploy.yml` instead of Vercel's Git integration? Add `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as repo secrets.

## Develop

```
npm run check
npx vercel dev
```

## Notes

- Free OpenRouter model names change. Edit `OPENROUTER_MODELS` rather than the code.
- The rate limit in `api/roast.js` is per instance. Use Upstash or Vercel KV for a strict one.
- Unlisted titles are never shown by name; only a built-in list of well-known series is.
