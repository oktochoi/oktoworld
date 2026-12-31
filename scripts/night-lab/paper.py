"""NIGHT SHIFT 지침서와 도감에 까는 종이. python paper.py <저장소>
지침서는 접힌 자국과 얼룩이 있는 한 장, 도감은 이어 붙여도 이음매가 없는 조각이다."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(37)


def cloud(h, w, rough):
    """주파수로 만든 얼룩. 네 변이 저절로 이어진다."""
    f = np.hypot(np.fft.fftfreq(h)[:, None] * h, np.fft.fftfreq(w)[None] * w)
    f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(rng.normal(size=(h, w))) / f**rough).real
    return (a - a.mean()) / a.std()


def tint(h, w, color, mottle, grain):
    base = np.array(color, float)[None, None]
    shade = cloud(h, w, 1.5) * mottle + cloud(h, w, 0.35) * grain
    return base + shade[..., None] * np.array([1, 1.02, 1.12])


def mask(h, w, draw, blur):
    im = Image.new("L", (w, h), 0)
    draw(ImageDraw.Draw(im))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), float)[..., None] / 255


def fibers(a, n, color):
    h, w = a.shape[:2]

    def draw(d):
        for _ in range(n):
            x, y, t = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0, 6.28)
            r = rng.uniform(3, 11)
            d.line((x, y, x + r * np.cos(t), y + r * np.sin(t)), fill=150)
    k = mask(h, w, draw, 0.5) * 0.55
    return a * (1 - k) + np.array(color) * k


def fold(a, at, axis):
    """접었다 편 자국. 한쪽은 밝고 한쪽은 어둡다."""
    n = a.shape[axis]
    p = np.arange(n) - at * n
    line = np.exp(-(((p + 1.6) / 1.3) ** 2)) * 34 - np.exp(-(((p - 1.4) / 1.8) ** 2)) * 52 - np.exp(-((p / 26) ** 2)) * 9
    wear = 0.6 + 0.4 * np.clip(cloud(*a.shape[:2], 1.2), -1, 1.4)
    return a + (line[:, None] if axis == 0 else line[None])[..., None] * wear[..., None]


def edge(a, dark, width=46):
    h, w = a.shape[:2]
    y, x = np.mgrid[:h, :w]
    near = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) + cloud(h, w, 1.4) * 9
    k = np.exp(-np.clip(near, 0, None) / width)[..., None] * 0.6
    return a * (1 - k) + np.array(dark) * k


def stain(a, x, y, r, color, ring=True, k=0.4):
    h, w = a.shape[:2]
    gy, gx = np.mgrid[:h, :w]
    d = np.hypot(gx - x * w, gy - y * h) + cloud(h, w, 1.7) * r * 0.05
    v = np.exp(-(((d - r) / 4.5) ** 2)) * k + (d < r) * k * (0.12 if ring else 0.35)
    v *= 0.65 + 0.35 * np.clip(cloud(h, w, 1.6), -1, 1)
    return a * (1 - v[..., None]) + np.array(color) * v[..., None]


def save(a, path, quality):
    Image.fromarray(np.clip(a, 0, 255).astype("uint8")).save(path, quality=quality, method=6)
    print(path.name, path.stat().st_size)


out = Path(sys.argv[1]) / "public/games/night-shift/paper"
out.mkdir(parents=True, exist_ok=True)
H, W = 1240, 900
lab = fibers(tint(H, W, (207, 202, 183), 6, 3.2), 420, (120, 112, 92))
lab = fold(fold(lab, 0.34, 0), 0.67, 0)
save(edge(lab, (134, 116, 84)), out / "lab.webp", 80)
school = fibers(tint(H, W, (222, 216, 194), 5, 2.6), 260, (150, 140, 116))
school = fold(school, 0.5, 1)
school = stain(school, 0.08, 0.95, 120, (128, 112, 78), ring=False, k=0.5)
save(edge(school, (148, 126, 86)), out / "school.webp", 80)
park = fibers(tint(H, W, (232, 208, 190), 6, 2.8), 260, (170, 120, 110))
park = fold(fold(park, 0.5, 0), 0.5, 1)
park = stain(park, 0.12, 0.93, 90, (122, 44, 38), ring=False, k=0.5)
save(edge(park, (150, 92, 78)), out / "park.webp", 80)
for name, color, dark, m in (("lab", (168, 143, 102), (112, 90, 58), 5), ("school", (45, 52, 50), (84, 92, 88), 2.2), ("park", (142, 92, 98), (96, 56, 64), 4)):
    save(fibers(tint(512, 512, color, m, 3), 260, dark), out / f"album-{name}.webp", 80)

# 커피 자국은 종이가 늘어나도 둥글어야 해서 따로 둔다.
gy, gx = np.mgrid[:340, :340]
alpha = np.zeros((340, 340))
for cx, cy, k in ((150, 185, 0.5), (182, 158, 0.26)):
    d = np.hypot(gx - cx, gy - cy) + cloud(340, 340, 1.7) * 3
    alpha += (np.exp(-(((d - 122) / 5) ** 2)) + (d < 122) * 0.1) * k * (0.7 + 0.3 * np.clip(cloud(340, 340, 1.5), -1, 1))
ring = np.dstack([np.full((340, 340), c, "uint8") for c in (104, 68, 34)] + [(np.clip(alpha, 0, 1) * 255).astype("uint8")])
Image.fromarray(ring, "RGBA").save(out / "ring.webp", quality=70, method=6)
