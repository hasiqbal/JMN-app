"""Build the five time-of-day hero plates from the masjid's own head-on architectural render.

No generative model is involved: the sky is matted out and replaced, the real building
pixels are relit, and the real glazing / lattice gaps are lit from within. Geometry is
therefore identical in all five plates.

  pip install pillow numpy scipy
  python3 build_plates.py <repo-root> <out-dir>
"""
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT, OUT = sys.argv[1], sys.argv[-1]
X0, X1, Y1 = 174, 2104, 1312            # crop of the 2253x1499 render
W, H = 1290, 1800                       # 430 x 600 pt @3x
S = W / (X1 - X0)
CX = 1139                               # axis of symmetry in the render

lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def load():
    im = Image.open(f'{ROOT}/assets/images/masjid/JMN_page_2.png').convert('RGB').crop((43, 77, 2296, 1576))
    a = np.asarray(im).astype(np.float32) / 255
    # The parked blue car intrudes bottom right: patch with the mirrored left side.
    xs = np.arange(1905, X1)
    a[1236:Y1, 1905:X1] = a[1236:Y1, 2 * CX - xs]
    return a


def matte(a):
    h, w, _ = a.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    core = (b > r + .06) & (b > .72) & (g > .6) & (yy < 760)
    lab, _ = ndi.label(core)
    core = ndi.binary_erosion(lab == lab[20, 200], iterations=4)
    ys, xs = np.where(core); pick = np.random.default_rng(0).choice(len(ys), 40000)
    ys, xs = ys[pick], xs[pick]
    basis = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, y ** 3], -1)
    B = basis(xs / w, ys / h)
    C = np.linalg.lstsq(B, a[ys, xs], rcond=None)[0]
    clean = basis(xx / w, yy / h) @ C
    d = np.sqrt(((a - clean) ** 2).sum(-1))
    fg = np.clip((d - .045) / .16, 0, 1)
    solid = np.zeros((h, w), bool)
    for x0, y0, x1, y1 in [(232, 552, 746, h), (230, 458, 300, h), (748, 474, 1530, h),
                           (1530, 552, 1972, h), (1974, 458, 2042, h), (0, 860, w, h)]:
        solid[y0:y1, x0:x1] = True
    solid |= ((xx - CX) / 254) ** 2 + ((yy - 474) / 172) ** 2 < 1
    for cx in (275, 2005):
        solid |= ((xx - cx) / 24) ** 2 + ((yy - 412) / 40) ** 2 < 1
    # Lower side areas (hill, park) are ground, not sky
    fg = np.maximum(fg, smooth(700, 790, yy))
    fg[solid] = 1
    fg = np.where((yy < 560) & (xx > 330) & (xx < 860) & (fg < .25), 0, fg)
    fgc = np.where(fg[..., None] > .02, (a - clean * (1 - fg[..., None])) / np.maximum(fg[..., None], .15), a)
    return fg, np.clip(fgc, 0, 1)


def lights(a):
    """Emission masks: glazing (0) and the gaps in the star lattice (1)."""
    h, w, _ = a.shape
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = a @ np.array([.3, .59, .11])
    tree = ndi.gaussian_filter(((g - b > .035) & (g > r - .01)).astype(np.float32), 2.2)
    glass = np.zeros((h, w), np.float32); lat = np.zeros_like(glass)
    L, R = 150, 1150
    up, lo = (675, 887), (1022, 1225)
    cols = [(L+153, L+239), (L+308, L+394), (L+461, L+547), (R+428, R+518), (R+583, R+673), (R+736, R+826)]
    inner = [(L+752, L+814), (R+163, R+229)]
    yy = np.arange(h, dtype=np.float32)[:, None]
    for i, (x0, x1) in enumerate(cols + inner):
        lv = [.95, .8, 1, 1, .78, .92, 1, 1][i]
        for k, (y0, y1) in enumerate((up, lo)):
            f = 1 - .45 * (yy[y0:y1] - y0) / (y1 - y0) if k == 0 else .5 + .25 * (yy[y0:y1] - y0) / (y1 - y0)
            glass[y0:y1, x0:x1] = lv * f
        lat[888:1019, x0:x1] = lv
    for x0, x1 in ((1047, 1133), (1145, 1230)):
        glass[675:910, x0:x1] = 1 - .4 * (yy[675:910] - 675) / 235
    # Keep the dark glazing bars
    rows = [(778, 784), (756, 762), (789, 796), (1121, 1127)]
    for y0, y1 in (rows[0],): glass[y0:y1, [i for x0, x1 in cols for i in range(x0, x1)]] *= .12
    for y0, y1 in (rows[1],): glass[y0:y1, [i for x0, x1 in inner for i in range(x0, x1)]] *= .12
    glass[789:796, 1047:1230] *= .12
    glass[1121:1127, 300:1990] *= .12
    panel = np.zeros((h, w), bool); panel[545:1255, 820:1458] = True
    for x0, y0, x1, y1 in [(884, 660, 978, 1248), (1298, 660, 1396, 1248), (1031, 660, 1247, 925), (1031, 1020, 1247, 1256)]:
        panel[y0:y1, x0:x1] = False
    lat[panel] = .8
    gap = smooth(.22, .62, lum)
    occ = np.clip(1 - tree * 1.6, 0, 1)
    rail = np.where(yy > 1165, smooth(.03, .12, lum), 1)   # railings/gate stay dark in front
    return ndi.gaussian_filter(glass * occ * rail, .8), lat * gap * occ


