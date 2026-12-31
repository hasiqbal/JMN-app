"""The homepage header: six photographed skies, and the masjid lit to match each one.

  pip install pillow numpy scipy
  python3 build_header.py <repo-root> <folder of Poly Haven tonemapped JPGs> <out-dir> [names]

Skies are photographs from polyhaven.com (CC0, free for any use). The masjid is the
architect's own drawing: its sky is cut away and the real pixels are relit, so the
building is identical in every picture. No generative model is involved.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT, PHOTOS, OUT = sys.argv[1:4]
from build_plates import X0, X1, Y1, load, matte, lights, lin, srgb, hexc, smooth  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
# The whole frame is 1548 x 2160. The files hold only the part with the building in it.
W, FRAME = 1548, 2160
CUT = (0.5, 0.957)
S = W / (X1 - X0)
SKY = 1440          # square
HORIZON = 0.86      # where the horizon sits in the sky files
DOME_FOOT = .689    # where the dome meets the wall, down the whole frame
PAD = 600           # spare rows above the drawing
FIELD = 58          # degrees across, close to the drawing's own view

# photo, direction (0-1 across the panorama), brightness, contrast, saturation, tint, darker towards the top
SKIES = {
    'fajr': ('syferfontein_0d_clear_puresky', .625, .30, 1.10, .92, (.88, .94, 1.12), .55),
    'sunrise': ('qwantani_sunset_puresky', .715, .68, 1.10, 1.05, (1.08, .96, .92), .60),
    'dhuhr': ('kloofendal_48d_partly_cloudy_puresky', .87, 1.10, 1.05, .92, (.86, 1.08, 1.0), .46),
    'asr': ('wasteland_clouds_puresky', .20, .80, 1.05, .74, (1.16, .97, .96), .66),
    'maghrib': ('belfast_sunset_puresky', .615, .50, 1.22, 1.12, (1.10, .92, .90), .50),
    'isha': ('kloppenheim_02_puresky', .30, .085, 1.35, .80, (.62, .86, 1.45), .55),
}
# exposure, tint, contrast, windows, lattice, spill, light from left (-) or right (+)
LIGHT = {
    'fajr': (.30, (.84, .92, 1.16), 1.05, .80, .24, .28, .25),
    'sunrise': (.80, (1.24, .97, .72), 1.16, .22, .06, .06, .34),
    'dhuhr': (.98, (1.02, 1.0, .97), 1.10, 0, 0, 0, 0),
    'asr': (.92, (1.15, .99, .80), 1.16, 0, 0, 0, -.26),
    'maghrib': (.44, (1.22, .88, .82), 1.08, .95, .32, .34, -.30),
    'isha': (.115, (.66, .86, 1.36), 1.0, 1.0, .62, .75, 0),
}


def sky(name):
    photo, across, bright, contrast, sat, tint, top = SKIES[name]
    im = np.asarray(Image.open(f'{PHOTOS}/{photo}.jpg').convert('RGB'))
    ph, pw, _ = im.shape
    f = SKY / 2 / np.tan(np.radians(FIELD / 2))
    pitch = np.arctan((HORIZON - .5) * SKY / f)
    x, y = np.meshgrid(np.arange(SKY) + .5 - SKY / 2, SKY / 2 - np.arange(SKY) - .5)
    up = y * np.cos(pitch) + f * np.sin(pitch); ahead = f * np.cos(pitch) - y * np.sin(pitch)
    el = np.maximum(np.arctan2(up, np.hypot(x, ahead)), np.radians(1.2))  # nothing below the horizon
    u = (across + np.arctan2(x, ahead) / (2 * np.pi)) % 1 * pw; v = (.5 - el / np.pi) * ph
    a = np.stack([ndi.map_coordinates(im[..., i].astype(np.float32), [v, u], order=3, mode='wrap') for i in range(3)], -1)
    a = lin(np.clip(a / 255, 0, 1))
    grey = (a @ np.array([.2126, .7152, .0722]))[..., None]
    a = np.clip(grey + (a - grey) * sat, 0, None) * np.array(tint) * bright
    a = .18 * (np.maximum(a, 1e-6) / .18) ** contrast
    h = np.arange(SKY)[:, None, None] / SKY
    a = a * (top + (1 - top) * smooth(.25, .85, h))
    a = a / (1 + np.maximum(a - .6, 0) * .9)                     # soft highlights
    out = srgb(a) + np.random.default_rng(1).normal(0, .004, (SKY, SKY, 1))   # stops banding
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/sky-{name}.webp', quality=88, method=6)


def fit(m, box):
    # The frame reaches above the drawing, where there is only sky.
    m = np.pad(m.astype(np.float32), [(PAD, 0), (0, 0), (0, 0)][:m.ndim], mode='edge')
    box = (box[0], box[1] + PAD, box[2], box[3] + PAD); ch = [m] if m.ndim == 2 else [m[..., i] for i in range(m.shape[2])]
    size = (W, round(FRAME * (CUT[1] - CUT[0])))
    r = [np.asarray(Image.fromarray(c).resize(size, Image.LANCZOS, box=box)) for c in ch]
    return r[0] if m.ndim == 2 else np.stack(r, -1)


def masjid(name):
    exp, tint, con, glass, lattice, spill, side = LIGHT[name]
    a = load(); fg, fgc = matte(a); gl, lt = lights(a)
    base = Y1 - FRAME / S                                         # top of the whole frame, in the drawing
    box = (X0, base + CUT[0] * FRAME / S, X1, base + CUT[1] * FRAME / S)
    A = np.clip(fit(fg, box), 0, 1)[..., None]; alb = lin(np.clip(fit(fgc, box), 0, 1))
    G = np.clip(fit(gl, box), 0, 1); Lt = np.clip(fit(lt, box), 0, 1)
    X = np.linspace(0, 1, W)[None, :]
    # The drawing's own blue sky still shows in the dome's rim and between the leaves. Take it out.
    Y = np.arange(alb.shape[0])[:, None] / FRAME + CUT[0]
    grey = (alb @ np.array([.2126, .7152, .0722]))[..., None]
    dome = ((Y < DOME_FOOT) & (abs(X - .5) < .16))[..., None]
    alb = np.where(dome, grey * np.array([1.05, .99, .93]), alb)
    leaves = (((X < .032) | (X > .975)) & (alb[..., 2] > alb[..., 0] * 1.05))[..., None]
    alb = np.where(leaves, grey * np.array([.22, .30, .16]), alb)
    b = .18 * (np.maximum(alb, 1e-5) / .18) ** con * np.array(tint) * exp * (1 + side * (2 * X - 1))[..., None]
    b = np.where(b > .55, .55 + (b - .55) / (1 + 1.6 * (b - .55)), b)   # keeps the brickwork in the dome
    unlit = np.clip(srgb(b), 0, 1)
    save(unlit, A, f'masjid-{name}', 86)
    if not glass: return
    warm = lin(hexc('#ffc56e' if name == 'isha' else '#ffb765')); deep = lin(hexc('#ff9a3c'))
    k = W / 1290
    gv = .80 + .20 * np.sqrt(np.clip(alb.mean(-1) * 6, 0, 1))
    lit = b * (1 - (G * min(1, glass * 1.2))[..., None]) + warm * (G * gv * glass)[..., None] + deep * (Lt * lattice)[..., None]
    em = G * glass + Lt * lattice * .6
    lit = lit + alb * deep * ((ndi.gaussian_filter(em, 16 * k) + 1.1 * ndi.gaussian_filter(em, 60 * k)) * spill)[..., None] * 1.5
    target = np.clip(srgb(lit), 0, 1)
    al = np.clip((np.abs(target - unlit) / np.maximum(np.where(target > unlit, 1 - unlit, unlit), 1e-3)).max(-1), 0, 1)[..., None]
    col = np.clip((target - unlit * (1 - al)) / np.maximum(al, 1e-3), 0, 1)
    save(np.where(al > .004, col, target), al * A, f'light-{name}', 72)


def save(rgb, alpha, name, quality):
    grey = (rgb @ np.array([.2126, .7152, .0722]))[..., None]
    rgb = np.clip(grey + (rgb - grey) * .88, 0, 1)
    x = np.concatenate([rgb, np.clip(alpha, 0, 1)], -1)
    Image.fromarray((x * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=quality, method=6)


def one(job):
    (sky if job[0] == 'sky' else masjid)(job[1]); return job


if __name__ == '__main__':
    names = sys.argv[4:] or list(SKIES)
    with ProcessPoolExecutor(4) as ex:
        for job in ex.map(one, [(k, n) for n in names for k in ('sky', 'masjid')]): print(*job, flush=True)
