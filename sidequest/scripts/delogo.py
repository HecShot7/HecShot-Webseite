"""Paints the MakeHuman logo off the front of the female casual tee (diffuse and dye texture):
the hole is filled with the fabric's own colour, interpolated from around it, plus the weave of
a plain patch beside it, blended in through a soft-edged ellipse."""
import numpy as np
from PIL import Image, ImageFilter

# logo on the 2048² texture: centre and half axes (with a margin), and where plain fabric lies
LOGO = {'cx': 1617, 'cy': 471, 'rx': 182, 'ry': 172, 'dx': -330}


def delogo(im: Image.Image) -> Image.Image:
    mode = im.mode
    s = im.size[0] / 2048
    cx, cy, rx, ry, dx = (LOGO[k] * s for k in ('cx', 'cy', 'rx', 'ry', 'dx'))
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    hole = d < 1.0
    # low frequencies: per row, a straight blend between the colours just outside the ellipse
    blur = np.asarray(im.convert('RGB').filter(ImageFilter.GaussianBlur(6 * s + 1))).astype(np.float32)
    base = a.copy()
    for y in range(int(cy - ry), int(cy + ry) + 1):
        if y < 0 or y >= h:
            continue
        t = 1 - ((y - cy) / ry) ** 2
        if t <= 0:
            continue
        half = rx * np.sqrt(t)
        x0, x1 = int(cx - half) - 3, int(cx + half) + 3
        x0, x1 = max(0, x0), min(w - 1, x1)
        c0, c1 = blur[y, x0], blur[y, x1]
        xs = np.arange(x0, x1 + 1)
        f = ((xs - x0) / max(1, x1 - x0))[:, None]
        base[y, x0:x1 + 1] = c0 * (1 - f) + c1 * f
    # high frequencies: the weave of a plain patch beside the logo
    sx = int(round(dx))
    src = np.roll(a, -sx, axis=1)
    srcblur = np.roll(blur, -sx, axis=1)
    fill = base + (src - srcblur)
    k = np.clip((1.0 - d) / 0.18, 0, 1)[..., None]  # soft edge
    out = a * (1 - k) + fill * k
    out = np.where(hole[..., None] | (k > 0), out, a)
    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGB')
    return res.convert(mode) if mode in ('L', 'RGBA') else res


if __name__ == '__main__':
    import sys
    for src, dst in zip(sys.argv[1::2], sys.argv[2::2]):
        delogo(Image.open(src)).save(dst)
