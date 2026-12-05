# The Watch Issue

A satirical AI roast of your MyAnimeList manga and anime lists. Entertainment only.

Export your list from MAL, drop in the `.xml.gz`, pick manga, anime or both, answer a few questions, get roasted. Files are parsed in the browser; only a handful of counts, titles and your chat answers are sent to the AI.

## Structure

```
index.html            the whole app
key-test.html         hidden page that tests the API key
api/roast.js          Vercel function, holds the OpenRouter key
api/test.js           key tester behind ADMIN_TOKEN
vercel.json           function timeouts, noindex header
scripts/check.js      syntax check used by CI
.github/workflows/    ci.yml
```

## Deploy

1. Push to GitHub and import the repo in Vercel.
2. Add `OPENROUTER_API_KEY` in Project Settings, Environment Variables (see `.env.example` for optional ones).
3. Deploy.

## Test your key

Set `ADMIN_TOKEN` in Vercel, redeploy, open `/key-test.html` and enter the token. It checks the key against OpenRouter and sends a tiny request to each model. "Dry-run a real roast" runs the actual roast code path on a sample prompt and shows per-model timing and errors. Without `ADMIN_TOKEN` the endpoint returns 404. The page is unlinked and `noindex`, not secret by itself; the token is the lock.

## Develop

```
npm run check
npx vercel dev
```

## Notes

- Free model names churn, so the API asks OpenRouter for the current `:free` models (cached 1h). Pin your own with `OPENROUTER_MODELS`.
- OpenRouter limits free models per account (reported as about 50 requests a day, about 1,000 once you have bought $10 of credit). A public site can burn through that fast.
- The rate limit in `api/roast.js` is per instance. Use Upstash or Vercel KV for a strict one.
- Unlisted titles are never shown by name; only a built-in list of well-known series is.
