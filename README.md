# ASTRO website

Static site for ASTRO (Additive Science & Technology Research Operations). Plain HTML, CSS and JavaScript, no server code.

- **Host:** Cloudflare Workers static assets (`wrangler.jsonc`), rebuilt on every push to `main`
- **Analytics:** PostHog, cookieless and self-hosted (`site/assets/js/analytics.js`)
- **Preview:** https://astrotestlab.albruh.workers.dev (hidden from search engines until launch)

## Commands (Node 22 or newer)

```
npm run preview    build, then open http://localhost:4173
npm run ci         quote price tests, build, link check
```

## Where things are

```
site/content/*.json     all words, tables, links and prices. Edit here first.
  site.json             navigation, footer, CHILL link, analytics key, preview switch
  quote-config.json     instant quote prices, NRE tiers, discount and dates
  testing-services.json testing page, including the CHILL / materials split
  privacy.json          privacy page
site/src/               page templates and SVG graphics
site/assets/css, js     styles and scripts
  js/scenes/            3D: lab (robot cell), globe, coldplate, specimen, volumes; studio.js is shared
  vendor/               three.js r187, jsPDF 2.5.1, PostHog 1.467.17 (versions are in the file names)
site/public/            logos, photos, social images
site/tests/             price tests and link check
```

## Common changes

| To change | Do this |
| --- | --- |
| Where CHILL links to | `chill.url` in `site/content/site.json` |
| Instant quote prices or dates | `site/content/quote-config.json`, then `npm test` |
| Turn analytics off | Build variable `ANALYTICS=off`, or empty `analytics.posthogKey` |

## Cloudflare build settings

Build command `npm run ci`, deploy command `npx wrangler deploy`, production branch `main`. No variables are needed for the preview.

The build writes `_headers` (security policy and caching) and `_redirects` (old Squarespace addresses). The security policy allows only this site's own scripts plus two hashed inline ones, so a new third-party script or service must be added to the list in `site/build.mjs`.

## Launch on astrotestlab.com

1. Get ASTRO's approval of the content, prices and privacy page.
2. Copy every current DNS record. The email records (MX, SPF, DKIM, DMARC) must be identical after the move.
3. Add astrotestlab.com to the Cloudflare account that hosts this site and check the imported records against the copy.
4. Set the build variables `SITE_PREVIEW=false` and `SITE_ORIGIN=https://astrotestlab.com`. This removes the preview banner and lets search engines in.
5. Uncomment `routes` in `wrangler.jsonc`, push, then change the nameservers at the registrar.
6. Send a test email to and from sales@astrotestlab.com, open the main pages, and submit the sitemap in Google Search Console.
7. Delete `.github/workflows/pages.yml` and turn off GitHub Pages.

**Undo:** Cloudflare dashboard > the Worker > Deployments > roll back to an earlier version. Keep the Squarespace site until the new one has run for a few weeks.
