"""구운 그림에서 달라진 조각만 오려 내 게임이 쓸 파일과 목록을 만든다.
python patch.py <구운 폴더> <저장소 뿌리>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

src, root = Path(sys.argv[1]), Path(sys.argv[2])
out = root / "public/games/night-shift"
out.mkdir(parents=True, exist_ok=True)
ROOMS = ["lobby", "hallway", "office", "cafeteria", "parking", "laboratory", "storage", "entrance", "unknown"]
expansion = "--expansion" in sys.argv
if expansion:
    ROOMS = [line.split(":")[0] for line in Path(__file__).with_name("expansion.txt").read_text().splitlines()]
    out = out / "expansion"
    out.mkdir(exist_ok=True)
LOW, HIGH = 5.0, 12.0


def load(path):
    return Image.open(path).convert("RGB")


def spread(mask, radius):
    """가장자리를 넓힌 뒤 흐린다."""
    im = Image.fromarray((mask * 255).astype(np.uint8))
    k = radius * 2 + 1
    while k > 1:
        im = im.filter(ImageFilter.MaxFilter(min(k, 9)))
        k -= 8
    return im.filter(ImageFilter.GaussianBlur(radius * 0.8))


manifest, table = {}, []
cache = src / "expansion-cache.json"
previous = json.loads(cache.read_text()) if expansion and cache.exists() else {}
clocks = {
    "classroom": [[.38152,.19626],[.39977,.19578],[.37993,.1604]],
    "s_gym": [[.13708,.32217],[.16698,.31757],[.131,.27463]],
    "s_nurse": [[.35534,.26349],[.37671,.26099],[.35296,.21949]],
}
for room in ROOMS:
    if expansion and not (src / f"{room}.base.png").exists():
        continue
    base_im = load(src / f"{room}.base.png")
    w, h = base_im.size
    base = np.asarray(base_im, np.float32)
    folder = out / room
    folder.mkdir(exist_ok=True)
    base_im.save(folder / "base.webp", quality=84, method=6)
    points = src / f"{room}.points.json"
    entry = {"points": json.loads(points.read_text()) if points.exists() else {}, "patches": {}}
    if expansion and room in clocks:
        entry["points"]["clock"] = clocks[room]
    for path in sorted(src.glob(f"{room}.*.png")):
        key = path.name.split(".")[1]
        if key == "base":
            continue
        target = folder / f"{key}.webp"
        old = previous.get(room, {}).get("patches", {}).get(key)
        if old and target.exists() and max(path.stat().st_mtime, (src / f"{room}.base.png").stat().st_mtime) < target.stat().st_mtime:
            entry["patches"][key] = old
            continue
        im = load(path)
        diff = np.abs(np.asarray(im, np.float32) - base).max(axis=2)
        # 점 하나씩 튀는 렌더링 잡음은 뺀다.
        soft = np.asarray(Image.fromarray(np.clip(diff * 4, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 4
        strong = soft > HIGH
        # 약한 차이는 뚜렷한 차이의 곁에 있을 때만 믿는다. 멀리 떨어진 약한 점은 렌더링 잡음이다.
        near = np.asarray(spread(strong, 26)) > 0
        hot = (soft > LOW) & (near if strong.any() else True)
        share = float(strong.mean())
        ys, xs = np.where(hot)
        if not len(xs):
            table.append((room, key, 0, 0, "NONE"))
            continue
        changed = float(hot.mean())
        full = changed > 0.5
        if full:
            x0, y0, x1, y1 = 0, 0, w, h
            im.save(folder / f"{key}.webp", quality=82, method=6)
        else:
            alpha = np.asarray(spread(hot, 6), np.float32) / 255
            alpha = np.clip(alpha * 1.35, 0, 1)
            ys, xs = np.where(alpha > 0.02)
            x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            rgba = np.dstack([np.asarray(im), (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]
            Image.fromarray(rgba, "RGBA").save(folder / f"{key}.webp", quality=84, method=6, alpha_quality=70)
        # 눈길이 갈 곳: 크게 달라진 화소의 가운데 90%.
        yy, xx = np.where(strong if strong.any() else hot)
        fx0, fx1 = np.percentile(xx, [4, 96])
        fy0, fy1 = np.percentile(yy, [4, 96])
        contrast = float(diff[strong if strong.any() else hot].mean())
        size = (folder / f"{key}.webp").stat().st_size
        r = lambda v, d: round(float(v) / d, 4)
        entry["patches"][key] = {
            "box": [r(x0, w), r(y0, h), r(x1 - x0, w), r(y1 - y0, h)],
            "focus": [r(fx0, w), r(fy0, h), r(max(fx1 - fx0, 8), w), r(max(fy1 - fy0, 8), h)],
            "share": round(share, 5),
            "contrast": round(contrast, 1),
            "bytes": size,
        }
        table.append((room, key, share * 100, contrast, f"{size // 1024}KB{' full' if full else ''}"))
    entry["bytes"] = (folder / "base.webp").stat().st_size
    keep = {f"{k}.webp" for k in entry["patches"]} | {"base.webp"}
    for old in ([] if expansion else folder.glob("*.webp")):
        if old.name not in keep:
            old.unlink()
    manifest[room] = entry
    if expansion:
        cache.write_text(json.dumps({**previous, **manifest}))

lines = ["// scripts/night-lab/blender/patch.py가 만든 파일. 손으로 고치지 않는다.", 'import type { CameraId } from "./anomalies.ts";', "", "export interface Patch {", "  /** 조각이 놓일 자리 [x, y, 너비, 높이], 화면을 1로 본다. */", "  box: [number, number, number, number];", "  /** 크게 달라진 곳. 보고서에서 동그라미를 친다. */", "  focus: [number, number, number, number];", "  /** 밝기가 12 넘게 달라진 화소의 비율. */", "  share: number;", "  /** 그 화소들의 평균 차이, 0~255. */", "  contrast: number;", "  bytes: number;", "}", "export interface Scene {", "  points: Record<string, [number, number][]>;", "  patches: Record<string, Patch>;", "  bytes: number;", "}", "export const SCENES: Record<CameraId, Scene> = {"]
if expansion:
    for name, path in [("lab",out.parent/"hallway/base.webp"),("school",out/"classroom/base.webp"),("park",out/"carousel/base.webp")]:
        if path.exists():
            load(path).resize((272,153),Image.Resampling.LANCZOS).save(out/f"thumb-{name}.webp",quality=80)
    lines = ["// Generated by patch.py --expansion", 'import type { Scene } from "./scenes.ts";', "export const EXPANSION: Record<string, Scene> = {"]
for room, e in manifest.items():
    lines.append(f"  {room}: {{")
    lines.append(f"    points: {json.dumps(e['points'])},")
    lines.append(f"    bytes: {e['bytes']},")
    lines.append("    patches: {")
    for k, p in e["patches"].items():
        lines.append(f"      {json.dumps(k)}: {json.dumps(p)},")
    lines += ["    },", "  },"]
lines.append("};")
(root / "engines/night" / ("expansion-scenes.ts" if expansion else "scenes.ts")).write_text("\n".join(lines) + "\n")
for row in sorted(table, key=lambda t: t[2] * t[3]):
    print(f"{row[0]:11}{row[1]:18}{row[2]:7.2f}% {row[3]:6.1f}  {row[4]}")
print("total", sum(p["bytes"] for e in manifest.values() for p in e["patches"].values()) // 1024, "KB patches,", sum(e["bytes"] for e in manifest.values()) // 1024, "KB bases")
