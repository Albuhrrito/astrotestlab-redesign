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

1. In `site/content/site.json` set `"preview": false` (removes the ribbon, `noindex` and the robots block).
2. In the workflow, build with `SITE_BASE: ""` and `SITE_CNAME: astrotestlab.com`.
3. DNS: apex A records 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 (AAAA 2606:50c0:8000::153 … 8003::153), `www` CNAME to the Pages host. Do not touch MX/SPF/DKIM.
4. In repository Settings → Pages, set the custom domain and enable "Enforce HTTPS".
