"""Content parity: every visible text string in the main content of each live page (captured in
reference/dump/rendered/*.textnodes.tsv) must appear in the corresponding built page. Run after build.
Usage: python -I site/tests/parity.py <repo-root>"""
import sys, os, re
from bs4 import BeautifulSoup
root = sys.argv[1] if len(sys.argv) > 1 else '.'
PAGES = {'index': 'index.html', 'deployable-lab': 'deployable-lab.html', 'testing-services': 'testing-services.html',
         'quick-turn-am': 'quick-turn-am.html', 'why-astro': 'why-astro.html', 'instant-quote': 'instant-quote.html',
         'supplier-terms': 'supplier-terms.html'}
ALLOWED = {('deployable-lab', 'New List Item'): 'renamed to its image label (open question Q5.4)',
           ('index', '0'): 'cart count, cart removed (Q8)', ('instant-quote', '0'): 'stepper value',
           ('deployable-lab', 'View fullsize'): 'lightbox button of an image that is replaced by an SVG diagram (Q9)',
           ('instant-quote', 'Choose Mail and send the PDF to sales@astrotestlab.com. Allow 1 business day for approval.'): 'set at runtime from quote-config.json, depends on browser share support'}
def norm(s):
    s = s.replace('\u00a0', ' ').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    s = re.sub(r'\s+', ' ', s).strip().lower()
    return re.sub(r' ([,.+])', r'\1', s)
total_missing = 0
for slug, built in PAGES.items():
    tsv = os.path.join(root, 'reference/dump/rendered', slug + '.textnodes.tsv')
    html = open(os.path.join(root, 'site/_site', built), encoding='utf-8').read()
    soup = BeautifulSoup(html, 'lxml')
    for t in soup(['script', 'style']):
        if t.get('id') != 'quote-config': t.decompose()
    page_text = norm(soup.get_text(' ')) + ' ' + norm(html)
    missing = []
    for line in open(tsv, encoding='utf-8'):
        region, sec, shown, kind, text = line.rstrip('\n').split('\t', 4)
        if region != 'MAIN' or shown != 'shown' or kind.startswith('svg'):
            continue
        n = norm(text)
        if len(n) < 2 or n in ('|', '•', '—', '−', '+', '*', '$0', '1', '2', '01', '02', '03', '04', '05', '06'):
            continue
        if (slug, text.strip()) in ALLOWED:
            continue
        if n not in page_text and not (',' in n and all(part.strip() in page_text for part in n.split(','))):
            missing.append(text.strip())
    total_missing += len(missing)
    print(f'{slug:18} missing {len(missing)}')
    for m in missing: print('    -', m[:140])
print('TOTAL MISSING', total_missing)

# calls to action: every link target in live main content must exist on the new page (internal paths may carry the base path)
import json
from urllib.parse import unquote
bad = 0
for slug, built in PAGES.items():
    inv = json.load(open(os.path.join(root, 'reference/dump/rendered', slug + '.inventory.json'), encoding='utf-8'))
    html = unquote(open(os.path.join(root, 'site/_site', built), encoding='utf-8').read()).replace('&amp;', '&')
    for l in inv['links']:
        if l['region'] != 'MAIN' or not l['href']: continue
        h = unquote(l['href'])
        ok = (f'href="{h}"' in html) or (h.startswith('/') and re.search(r'href="[^"]*' + re.escape(h) + '"', html))
        if not ok: bad += 1; print(f'CTA MISSING {slug}: {l.get("text")!r} -> {h}')
print('CTA MISSING TOTAL', bad)
