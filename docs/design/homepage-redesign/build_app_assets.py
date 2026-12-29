"""Crop the generated plates and brand art into the small files the app bundles.
  python3 build_app_assets.py <repo-root> <plates-dir> <sponsor-logo>
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

ROOT, PLATES, SPONSOR = sys.argv[1:4]
OUT = f'{ROOT}/assets/images/home/'

# Time-of-day strip behind Project Rebuild: dome, roofline and upper facade.
for n in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha'):
    im = Image.open(f'{PLATES}/masjid-{n}.webp').convert('RGB').crop((0, 985, 1290, 1745))
    im.resize((780, 460), Image.LANCZOS).save(f'{OUT}masjid-{n}.webp', quality=82, method=6)

# Fundraising picture: the three-quarter view, cropped clear of the parked cars, in late gold light.
im = Image.open(f'{ROOT}/assets/images/masjid/JMN_page_7.png').convert('RGB').crop((43, 77, 2296, 1576)).crop((60, 130, 1935, 1105))
a = np.asarray(im).astype(np.float32) / 255
h, w, _ = a.shape
y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h
lum = (a @ np.array([.3, .59, .11], np.float32))[..., None]
sky = np.clip((a[..., 2] - a[..., 0] - .06) / .14, 0, 1) * np.clip((lum[..., 0] - .42) / .12, 0, 1) * (y < .62)
sky = np.asarray(Image.fromarray((sky * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)[..., None] / 255
stops = np.array([[.16, .33, .40], [.42, .56, .56], [.93, .80, .58], [.98, .84, .60]])
grad = np.stack([np.interp(y, [0, .28, .55, .7], stops[:, i]) for i in range(3)], -1)
detail = lum - np.asarray(Image.fromarray((lum[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))).astype(np.float32)[..., None] / 255
bld = np.clip(((a - .5) * 1.08 + .5) * np.array([1.10, .99, .82]), 0, 1)
out = bld * (1 - sky) + np.clip(grad + detail * .5, 0, 1) * sky
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((1170, 608), Image.LANCZOS).save(f'{OUT}project-rebuild.webp', quality=80, method=6)

# The star lattice from the masjid's own facade, as a transparent white pattern.
g = Image.open(f'{ROOT}/assets/images/masjid/JMN_page_2.png').convert('L').crop((43, 77, 2296, 1576)).crop((822, 552, 1456, 656))
g = ImageOps.autocontrast(g.resize((1268, 208), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.1)))
m = np.clip((np.asarray(g).astype(float) - 95) / 50, 0, 1)
z = np.full(m.shape + (4,), 255, np.uint8); z[..., 3] = (255 * (1 - m)).astype(np.uint8)
Image.fromarray(z).save(f'{OUT}facade-lattice.webp', lossless=False, quality=70, alpha_quality=80, method=6)

# Emblem without the wordmark, so it stays legible at header size.
l = Image.open(f'{ROOT}/assets/images/masjid-logo.png').convert('RGBA').crop((180, 0, 420, 268))
l.crop(l.getbbox()).save(f'{OUT}masjid-emblem.png', optimize=True)

# Sponsor artwork, untouched apart from trimming the blank margin.
s = Image.open(SPONSOR).convert('RGB')
box = ImageOps.invert(s.convert('L')).point(lambda v: 255 if v > 12 else 0).getbbox()
s.crop(box).save(f'{OUT}sponsor-boothtown.png', optimize=True); print('sponsor', box)
