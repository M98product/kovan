# Engraving relief map of a padlock with two keyholes (the two signatures).
# Output PNG channels: R = shading, G = depth (near = 1), B = mask
import numpy as np, sys
from PIL import Image

W = int(sys.argv[1]) if len(sys.argv) > 1 else 520
H = int(sys.argv[2]) if len(sys.argv) > 2 else 640
OUT = sys.argv[3] if len(sys.argv) > 3 else 'padlock.png'

def length(v): return np.sqrt((v * v).sum(-1))
def V(*a): return np.array(a, dtype=np.float64)
def rbox(p, c, b, r):
    q = np.abs(p - c) - b + r
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def capsule(p, a, b, r):
    pa = p - a; ba = b - a
    h = np.clip((pa * ba).sum(-1) / (ba * ba).sum(), 0, 1)[..., None]
    return length(pa - ba * h) - r
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cyl_z(p, c, r, hz):  # cylinder along z
    q = p - c
    d = np.stack([np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - r, np.abs(q[..., 2]) - hz], -1)
    return np.minimum(d.max(-1), 0) + length(np.maximum(d, 0))

KEYS = (-.36, .36)
def keyhole(p, cx, cy, zf):
    # 2D keyhole extruded into the body face (returns sdf of the hole volume)
    x, y = p[..., 0] - cx, p[..., 1] - cy
    circle = np.sqrt(x * x + y * y) - .11
    w = .045 + (-y).clip(0) * .1
    slot = np.maximum(np.abs(x) - w, np.maximum(y, -(y + .36)))
    d2 = np.minimum(circle, slot)
    return np.maximum(d2, np.abs(p[..., 2] - zf) - .06)

def sdf(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    # body
    body = rbox(p, V(0, -.42, 0), V(.92, .7, .34), .2)
    # raised front plate with bevel + engraved border lines
    plate = rbox(p, V(0, -.42, .3), V(.78, .56, .07), .1)
    body = smin(body, plate, .03)
    border = np.abs(rbox(p, V(0, -.42, .37), V(.7, .48, .2), .06)) - .006
    groove = np.maximum(border, np.abs(z - .37) - .01)
    body = smax(body, -groove, .004)
    # fine concentric guilloche rings on the plate
    rr = np.sqrt(x ** 2 + ((y + .42) * 1.25) ** 2)
    body = body + .0018 * np.sin(rr * 95.0) * (z > .2)
    # two keyholes with a bezel ring
    for cx in KEYS:
        ring = np.abs(np.sqrt((x - cx) ** 2 + (y + .3) ** 2) - .165) - .022
        bezel = np.maximum(ring, np.abs(z - .37) - .03)
        body = smin(body, bezel, .015)
        body = smax(body, -keyhole(p, cx, -.3, .38), .01)
    # rivets
    for cx in (-.68, .68):
        for cy in (-.92, .08):
            body = smin(body, length(p - V(cx, cy, .37)) - .04, .01)
    # top rim
    rim = rbox(p, V(0, .27, 0), V(.9, .045, .33), .04)
    body = smin(body, rim, .03)
    # shackle: two legs + arc (torus in the xy plane)
    R, r = .56, .11
    q = p - V(0, .62, 0)
    arc = length(np.stack([np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - R, q[..., 2]], -1)) - r
    arc = np.where(q[..., 1] > 0, arc, 1e9)
    legs = np.minimum(capsule(p, V(-R, .2, 0), V(-R, .62, 0), r), capsule(p, V(R, .2, 0), V(R, .62, 0), r))
    shackle = np.minimum(arc, legs) + .0008 * np.sin((np.arctan2(q[..., 1], q[..., 0]) * 40.0))
    return np.minimum(body, shackle)

def normal(p, e=1.5e-3):
    ex, ey, ez = V(e, 0, 0), V(0, e, 0), V(0, 0, e)
    n = np.stack([sdf(p + ex) - sdf(p - ex), sdf(p + ey) - sdf(p - ey), sdf(p + ez) - sdf(p - ez)], -1)
    return n / np.maximum(length(n), 1e-9)[..., None]

def rot(yaw, pitch):
    cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    return Ry @ Rx

Rm = rot(-.38, .16)
span = 1.42
xs = np.linspace(-span * W / H, span * W / H, W)
ys = np.linspace(.0 + span, .0 - span, H)
X, Y = np.meshgrid(xs, ys)
ro = np.stack([X, Y, np.full_like(X, 3.0)], -1) @ Rm.T
rd = (V(0, 0, -1) @ Rm.T) * np.ones_like(ro)
t = np.zeros(X.shape); hit = np.zeros(X.shape, bool); alive = np.ones(X.shape, bool)
for i in range(170):
    p = ro + rd * t[..., None]
    d = sdf(p)
    hit |= alive & (d < 8e-4)
    alive &= ~hit & (t < 6)
    t = np.where(alive, t + d * .8, t)
p = ro + rd * t[..., None]
n = normal(p)
L1 = V(-.5, .6, .62); L1 /= np.linalg.norm(L1)
L2 = V(.8, -.1, .3); L2 /= np.linalg.norm(L2)
diff = np.clip((n * (L1 @ Rm.T)).sum(-1), 0, 1)
fill = np.clip((n * (L2 @ Rm.T)).sum(-1), 0, 1) * .22
ao = np.ones(X.shape)
for k in range(1, 6):
    h = .025 * k
    ao -= (h - sdf(p + n * h)).clip(0) * (1.8 / k)
ao = ao.clip(0, 1)
rim = (1 - np.abs((n * rd).sum(-1))) ** 3
shade = ((diff * .85 + fill + .1) * (.4 + .6 * ao) + rim * .22).clip(0, 1)
depth = ((3.0 - t) / 2.4).clip(0, 1)
m = hit.astype(np.float64)
Image.fromarray((np.stack([shade * m, depth * m, m, np.ones_like(m)], -1) * 255).astype(np.uint8), 'RGBA').save(OUT)
print('saved', OUT, m.mean())
