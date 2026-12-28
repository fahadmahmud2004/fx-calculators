"""Draws src/minis.webp, the small pictures in the toolbar's list, from the calculators themselves.
Run it after the look of one has changed: npm run build && python3 minis.py && npm run build
Needs Google Chrome and Pillow; CHROME=/path/to/chrome where it is somewhere else."""
import os, pathlib, subprocess, tempfile
from PIL import Image

# the same order as MINIS in src/mount.ts
ALL = '991ex:black 991ex:blue 991ex:pink 991cw:black 991cw:pink 991es:black 991es:blue 991es:pink 991es:classic 100ms:black 100ms:classic'.split()
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
W, H = 78, 170
here = pathlib.Path(__file__).resolve().parent

with tempfile.TemporaryDirectory() as tmp:
    page, shot = pathlib.Path(tmp, 'p.html'), pathlib.Path(tmp, 's.png')
    calcs = ''.join('<casio-calc model="%s" color="%s" save="off" sound="off" width="300" bar="off"></casio-calc>' % tuple(p.split(':')) for p in ALL)
    page.write_text(f'<!doctype html><meta charset="utf-8"><style>body{{margin:0;display:grid;grid-template-columns:repeat({len(ALL)},340px);padding:20px 0;align-items:start}}</style><body>{calcs}<script src="{(here / "casio.js").as_uri()}"></script>')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', f'--user-data-dir={tmp}/chrome', '--default-background-color=00000000', f'--window-size={340 * len(ALL)},720',
                    '--hide-scrollbars', '--virtual-time-budget=5000', f'--screenshot={shot}', page.as_uri()], check=True, capture_output=True)
    im = Image.open(shot).convert('RGBA')

out = Image.new('RGBA', (W * len(ALL), H))
for i in range(len(ALL)):
    c = im.crop((i * 340, 0, i * 340 + 340, im.height))
    solid = c.getchannel('A').point(lambda v: v if v >= 250 else 0)  # the body without its soft shadow
    c.putalpha(solid)
    c = c.crop(solid.getbbox())
    k = min((W - 2) / c.width, (H - 2) / c.height)
    t = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    out.paste(t, (i * W + (W - t.width) // 2, (H - t.height) // 2))
out.save(here / 'src/minis.webp', quality=82, method=6, alpha_quality=90)
