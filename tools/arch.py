# Relief maps for section engravings: a temple vault and a column.
import numpy as np, sys
from PIL import Image
MODE, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]

def length(v): return np.sqrt((v * v).sum(-1))
def V(*a): return np.array(a, dtype=np.float64)
def rbox(p, c, b, r):
    q = np.abs(p - c) - b + r
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def column(p, cx, cz, y0, y1, r):
    q = p - V(cx, 0, cz)
    ang = np.arctan2(q[..., 2], q[..., 0])
    rad = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2) - (r + .012 * np.cos(ang * 20)) * (1 - .08 * (q[..., 1] - y0) / (y1 - y0))
    d = np.maximum(rad, np.maximum(y0 - q[..., 1], q[..., 1] - y1))
    cap = rbox(p, V(cx, y1 + .05, cz), V(r * 1.45, .05, r * 1.45), .015)
    echinus = rbox(p, V(cx, y1 - .0, cz), V(r * 1.15, .03, r * 1.15), .03)
    base = rbox(p, V(cx, y0 - .03, cz), V(r * 1.35, .04, r * 1.35), .02)
    return np.minimum(np.minimum(d, cap), np.minimum(echinus, base))
def kglyph(p, c, s, zf):
    # K made of boxes (to carve into the pediment)
    x, y = (p[..., 0] - c[0]) / s, (p[..., 1] - c[1]) / s
    stem = np.maximum(np.abs(x + .35) - .14, np.abs(y) - .6)
    def bar(x0, y0, x1, y1, w):
        dx, dy = x1 - x0, y1 - y0; L = np.hypot(dx, dy)
        u = ((x - x0) * dx + (y - y0) * dy) / L; v = ((x - x0) * -dy + (y - y0) * dx) / L
        return np.maximum(np.abs(u - L / 2) - L / 2, np.abs(v) - w)
    a1 = bar(-.2, .05, .4, .6, .13); a2 = bar(-.05, -.05, .42, -.6, .13)
    d2 = np.minimum(stem, np.minimum(a1, a2)) * s
    return np.maximum(d2, np.abs(p[..., 2] - zf) - .03)

def temple(p):
    d = 1e9
    for i, (w, h) in enumerate(((1.55, .05), (1.45, .05), (1.35, .05))):
        d = np.minimum(d, rbox(p, V(0, -.95 + i * .1, 0), V(w, h, .62 - i * .04), .01))
    for cx in (-1.05, -.35, .35, 1.05):
        d = np.minimum(d, column(p, cx, .32, -.7, .38, .12))
    # vault wall with a round door and two keyholes
    wall = rbox(p, V(0, -.16, -.12), V(1.1, .54, .2), .01)
    door = np.sqrt(p[..., 0] ** 2 + (p[..., 1] + .2) ** 2) - .34
    wall = np.maximum(wall, -np.maximum(door, -(p[..., 2] + .0)))
    disc = np.maximum(np.sqrt(p[..., 0] ** 2 + (p[..., 1] + .2) ** 2) - .32, np.abs(p[..., 2] - .02) - .04)
    disc += .003 * np.sin(np.sqrt(p[..., 0] ** 2 + (p[..., 1] + .2) ** 2) * 120)
    for cx in (-.11, .11):
        kh = np.maximum(np.minimum(np.sqrt((p[..., 0] - cx) ** 2 + (p[..., 1] + .14) ** 2) - .045,
                                   np.maximum(np.abs(p[..., 0] - cx) - .02, np.maximum(p[..., 1] + .14, -(p[..., 1] + .32)))), np.abs(p[..., 2] - .07) - .04)
        disc = np.maximum(disc, -kh)
    d = np.minimum(d, np.minimum(wall, disc))
    arch = rbox(p, V(0, .5, .1), V(1.38, .08, .55), .01)
    frieze = rbox(p, V(0, .63, .1), V(1.32, .05, .5), .01)
    d = np.minimum(d, np.minimum(arch, frieze))
    # pediment (triangular prism)
    x, y, z = p[..., 0], p[..., 1] - .68, p[..., 2] - .1
    tri = np.maximum(np.maximum(-y, (np.abs(x) * .42 + y) - .5), np.abs(z) - .5)
    tri = np.maximum(tri, -kglyph(p, (0, .86), .14, .6))
    d = np.minimum(d, tri)
    return d

def single_column(p):
    d = column(p, 0, 0, -1.0, .85, .26)
    d = np.minimum(d, rbox(p, V(0, -1.12, 0), V(.48, .07, .48), .015))
    d = np.minimum(d, rbox(p, V(0, -1.25, 0), V(.58, .07, .58), .015))
    d = np.minimum(d, rbox(p, V(0, 1.0, 0), V(.48, .07, .48), .015))
    return d

sdf = temple if MODE == 'temple' else single_column
def normal(p, e=1.5e-3):
    ex, ey, ez = V(e, 0, 0), V(0, e, 0), V(0, 0, e)
    n = np.stack([sdf(p + ex) - sdf(p - ex), sdf(p + ey) - sdf(p - ey), sdf(p + ez) - sdf(p - ez)], -1)
    return n / np.maximum(length(n), 1e-9)[..., None]
def rot(yaw, pitch):
    cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
Rm = rot(-.32, .14) if MODE == 'temple' else rot(-.25, .12)
span = 1.25 if MODE == 'temple' else 1.45
cy = .0
xs = np.linspace(-span * W / H, span * W / H, W); ys = np.linspace(cy + span, cy - span, H)
X, Y = np.meshgrid(xs, ys)
ro = np.stack([X, Y, np.full_like(X, 3.5)], -1) @ Rm.T
rd = (V(0, 0, -1) @ Rm.T) * np.ones_like(ro)
t = np.zeros(X.shape); hit = np.zeros(X.shape, bool); alive = np.ones(X.shape, bool)
for i in range(170):
    p = ro + rd * t[..., None]; d = sdf(p)
    hit |= alive & (d < 8e-4); alive &= ~hit & (t < 7)
    t = np.where(alive, t + d * .8, t)
p = ro + rd * t[..., None]; n = normal(p)
L1 = V(-.5, .6, .62); L1 /= np.linalg.norm(L1)
diff = np.clip((n * (L1 @ Rm.T)).sum(-1), 0, 1)
ao = np.ones(X.shape)
for k in range(1, 6):
    h = .025 * k; ao -= (h - sdf(p + n * h)).clip(0) * (1.8 / k)
ao = ao.clip(0, 1)
rim = (1 - np.abs((n * rd).sum(-1))) ** 3
shade = ((diff * .85 + .14) * (.4 + .6 * ao) + rim * .2).clip(0, 1)
depth = ((3.5 - t) / 2.8).clip(0, 1); m = hit.astype(np.float64)
Image.fromarray((np.stack([shade * m, depth * m, m, np.ones_like(m)], -1) * 255).astype(np.uint8), 'RGBA').save(OUT)
print('saved', OUT, m.mean())
