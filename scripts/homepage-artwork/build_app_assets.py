"""Crop the generated plates and brand art into the small files the app bundles.
  python3 build_app_assets.py <repo-root> <plates-dir> <sponsor-logo>
"""
import sys
import numpy as np
from PIL import Image, ImageOps

ROOT, PLATES, SPONSOR = sys.argv[1:4]
OUT = f'{ROOT}/assets/images/home/'

# Time-of-day strip behind Project Rebuild: dome, roofline and upper facade.
for n in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha'):
    im = Image.open(f'{PLATES}/masjid-{n}.webp').convert('RGB').crop((0, 985, 1290, 1745))
    im.resize((780, 460), Image.LANCZOS).save(f'{OUT}masjid-{n}.webp', quality=82, method=6)

# Fundraising picture: the three-quarter view, cropped clear of the parked cars. The architect's own
# sky and light, only slightly less blue and a little warmer.
im = Image.open(f'{ROOT}/assets/images/masjid/JMN_page_7.png').convert('RGB').crop((43, 77, 2296, 1576)).crop((60, 130, 1935, 1105))
a = np.asarray(im).astype(np.float32) / 255
grey = (a @ np.array([.2126, .7152, .0722], np.float32))[..., None]
a = np.clip((grey + (a - grey) * .84) * np.array([1.05, 1.0, .94], np.float32), 0, 1)
Image.fromarray((a * 255).astype(np.uint8)).resize((1170, 608), Image.LANCZOS).save(f'{OUT}project-rebuild.webp', quality=84, method=6)

# Emblem without the wordmark, so it stays legible at header size.
l = Image.open(f'{ROOT}/assets/images/masjid-logo.png').convert('RGBA').crop((180, 0, 420, 268))
l.crop(l.getbbox()).save(f'{OUT}masjid-emblem.png', optimize=True)

# Sponsor artwork, untouched apart from trimming the blank margin.
s = Image.open(SPONSOR).convert('RGB')
box = ImageOps.invert(s.convert('L')).point(lambda v: 255 if v > 12 else 0).getbbox()
s.crop(box).save(f'{OUT}sponsor-boothtown.png', optimize=True); print('sponsor', box)