def fbm(seed, h, w, sx, sy, octaves=6, gain=.55):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1
    for o in range(octaves):
        n = rng.standard_normal((int(h / sy * 2 ** o) + 5, int(w / sx * 2 ** o) + 5)).astype(np.float32)
        z = ndi.zoom(n, (h / (n.shape[0] - 4), w / (n.shape[1] - 4)), order=3)
        out += amp * z[:h, :w]; amp *= gain
    return (out - out.mean()) / out.std()


P = {
 'fajr': dict(sky=[(0, '#0b1d3d'), (.3, '#18376a'), (.5, '#36619a'), (.66, '#7f9fc6'), (.77, '#e3bfa6'), (.86, '#f2b98a')],
    cloud=('#f0b7a0', '#41628f', .62, 1.15), exp=.33, tint=(.74, .90, 1.28), con=1.05, glass=.50, lat=.20, sun=(.80, .80, '#ffcf9d', .42), seed=11, spill=.18),
 'dhuhr': dict(sky=[(0, '#1b5a9c'), (.35, '#2f79bd'), (.6, '#4a8fc8'), (.78, '#a9d3ee'), (.88, '#d3e9f5')],
    cloud=('#ffffff', '#a9c4dc', .9, 1.0), exp=1.22, tint=(1.04, 1.0, .95), con=1.08, glass=0, lat=0, sun=None, seed=5, spill=0),
 'asr': dict(sky=[(0, '#28577f'), (.35, '#3f6f91'), (.58, '#6f929f'), (.74, '#e4cd9f'), (.86, '#f5d293')],
    cloud=('#ffe9c2', '#8b98a2', .75, .95), exp=1.02, tint=(1.26, .98, .66), con=1.28, glass=.03, lat=0, sun=(.06, .70, '#ffdc98', .42), seed=23, spill=0),
 'maghrib': dict(sky=[(0, '#2a2350'), (.28, '#5a3568'), (.48, '#a04a68'), (.64, '#dd6f58'), (.76, '#f6a055'), (.86, '#ffc878')],
    cloud=('#ff9d6e', '#5b3562', .95, .85), exp=.40, tint=(1.34, .80, .74), con=1.12, glass=.72, lat=.28, sun=(.16, .82, '#ffc070', .55), seed=42, spill=.25),
 'isha': dict(sky=[(0, '#050d20'), (.4, '#0a1a38'), (.68, '#13294f'), (.86, '#223d66')],
    cloud=('#2c4470', '#0b1a36', .45, 1.2), exp=.08, tint=(.62, .84, 1.42), con=1.0, glass=1.0, lat=.62, sun=None, seed=8, spill=.75),
}


