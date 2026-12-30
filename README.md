# ASTRO website

Static site for ASTRO (Additive Science & Technology Research Operations). Plain HTML, CSS and JavaScript. The only server code is `worker/place.js`, a small helper for the traffic globe on the stats dashboard.

- **Host:** Cloudflare Workers static assets (`wrangler.jsonc`), rebuilt on every push to `main`
- **Analytics:** PostHog, cookieless and self-hosted (`site/assets/js/analytics.js`)
- **Live:** https://astrotestlab.com

## Commands (Node 22 or newer)

```
npm run preview    build, then open http://localhost:4173
npm run ci         quote price tests, build, link check
```

## Where things are

```
site/content/*.json     all words, tables, links and prices. Edit here first.
  site.json             navigation, footer, CHILL link, analytics key, preview switch
  quote-config.json     quote tool prices, rules, turnaround and dates (from the pricing sheet)
  testing-services.json testing page, including the CHILL / materials split
  privacy.json          privacy page
site/src/               page templates and SVG graphics
site/assets/css, js     styles and scripts
  js/scenes/            3D: lab (robot cell), globe, coldplate, specimen, volumes; studio.js is shared
  vendor/               three.js r187, jsPDF 2.5.1, PostHog 1.467.17 (versions are in the file names)
site/public/            logos, photos, social images
site/tests/             price tests and link check
worker/place.js         the visitor's rough city, asked once per visit (listed on the privacy page)
stats/                  private stats dashboard, a separate Worker (see stats/README.md)
```

## Common changes

| To change | Do this |
| --- | --- |
| Where CHILL links to | `chill.url` in `site/content/site.json` |
| Quote tool prices, rules or dates | `site/content/quote-config.json`, then `npm test` |
| Turn analytics off | Build variable `ANALYTICS=off`, or empty `analytics.posthogKey` |

## Cloudflare build settings

Build command `npm run ci`, deploy command `npx wrangler deploy`, production branch `main`. No variables are needed. Set `SITE_PREVIEW=true` to build a hidden preview instead.

The build writes `_headers` (security policy and caching) and `_redirects` (old Squarespace addresses). The security policy allows only this site's own scripts plus two hashed inline ones, so a new third-party script or service must be added to the list in `site/build.mjs`.

## Domain

`astrotestlab.com` has been served from here since December 30, 2026. Both ASTRO sites live in ASTRO's Cloudflare account: this Worker (`astrotestlab`) and CHILL (`astrocoolinglab`, on `astrocoolinglab.com`). The domain is registered at GoDaddy, which only holds the registration and the nameserver setting (`chin` and `yevgen.ns.cloudflare.com`).

Email runs on Microsoft 365. These records in Cloudflare must stay, all "DNS only":

| Type | Name | Value |
| --- | --- | --- |
| MX | `@` | `astrotestlab-com.mail.protection.outlook.com`, priority 0 |
| TXT | `@` | `v=spf1 include:spf.protection.outlook.com -all` |
| TXT | `@` | `NETORGFT6384465.onmicrosoft.com` |
| TXT | `@` | the `google-site-verification=...` value |
| TXT | `_dmarc` | `v=DMARC1; p=reject; rua=mailto:it@astrotestlab.com` |
| CNAME | `selector1._domainkey` | `selector1-astrotestlab-com._domainkey.netorgft6384465.onmicrosoft.com` |
| CNAME | `selector2._domainkey` | `selector2-astrotestlab-com._domainkey.netorgft6384465.onmicrosoft.com` |

**Undo a bad update:** in Cloudflare, open the Worker > Deployments > roll back.

**Bring the old Squarespace site back** (only while that plan is still paid for): remove the two custom domains from the Worker, then add A records for `@` to `198.185.159.144`, `198.185.159.145`, `198.49.23.144` and `198.49.23.145`, and a CNAME for `www` to `ext-sq.squarespace.com`, all "DNS only".
