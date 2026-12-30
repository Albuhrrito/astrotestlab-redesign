# Site stats dashboard

Private page at https://stats.astrotestlab.com with a tab for each site (ASTRO and CHILL). It reads PostHog and shows no personal data.

- **Who can open it:** the email list in Cloudflare: Zero Trust > Access controls > Policies > "Stats dashboard viewers". Each person signs in with a code sent to their email. Edit the list there; nothing here needs to change.
- **How it stays private:** `src/worker.js` checks the Cloudflare Access pass on every request, files included, and refuses anything else. There is no `workers.dev` address.
- **PostHog key:** a secret named `POSTHOG_KEY` on the `astro-stats` Worker (Settings > Variables and secrets). It is a personal API key limited to "Query Read" on the ASTRO project. Never put it in this repository.
- **Places on the globe:** each site asks its own `/api/place` once per visit (Cloudflare's guess at the city, rounded to about 10 km, no IP address) and sends it to PostHog as `visitor_place`. PostHog cannot look places up itself because the sites run without cookies. Recorded from December 30, 2026.
- **Dark and light:** ASTRO opens dark and CHILL opens light. The switch lasts until the page is reloaded. Colors for all four are at the top of `app.css`.
- **Freshness:** answers are kept for five minutes, then asked for again.

## Where things are

```
src/worker.js, access.js   sign-in check, PostHog calls, security headers
src/queries.js             the questions asked of PostHog
public/js/model.js         names of pages, parts, tests and actions, and all the totals
public/js/charts.js        2D charts      public/js/stage.js   3D scenes at the top
public/js/globe.js         the traffic globe; its map is public/img/earth.webp (Natural Earth, public domain; made by dev/bake-earth.mjs)
public/css/app.css         both color themes
dev/                       local preview with made-up numbers and the sign-in tests; never uploaded
```

## Commands, from the repository root

```
node stats/dev/serve.mjs            preview with sample numbers at http://localhost:4180
node stats/dev/access.test.mjs      sign-in tests
npx wrangler deploy -c stats/wrangler.jsonc
```

Cloudflare build: root directory `/`, build command `node stats/dev/access.test.mjs`, deploy command `npx wrangler deploy -c stats/wrangler.jsonc`, branch `main`.