def sky(p, name):
    y = np.linspace(0, 1, H, dtype=np.float32); x = np.linspace(0, 1, W, dtype=np.float32)
    ps = [s[0] for s in p['sky']]; cs = np.stack([lin(hexc(s[1])) for s in p['sky']])
    out = np.stack([np.interp(y, ps, cs[:, i]) for i in range(3)], -1)[:, None].repeat(W, 1)
    Y, X = np.meshgrid(y, x, indexing='ij')
    lit, shade, amt, thr = p['cloud']
    # Two decks: long high cirrus plus a softer band low near the horizon
    c1 = fbm(p['seed'], H, W, 900, 190); c2 = fbm(p['seed'] + 1, H, W, 520, 110)
    m = smooth(thr, thr + 1.9, c1) * smooth(-.05, .30, Y) * .55 + smooth(thr - .25, thr + 1.6, c2) * smooth(.34, .62, Y) * .8
    m = np.clip(m * amt, 0, .85)[..., None]
    k = np.clip(.55 + .3 * (np.roll(c2, 14, 0) - c2) + .5 * (Y - .45), 0, 1)[..., None]
    out = out * (1 - m) + (lin(hexc(shade)) * (1 - k) + lin(hexc(lit)) * k) * m
    if p['sun']:
        sx, sy, col, amt = p['sun']
        d = np.hypot((X - sx) * W / H, (Y - sy) * 1.25)
        out = out + (lin(hexc(col)) * amt)[None, None] * (np.exp(-(d / .20) ** 2) * .7 + np.exp(-d / .22) * .38)[..., None]
    if name in ('isha', 'fajr'):
        rng = np.random.default_rng(3); st = np.zeros((H, W), np.float32)
        n = 170 if name == 'isha' else 45
        st[(rng.random(n) ** 1.5 * H * .52).astype(int), rng.integers(2, W - 2, n)] = rng.random(n) ** 4 * 3.6 + .22
        st = ndi.gaussian_filter(st, .95) * 3.2
        out = out + (st * (1 - m[..., 0] * .8))[..., None] * np.array([.85, .92, 1.0])
    return out


def one(name):
    p = P[name]; a = load(); fg, fgc = matte(a); gl, lt = lights(a)
    full_h = int(round(H / S)); top = full_h - Y1            # extra sky rows in source px
    def fit(m):
        m = m[max(0, -top):Y1, X0:X1]
        pad = [(max(0, top), 0), (0, 0)] + [(0, 0)] * (m.ndim - 2)
        m = np.pad(m, pad).astype(np.float32)
        ch = [m] if m.ndim == 2 else [m[..., i] for i in range(3)]
        r = [np.asarray(Image.fromarray(c).resize((W, H), Image.LANCZOS)) for c in ch]
        return r[0] if m.ndim == 2 else np.stack(r, -1)
    A = np.clip(fit(fg), 0, 1)[..., None]
    alb = lin(np.clip(fit(fgc), 0, 1)); G = np.clip(fit(gl), 0, 1); Lt = np.clip(fit(lt), 0, 1)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32); X /= W; Y /= H
    s = sky(p, name)
    base = .18 * (np.maximum(alb, 1e-5) / .18) ** p['con']
    light = np.ones((H, W), np.float32)
    if name == 'asr': light = 1.0 - .26 * X
    if name == 'maghrib': light = 1.25 - .5 * X
    if name == 'fajr': light = .82 + .42 * X
    b = base * np.array(p['tint']) * p['exp'] * light[..., None]
    if name in ('fajr', 'maghrib', 'isha'):                 # foliage/house at the sides fall into silhouette
        side = np.maximum(smooth(.028, .020, X), smooth(.968, .976, X))
        b *= (1 - .45 * side)[..., None]
    warm = lin(hexc('#ffc56e' if name == 'isha' else '#ffab52')); deep = lin(hexc('#ff9a3c'))
    if p['glass']:
        gv = (.80 + .20 * np.sqrt(np.clip(alb.mean(-1) * 6, 0, 1)))
        b = b * (1 - (G * min(1, p['glass'] * 1.2))[..., None]) + (warm * .92)[None, None] * (G * gv * p['glass'])[..., None]
        b = b + deep[None, None] * (Lt * p['lat'])[..., None]
        em = G * p['glass'] + Lt * p['lat'] * .6
        halo = ndi.gaussian_filter(em, 16) * 1.0 + ndi.gaussian_filter(em, 60) * 1.1
        b = b + alb * deep * (halo * p['spill'])[..., None] * 1.5
    out = s * (1 - A) + b * A
    if p['sun']:                                             # atmospheric haze over the silhouette
        sx, sy, col, amt = p['sun']
        d = np.hypot((X - sx) * W / H, Y - sy)
        out = out + (lin(hexc(col)) * amt * .20)[None, None] * np.exp(-(d / .17) ** 2)[..., None]
    if p['glass']:
        bl = ndi.gaussian_filter(G * p['glass'] + Lt * p['lat'] * .35, 9)
        out = out + deep[None, None] * (bl * .10)[..., None]
    out = srgb(out)
    out += np.random.default_rng(1).normal(0, .0035, (H, W, 1))   # dither: stops banding in skies
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))
    im.save(f'{OUT}/masjid-{name}.webp', quality=80, method=6)
    return name


if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex:
        for n in ex.map(one, P): print(n, flush=True)
