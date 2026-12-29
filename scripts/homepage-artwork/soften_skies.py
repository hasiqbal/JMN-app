"""Calms the painted skies and the light on the masjid, so they read as natural light.

Usage: python3 soften_skies.py <folder with the original layers> <assets/images/home>
"""
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE, OUT = Path(sys.argv[1]), Path(sys.argv[2])
# sky saturation, cloud contrast, brightness, (tint, how much of it), masjid saturation
SKIES = {
    'fajr': (0.70, 0.7, 0.98, ((40, 62, 104), 0.22), 0.76),
    'dhuhr': (0.72, 0.42, 0.90, ((70, 118, 158), 0.15), 0.84),
    'asr': (0.80, 0.6, 0.94, ((84, 112, 130), 0.10), 0.86),
    'maghrib': (0.70, 0.7, 0.95, ((64, 66, 104), 0.20), 0.80),
    'isha': (0.75, 0.9, 1.05, ((14, 24, 46), 0.15), 0.82),
}


def saturate(rgb, amount):
    grey = (rgb @ np.array([0.2126, 0.7152, 0.0722], 'float32'))[..., None]
    return grey + (rgb - grey) * amount


def load(path, mode):
    return np.asarray(Image.open(path).convert(mode), 'float32')


def save(array, name):
    Image.fromarray(array.clip(0, 255).astype('uint8')).save(OUT / f'{name}.webp', quality=86, method=4)


def build(name):
    saturation, clouds, brightness, (tint, tint_amount), masjid_saturation = SKIES[name]
    sky = load(SOURCE / f'sky-{name}.webp', 'RGB')
    # The average colour of each line of sky, without the clouds. Clouds are then mixed back in.
    plain = np.repeat(sky.mean(axis=1, keepdims=True), sky.shape[1], axis=1)
    sky = saturate(plain + (sky - plain) * clouds, saturation)
    save((sky * (1 - tint_amount) + np.array(tint, 'float32') * tint_amount) * brightness, f'sky-{name}')

    masjid = load(SOURCE / f'masjid-{name}.webp', 'RGBA')
    outline = masjid[..., 3:] / 255
    save(np.dstack([saturate(masjid[..., :3], masjid_saturation), masjid[..., 3]]), f'masjid-{name}')
    path = SOURCE / f'light-{name}.webp'
    if path.exists():
        light = load(path, 'RGBA')
        # Light belongs on the building only. The sky has its own.
        save(np.dstack([saturate(light[..., :3], masjid_saturation), light[..., 3:] * outline]), f'light-{name}')


if __name__ == '__main__':
    with Pool(3) as pool:
        pool.map(build, SKIES)
