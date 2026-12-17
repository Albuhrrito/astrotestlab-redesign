"""One-off: turn ASTRO's photos (reference/assets/files, captured from astrotestlab.com) into
responsive WebP + JPEG files in site/public/photos and write site/content/photos.json.
Run locally (needs Pillow); the output is committed, so CI does not need Python.
Usage: python -I site/tools/prepare_photos.py <repo-root>"""
import sys, os, json
from PIL import Image
root = sys.argv[1]
src_dir = os.path.join(root, 'reference/assets/files')
out_dir = os.path.join(root, 'site/public/photos')
os.makedirs(out_dir, exist_ok=True)
# key: (file prefix in reference/assets/files, live alt text — all empty on the live site)
PHOTOS = {
  'launch': '019_', 'falling': '030_', 'falling-2': '046_', 'polaris-lab': '033_', 'lab-floor': '047_',
  'evidence-hologram': '021_', 'pathfinder': '020_', 'test-lab': '026_', 'printed-parts': '022_',
  'sls': '023_', 'fdm-bracket': '036_', 'cf-bracket': '031_', 'ceramics': '027_', 'test-frame': '044_',
  'rig-lab': '025_',
}
WIDTHS = [800, 1600, 2400]
reg = {}
for key, prefix in PHOTOS.items():
    fn = next(f for f in os.listdir(src_dir) if f.startswith(prefix))
    im = Image.open(os.path.join(src_dir, fn)).convert('RGB')
    W, H = im.size
    widths = [w for w in WIDTHS if w < W] + [min(W, WIDTHS[-1])]
    widths = sorted(set(widths))
    files = []
    for w in widths:
        h = round(H * w / W)
        r = im.resize((w, h), Image.LANCZOS) if w != W else im
        name = f'{key}-{w}.webp'
        r.save(os.path.join(out_dir, name), 'WEBP', quality=74, method=6)
        files.append({'w': w, 'file': name, 'bytes': os.path.getsize(os.path.join(out_dir, name))})
    fb_w = min(1600, W); fb = im.resize((fb_w, round(H * fb_w / W)), Image.LANCZOS) if fb_w != W else im
    fb_name = f'{key}-{fb_w}.jpg'; fb.save(os.path.join(out_dir, fb_name), 'JPEG', quality=78, optimize=True, progressive=True)
    reg[key] = {'source': fn, 'width': W, 'height': H, 'alt': '', 'webp': files, 'jpg': fb_name}
    print(f'{key:18} {W}x{H}  ' + '  '.join(f"{f['w']}w {f['bytes']//1024}KB" for f in files))
json.dump(reg, open(os.path.join(root, 'site/content/photos.json'), 'w', encoding='utf-8'), indent=1)
