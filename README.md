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
  quote-config.json     quote tool prices, rules, turnaround and dates (from the pricing sheet)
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
| Quote tool prices, rules or dates | `site/content/quote-config.json`, then `npm test` |
| Turn analytics off | Build variable `ANALYTICS=off`, or empty `analytics.posthogKey` |

## Cloudflare build settings

Build command `npm run ci`, deploy command `npx wrangler deploy`, production branch `main`. No variables are needed for the preview.

The build writes `_headers` (security policy and caching) and `_redirects` (old Squarespace addresses). The security policy allows only this site's own scripts plus two hashed inline ones, so a new third-party script or service must be added to the list in `site/build.mjs`.

## Launch on astrotestlab.com

The domain is registered at GoDaddy, and its DNS is run by Squarespace (nameservers `connect1` and `connect2.squarespacedns.com`). The registration can stay at GoDaddy; only the nameservers change. DNSSEC is off, so nothing has to be turned off first. Checked December 29, 2026.

1. Get ASTRO's approval of the content, prices and privacy page.
2. In Squarespace, open the domain's DNS settings and copy every record. Email runs on Microsoft 365, and DMARC is set to reject, so a missing record stops mail. These must match exactly in Cloudflare, all set to "DNS only":

   | Type | Name | Value |
   | --- | --- | --- |
   | MX | `@` | `astrotestlab-com.mail.protection.outlook.com`, priority 0 |
   | TXT | `@` | `v=spf1 include:spf.protection.outlook.com -all` |
   | TXT | `@` | `NETORGFT6384465.onmicrosoft.com` |
   | TXT | `@` | the `google-site-verification=...` value |
   | TXT | `_dmarc` | `v=DMARC1; p=reject; rua=mailto:it@astrotestlab.com` |
   | CNAME | `selector1._domainkey` | `selector1-astrotestlab-com._domainkey.netorgft6384465.onmicrosoft.com` |
   | CNAME | `selector2._domainkey` | `selector2-astrotestlab-com._domainkey.netorgft6384465.onmicrosoft.com` |

3. In the Cloudflare account that hosts this site, choose Add a domain > astrotestlab.com > Free plan. Compare the imported records with the copy and add any that are missing. Keep the Squarespace website records (`@` and `www`) for now.
4. At GoDaddy, open the domain > Nameservers > use my own, and enter the two nameservers Cloudflare shows. The old site keeps running. Wait until Cloudflare says Active, then send a test email to and from sales@astrotestlab.com.
5. Switch the website: set the build variables `SITE_PREVIEW=false` and `SITE_ORIGIN=https://astrotestlab.com`, delete the Squarespace `@` and `www` web records in Cloudflare (not the email ones), uncomment `routes` in `wrangler.jsonc`, and push.
6. Open the main pages on the real domain, make a test quote, and submit the sitemap in Google Search Console.
7. Delete `.github/workflows/pages.yml` and turn off GitHub Pages.

**Undo:** to bring the old site back, remove the custom domains from the Worker and restore the Squarespace web records in Cloudflare. To undo a bad update, use Deployments > roll back. Keep the Squarespace plan until the new site has run for a few weeks; do not cancel the domain or email at GoDaddy.
