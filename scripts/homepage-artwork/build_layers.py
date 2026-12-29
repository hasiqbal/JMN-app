"""Three aligned layers per prayer: sky (opaque), masjid (transparent), light (transparent).
usage: build_layers.py <repo-root> <out-dir>. Same crop, camera and framing every time."""
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import build_plates as bp
from build_plates import *
P = bp.P
P['fajr'].update(sky=[(0,'#0c1238'),(.28,'#1a2358'),(.46,'#333c7c'),(.56,'#64599a'),(.63,'#b07aa6'),(.69,'#ea9f9c'),(.75,'#f8c48c'),(.86,'#ffdc9a')],
  cloud=('#f7a9a6','#3c3d7c',.75,1.0), exp=.36, tint=(.86,.84,1.24), sun=(.74,.78,'#ffcf90',.45))
P['dhuhr'].update(sky=[(0,'#13589f'),(.3,'#2470b8'),(.55,'#3f8dcb'),(.7,'#8cc3e8'),(.86,'#d6ecf8')], cloud=('#ffffff','#a9c4dc',.35,1.2), exp=1.25)
P['asr'].update(sky=[(0,'#2b6596'),(.3,'#4a82a6'),(.48,'#6f97a6'),(.58,'#a9aa92'),(.65,'#f0c57a'),(.72,'#fbc878'),(.86,'#ffd48c')],
  cloud=('#ffeec8','#a08d78',.8,.95), exp=1.12, tint=(1.32,.95,.62), con=1.25, sun=(.08,.71,'#ffa94d',.26))
P['maghrib'].update(sky=[(0,'#2b2056'),(.25,'#54306f'),(.42,'#8f3f77'),(.54,'#cf5570'),(.64,'#f47c55'),(.74,'#ffac58'),(.86,'#ffd080')],
  cloud=('#ff9a86','#5f3270',.95,.8), exp=.46)
P['isha'].update(sky=[(0,'#040a1f'),(.4,'#081538'),(.62,'#10235a'),(.86,'#24407a')], exp=.125)

def cumulus(seed):
    n = fbm(seed, H, W, 470, 210, 7, .52)
    y = np.linspace(0,1,H)[:,None]; x = np.linspace(-1,1,W)[None]
    keep = 1 - .85*np.exp(-((x/.52)**4 + ((y-.42)/.17)**4))      # clear sky behind the prayer time
    d = smooth(.35, 1.55, n + .35*smooth(.35,.68,y)) * keep * smooth(.12,.22,y)
    up = np.roll(ndi.gaussian_filter(d,14), 34, 0)               # thickness above = shaded underside
    return d*.93, np.clip(1.04 - .62*up, 0, 1)

def sky2(p, name):
    out = bp.sky({**p}, name)
    if name in ('dhuhr','asr'):
        d, k = cumulus(31 if name=='dhuhr' else 77)
        d = d*(1 if name=='dhuhr' else .5)
        a, b = ('#ffffff','#9dbbd6') if name=='dhuhr' else ('#fff0cf','#b39a80')
        c = lin(hexc(b))*(1-k[...,None]) + lin(hexc(a))*k[...,None]
        out = out*(1-d[...,None]) + c*d[...,None]
    return out

def over(base, target):
    """Smallest transparent layer that turns `base` into `target` when laid on top (both sRGB)."""
    diff = np.clip(target-base, 0, 1)
    al = np.clip((diff/np.maximum(1-base,1e-3)).max(-1), 0, 1)[...,None]
    col = np.clip((target - base*(1-al))/np.maximum(al,1e-3), 0, 1)
    return np.where(al>.004, col, 1), np.where(al>.004, al, 0)

def save(rgb, path, al=None, q=86, noise=True):
    if noise: rgb = np.clip(rgb + np.random.default_rng(1).normal(0,.003,(H,W,1)),0,1)
    x = rgb if al is None else np.concatenate([rgb, np.clip(al,0,1)],-1)
    Image.fromarray((x*255+.5).astype(np.uint8)).save(path, quality=q, method=6)

def one(name):
    p = P[name]; a = load(); fg, fgc = matte(a); gl, lt = lights(a)
    top = int(round(H/S)) - Y1
    def fit(m):
        m = m[max(0,-top):Y1, X0:X1]; m = np.pad(m, [(max(0,top),0),(0,0)]+[(0,0)]*(m.ndim-2)).astype(np.float32)
        ch = [m] if m.ndim==2 else [m[...,i] for i in range(3)]
        r = [np.asarray(Image.fromarray(c).resize((W,H),Image.LANCZOS)) for c in ch]
        return r[0] if m.ndim==2 else np.stack(r,-1)
    A = np.clip(fit(fg),0,1)[...,None]; alb = lin(np.clip(fit(fgc),0,1))
    G = np.clip(fit(gl),0,1); Lt = np.clip(fit(lt),0,1)
    Y,X = np.mgrid[0:H,0:W].astype(np.float32); X/=W; Y/=H
    s = np.clip(srgb(sky2(p,name)),0,1)
    b = .18*(np.maximum(alb,1e-5)/.18)**p['con']
    light = {'asr':1.08-.30*X,'maghrib':1.25-.5*X,'fajr':.82+.42*X}.get(name, np.ones((H,W)))
    b = b*np.array(p['tint'])*p['exp']*light[...,None]
    if name in ('fajr','maghrib','isha'):
        b *= (1-.45*np.maximum(smooth(.028,.020,X),smooth(.968,.976,X)))[...,None]
    unlit = np.clip(srgb(b),0,1); lit = b
    warm = lin(hexc('#ffc56e' if name=='isha' else '#ffab52')); deep = lin(hexc('#ff9a3c'))
    if p['glass']:
        gv = .80+.20*np.sqrt(np.clip(alb.mean(-1)*6,0,1))
        lit = lit*(1-(G*min(1,p['glass']*1.2))[...,None]) + warm*(G*gv*p['glass'])[...,None] + deep*(Lt*p['lat'])[...,None]
        em = G*p['glass']+Lt*p['lat']*.6
        lit = lit + alb*deep*((ndi.gaussian_filter(em,16)+1.1*ndi.gaussian_filter(em,60))*p['spill'])[...,None]*1.5
    plain = s*(1-A)+unlit*A
    full = lin(s*(1-A)+np.clip(srgb(lit),0,1)*A)
    if p['sun']:
        sx,sy,col,amt = p['sun']; d = np.hypot((X-sx)*W/H, Y-sy)
        full = full + lin(hexc(col))*amt*.24*np.exp(-(d/.18)**2)[...,None]
    if p['glass']:
        full = full + deep*(ndi.gaussian_filter(G*p['glass']+Lt*p['lat']*.35,9)*.10)[...,None]
    col, al = over(plain, np.clip(srgb(full),0,1))
    save(s, f'{OUT}/sky-{name}.webp', q=84); save(unlit, f'{OUT}/masjid-{name}.webp', A, 86)
    if al.max()>.02: save(col, f'{OUT}/light-{name}.webp', ndi.gaussian_filter(al,(.6,.6,0)), 62, False)
    return name
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for n in ex.map(one, P): print(n, flush=True)
