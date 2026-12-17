# ASTRO website (redesign preview)

Static site for ASTRO (Additive Science & Technology Research Operations), built for GitHub Pages.
No framework and no runtime dependencies; the only third-party script is jsPDF 2.5.1, loaded on demand by the instant quote (same as the current site).

## Layout

```
site/
  build.mjs            content -> _site/ (Node >= 20, no packages)
  content/*.json       all copy, tables and the quote configuration (edit here, not in components)
  content/quote-config.json   rates, NRE tiers, discount and dates for the instant quote
  src/                 layout, components, SVG graphics and page templates
  assets/css, js/      visual system and interaction scripts
  public/              logo and favicons (as supplied), social images
  tests/               quote.test.mjs (pricing regression), parity.py (copy parity, needs the local capture)
.github/workflows/pages.yml   test, build and deploy on push to main
```

## Commands

```
node site/tests/quote.test.mjs     # 16 live-verified quotes + input, email, date and stamp rules
node site/build.mjs                # writes site/_site (SITE_BASE defaults to /astrotestlab-redesign)
node site/serve.mjs                # local preview that behaves like GitHub Pages
```

## Going live on astrotestlab.com

Do these in order; until step 2 is done the preview stays on github.io.

1. DNS (at the registrar for astrotestlab.com): apex `A` records 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 (optional `AAAA` 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153) and `www` CNAME `albuhrrito.github.io`. Remove the Squarespace A/CNAME records only; leave MX, SPF, DKIM and any TXT records for email untouched.
2. Repository variable: `gh variable set CUSTOM_DOMAIN --body astrotestlab.com` (Settings → Secrets and variables → Actions → Variables). The next deploy builds for the domain root, writes `CNAME`, removes the preview ribbon, `noindex` and the robots block.
3. Settings → Pages → Custom domain `astrotestlab.com` (or `gh api -X PUT repos/Albuhrrito/astrotestlab-redesign/pages -f cname=astrotestlab.com`), wait for the DNS check, then tick "Enforce HTTPS".
4. Re-run the workflow (`gh workflow run pages.yml`). Old Squarespace paths keep working through the redirect pages.

To roll back, delete the variable and the custom domain; the site returns to the github.io preview.

## Photos and logo

`site/tools/prepare_photos.py` turns ASTRO's photos (captured from the current site, used with permission) into the responsive files in `site/public/photos`. The SVG logos in `site/public/img/logo/` are traced from ASTRO's existing wordmark and Ø mark; the original PNGs are kept in `site/public/img/`.
