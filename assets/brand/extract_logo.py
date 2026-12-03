import sys, os
import numpy as np
from PIL import Image

src, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]

# "yellowness": logo is bright saturated yellow (~255,225,0)
yellow = np.minimum(r, g) - b
# soft alpha ramp; restrict to logo band so the gold top-left corner is excluded
alpha = np.clip((yellow - 90) / (190 - 90), 0, 1)
h, w = alpha.shape
mask = np.zeros_like(alpha)
mask[260:530, 60:740] = 1
alpha *= mask

ys, xs = np.where(alpha > 0.05)
pad = 12
y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, h)
x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, w)
a = (alpha[y0:y1, x0:x1] * 255).astype(np.uint8)

def save(color, name):
    rgb = np.zeros((a.shape[0], a.shape[1], 3), np.uint8)
    rgb[:] = color
    Image.fromarray(np.dstack([rgb, a]), "RGBA").save(os.path.join(outdir, name), optimize=True)

save((255, 214, 0), "logo-yellow.png")
save((255, 255, 255), "logo-white.png")
save((10, 10, 10), "logo-black.png")
print("bbox", x0, y0, x1, y1)
