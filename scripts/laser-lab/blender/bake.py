"""LASER ESCAPE의 시설과 감시 로봇. 부품은 night-lab의 kit을 함께 쓴다.
python bake.py <폴더> [표본=64] [크기=1] [room,scanner,…]"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "night-lab/blender"))
from kit import *
import kit

out = Path(sys.argv[1])
samples = int(sys.argv[2]) if len(sys.argv) > 2 else 64
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1
only = sys.argv[4].split(",") if len(sys.argv) > 4 else None
out.mkdir(parents=True, exist_ok=True)


def slab(points, depth, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bevel=0.02):
    """xz 면의 다각형을 y로 두껍게 한 판."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in points]
    face = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in ex["geom"] if isinstance(v, bmesh.types.BMVert)])
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, profile=0.5, affect="EDGES")
    return mesh("slab", bm, mat, loc, rot, parent)


def facility():
    reset()
    ambient((0.02, 0.035, 0.07), 0.5)
    camera((0, -3.4, 1.62), (0, 8, 1.72), 21)
    dark = metal("#2A3444", 0.38, True, 0.5)
    panel = paint("#1B2536", 0.42, 0.4, 0.04, 0.55, 0.6)
    edge = metal("#6C7B90", 0.28, True, 0.35)
    floor = Nodes("floor")
    floor.color(rgb("#0D1420"))
    floor.link(floor.ramp(floor.noise(2.2, 7, 0.65), 0.32, 0.7, 0.07, 0.34), floor.bsdf.inputs["Roughness"])
    floor.set(metal=0.55)
    box((9, 26, 0.2), (0, 8, -0.1), floor.mat, 0)
    for y in range(-3, 18, 2):
        box((9, 0.025, 0.012), (0, y, 0.002), plastic("#04070C", 0.6), 0)
    for x in (-1.35, 1.35):
        box((0.05, 24, 0.012), (x, 8, 0.006), glow("#2FA8E8", 3.2), 0.002)
    # 육각 갈비뼈가 되풀이되는 복도
    W, H, K = 3.55, 4.1, 1.15
    inner = [(-W, 0), (-W, H - K), (-W + K, H), (W - K, H), (W, H - K), (W, 0)]
    for i, y in enumerate([-1.2, 1.2, 3.6, 6.0, 8.4, 10.8, 13.2]):
        for (x1, z1), (x2, z2) in zip(inner, inner[1:]):
            long = math.hypot(x2 - x1, z2 - z1)
            turn = math.degrees(math.atan2(z2 - z1, x2 - x1))
            mid = ((x1 + x2) / 2, y, (z1 + z2) / 2)
            box((long + 0.16, 0.42, 0.3), mid, dark, 0.03, rot=(0, -turn, 0))
            box((long * 0.8, 0.05, 0.035), (mid[0] * 0.955, y - 0.225, mid[2] * 0.965 + 0.01), glow("#36D8FF" if i % 2 else "#2B7BFF", 5.5), 0.004, rot=(0, -turn, 0))
        for s in (-1, 1):
            box((0.3, 0.6, 0.5), (s * (W - 0.12), y, 0.24), edge, 0.05)
            # 레이저 발사구
            g = group("port", (s * (W - 0.16), y + 1.2, 1.55), (0, 0, 0))
            box((0.22, 0.42, 0.42), (0, 0, 0), dark, 0.05, parent=g)
            cyl(0.12, 0.12, (-s * 0.14, 0, 0), edge, rot=(0, 90, 0), parent=g)
            ball(0.07, (-s * 0.2, 0, 0), glow("#FF2548", 7), parent=g)
    for i in range(7):
        y = i * 2.4
        for s in (-1, 1):
            for z in (0.72, 2.2):
                box((0.08, 1.86, 1.2 if z < 1 else 1.3), (s * (W + 0.05), y, z), panel, 0.05)
                for k in range(3):
                    box((0.05, 1.3, 0.035), (s * (W - 0.01), y, z - 0.28 + k * 0.2), dark, 0.01)
            box((0.1, 1.86, 1.4), (s * (W - K / 2 + 0.05), y, H - K / 2 + 0.04), panel, 0.05, rot=(0, s * -45, 0))
        box((2 * (W - K), 1.86, 0.1), (0, y, H + 0.06), panel, 0.05)
        box((1.5, 0.22, 0.03), (0, y, H - 0.02), glow("#BFE9FF", 3.0), 0.01)
        area((1.4, 0.25), (0, y, H - 0.08), (0, y, 0), 26, "#9FD8FF")
    for s in (-1, 1):
        for k, z in enumerate((3.35, 3.52)):
            tube([(s * (W - 0.7 - k * 0.16), y, z) for y in range(-3, 16, 2)], 0.055, edge if k else dark, bend=False)
    # 끝의 금고문
    y = 15.2
    box((9, 0.4, 6), (0, y + 0.5, 2.6), panel, 0)
    cyl(2.0, 0.5, (0, y, 2.05), dark, rot=(90, 0, 0), seg=64, bevel=0.06)
    cyl(1.72, 0.2, (0, y - 0.3, 2.05), edge, rot=(90, 0, 0), seg=64, bevel=0.04)
    cyl(1.5, 0.22, (0, y - 0.36, 2.05), panel, rot=(90, 0, 0), seg=64, bevel=0.04)
    for i in range(12):
        a = i / 12 * math.tau
        cyl(0.09, 0.2, (math.cos(a) * 1.61, y - 0.42, 2.05 + math.sin(a) * 1.61), dark, rot=(90, 0, 0))
    ring = [(math.cos(i / 48 * math.tau) * 1.18, y - 0.5, 2.05 + math.sin(i / 48 * math.tau) * 1.18) for i in range(48)]
    tube(ring, 0.04, glow("#36D8FF", 9), cyclic=True, bend=False)
    for i in range(3):
        a = i / 3 * math.tau + 0.52
        box((0.16, 0.16, 1.0), (math.cos(a) * 0.6, y - 0.5, 2.05 + math.sin(a) * 0.6), edge, 0.03, rot=(0, 90 - math.degrees(a), 0))
    ball(0.26, (0, y - 0.55, 2.05), glow("#BFF3FF", 6))
    point((0, y - 1.6, 2.1), 160, "#36D8FF", 0.4)
    for s in (-1, 1):
        area((0.4, 8), (s * 3.2, 3, 0.5), (0, 3, 1.2), 34, "#2B6BFF")
    setup(samples, scale, exposure=0.55, haze=0.012, haze_color=(0.55, 0.75, 1))
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y = round(1600 * scale), round(900 * scale)


COLOR = dict(scanner="#36D8FF", hunter="#FF2548", prism="#B271FF", echo="#7CFFB2", overseer="#FFB020")


def stage(name):
    """앞을 보는 로봇. 눈의 가운데가 원점이고 그림의 가운데다."""
    reset()
    ambient((0.05, 0.07, 0.12), 0.7)
    camera((0, -9, 0), (0, 0, 0), 62)
    area((3, 3), (-4, -5, 5), (0, 0, 0), 900, "#CFE4FF")
    area((1.2, 5), (5, 1.5, 0.5), (0, 0, 0), 1100, COLOR[name])
    area((1.2, 5), (-5, 2.5, -1), (0, 0, 0), 700, "#4A6CFF")
    area((4, 1), (0, -4, -5), (0, 0, 0), 160, COLOR[name])


def eye(c, r=0.5, y=-0.9, parent=None, x=0, z=0):
    shell = metal("#0E131C", 0.22, False, 0.2)
    g = group("eye", (x, y, z), parent=parent)
    lathe([(r * 1.32, 0), (r * 1.3, 0.12), (r * 1.08, 0.2), (r * 1.0, 0.1)], (0, 0, 0), metal("#8694A8", 0.2), rot=(90, 0, 0), parent=g, seg=64)
    ball(r, (0, 0.12, 0), shell, (1, 0.5, 1), parent=g, seg=48)
    for k, w in ((0.8, 0.02), (0.55, 0.014)):
        tube([(math.cos(i / 40 * math.tau) * r * k, -0.5 * r * math.sqrt(1 - k * k) + 0.1, math.sin(i / 40 * math.tau) * r * k) for i in range(40)], w, glow(c, 5), g, cyclic=True, bend=False)
    return g


def spokes(n, make):
    for i in range(n):
        a = i / n * math.tau
        g = group("spoke", (0, 0, 0), (0, -math.degrees(a), 0))
        make(g, i)
        yield g


def scanner(ring):
    c = COLOR["scanner"]
    white = paint("#C6D0DC", 0.3, 0.2, 0.02, 0.1, 0.35)
    dark = metal("#2B3442", 0.3)
    if ring:
        for g in spokes(4, lambda g, i: (box((0.5, 0.34, 0.3), (1.98, 0.1, 0), dark, 0.06, parent=g), box((0.2, 0.36, 0.1), (2.12, 0.06, 0), glow(c, 6), 0.03, parent=g))):
            pass
        tube([(math.cos(i / 64 * math.tau) * 1.86, 0.1, math.sin(i / 64 * math.tau) * 1.86) for i in range(64)], 0.07, metal("#8A98AC", 0.22), cyclic=True, bend=False)
        return
    ball(1.32, (0, 0, 0), white, (1, 0.85, 0.94), seg=64)
    for s in (-1, 1):
        slab([(0.95, 0.42), (1.5, 0.62), (1.62, 0), (1.5, -0.62), (0.95, -0.42)] if s > 0 else [(-0.95, 0.42), (-0.95, -0.42), (-1.5, -0.62), (-1.62, 0), (-1.5, 0.62)], 0.5, dark, (0, -0.35, 0))
        box((0.06, 0.06, 0.62), (s * 1.4, -0.63, 0), glow(c, 6), 0.02)
        cyl(0.03, 0.7, (s * 0.5, 0, 1.45), dark, rot=(0, s * 12, 0))
        ball(0.06, (s * 0.57, 0, 1.8), glow(c, 6))
    box((2.0, 0.3, 0.26), (0, -0.95, 0.78), dark, 0.09, rot=(-24, 0, 0))
    box((1.2, 0.3, 0.2), (0, -0.92, -0.82), dark, 0.07, rot=(24, 0, 0))
    eye(c, 0.55, -0.98)


def hunter(ring):
    c = COLOR["hunter"]
    dark = paint("#23161C", 0.32, 0.4, 0.03, 0.6, 0.5)
    red = paint("#8E1026", 0.28, 0.35, 0.02, 0.35, 0.5)
    steel = metal("#7D8492", 0.24)
    if ring:
        for g in spokes(3, lambda g, i: slab([(1.55, -0.2), (2.3, 0), (1.55, 0.2), (1.72, 0)], 0.16, steel, parent=g)):
            pass
        for g in spokes(48, lambda g, i: i % 4 and box((0.16, 0.05, 0.03), (1.72, 0, 0), glow(c, 4), 0.006, parent=g)):
            pass
        return
    for s in (-1, 1):
        f = lambda pts: [(x * s, z) for x, z in (pts if s > 0 else pts[::-1])]
        slab(f([(0.12, -1.6), (0.95, -0.5), (0.7, 0.3), (0.12, 0.2)]), 0.55, dark, (0, -0.2, 0), bevel=0.05)
        slab(f([(0.5, 0.05), (1.5, 0.55), (2.15, 1.5), (1.2, 1.12), (0.42, 0.75)]), 0.4, red, (0, -0.1, 0), bevel=0.05)
        slab(f([(0.75, -0.42), (1.7, -0.15), (2.1, 0.45), (1.3, 0.22)]), 0.3, dark, (0, 0.08, 0), bevel=0.04)
        slab(f([(0.32, 0.72), (0.85, 1.0), (1.0, 1.85), (0.5, 1.4)]), 0.35, dark, (0, 0.05, 0), bevel=0.04)
        eye(c, 0.15, -0.52, x=s * 0.86, z=0.5)
        tube([(s * 0.6, -0.5, -0.3), (s * 0.42, -0.52, -0.8), (s * 0.18, -0.5, -1.25)], 0.022, glow(c, 6))
    slab([(-0.34, 0.45), (0, 1.35), (0.34, 0.45), (0, 0.2)], 0.5, red, (0, -0.35, 0.1), bevel=0.05)
    ball(0.72, (0, -0.1, -0.05), dark, (1, 0.8, 1), seg=48)
    eye(c, 0.44, -0.72)


def prism(ring):
    c = COLOR["prism"]
    m = Nodes("crystal")
    m.color(rgb("#7B45D8"))
    m.set(rough=0.05, metal=0.35, coat=1.0, emit=0.55)
    m.color(rgb("#5A1FC2"), "Emission Color")
    steel = metal("#9AA2C4", 0.18)
    if ring:
        for i, col in enumerate(["#FF6B9A", "#FFB020", "#D9FF72", "#7CFFB2", "#36D8FF", "#B271FF"]):
            g = group("s", (0, 0, 0), (0, i * 60, 0))
            slab([(1.75, -0.16), (2.28, 0), (1.75, 0.16), (1.55, 0)], 0.2, steel, parent=g, bevel=0.03)
            slab([(1.8, -0.07), (2.1, 0), (1.8, 0.07), (1.7, 0)], 0.06, glow(col, 3.2), (0, -0.12, 0), parent=g, bevel=0.01)
        return
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.35)
    bmesh.ops.scale(bm, vec=(1, 0.7, 1.16), verts=bm.verts)
    mesh("gem", bm, m.mat, smooth=5)
    for i in range(9):
        a = i / 9 * math.tau + 0.2
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, segments=5, radius1=0.24, radius2=0, depth=0.85 + 0.3 * (i % 2))
        mesh("shard", bm, m.mat, (math.cos(a) * 1.35, 0.15, math.sin(a) * 1.45), (0, 90 - math.degrees(a), 0), smooth=5)
    eye(c, 0.46, -0.96)


def echo(ring):
    c = COLOR["echo"]
    mirror = metal("#DCEBE4", 0.05, False, 0.1)
    dark = metal("#1C2B2A", 0.28)
    if ring:
        for k, (r, y) in enumerate(((1.75, 0.2), (2.1, 0.35))):
            for i in range(3):
                a0 = i / 3 * math.tau + k * 0.7
                tube([(math.cos(a0 + j / 24 * 1.5) * r, y, math.sin(a0 + j / 24 * 1.5) * r) for j in range(25)], 0.07 - k * 0.02, dark if k else mirror, bend=False)
                tube([(math.cos(a0 + 0.3 + j / 24 * 0.8) * (r + 0.1), y - 0.06, math.sin(a0 + 0.3 + j / 24 * 0.8) * (r + 0.1)) for j in range(25)], 0.018, glow(c, 6), bend=False)
        return
    # 뒤로 갈수록 커지는 거울 원반
    for k in range(4):
        r = 1.5 - k * 0.24
        lathe([(0, 0.05), (r - 0.09, 0.02), (r, 0.0), (r, 0.12), (0, 0.12)], (0, 0.25 - k * 0.32, 0), mirror if k % 2 == 0 else dark, rot=(90, 0, 0), seg=72)
        tube([(math.cos(i / 64 * math.tau) * (r + 0.01), 0.2 - k * 0.32, math.sin(i / 64 * math.tau) * (r + 0.01)) for i in range(64)], 0.022, glow(c, 4), cyclic=True, bend=False)
    eye(c, 0.42, -1.02)


def overseer(ring):
    c = COLOR["overseer"]
    gold = metal("#C79A4A", 0.24, True, 0.45)
    dark = paint("#191C26", 0.3, 0.4, 0.03, 0.6, 0.5)
    steel = metal("#7F889C", 0.22)
    if ring:
        for g in spokes(8, lambda g, i: (slab([(1.62, -0.2), (2.02, -0.12), (2.36, 0), (2.02, 0.12), (1.62, 0.2)], 0.26, gold if i % 2 else dark, parent=g, bevel=0.03), ball(0.085, (1.84, -0.15, 0), glow("#FF2548" if i % 2 else c, 7), parent=g))):
            pass
        tube([(math.cos(i / 64 * math.tau) * 1.6, 0.05, math.sin(i / 64 * math.tau) * 1.6) for i in range(64)], 0.08, steel, cyclic=True, bend=False)
        return
    for i in range(6):
        g = group("plate", (0, 0, 0), (0, i * 60 + 30, 0))
        slab([(0.55, -0.42), (1.36, -0.64), (1.52, 0), (1.36, 0.64), (0.55, 0.42)], 0.34, dark, (0, -0.1, 0), parent=g, bevel=0.05)
        slab([(1.02, -0.3), (1.34, -0.38), (1.42, 0), (1.34, 0.38), (1.02, 0.3)], 0.12, gold, (0, -0.32, 0), parent=g, bevel=0.03)
        box((0.3, 0.04, 0.05), (0.84, -0.3, 0), glow(c, 6), 0.01, parent=g)
        eye("#FF2548" if i % 2 else c, 0.13, -0.38, parent=group("q", (0, 0, 0), (0, i * 60, 0)), x=1.12)
    ball(0.9, (0, -0.1, 0), dark, (1, 0.7, 1), seg=48)
    for i in range(3):
        g = group("horn", (0, 0, 0), (0, (i - 1) * 32 - 90, 0))
        slab([(1.3, -0.1), (2.25 - abs(i - 1) * 0.25, 0), (1.3, 0.1)], 0.14, gold, (0, 0.1, 0), parent=g, bevel=0.02)
    eye(c, 0.6, -0.8)


def paint_all(key, make, film):
    path = out / f"{key}.png"
    if only and key.split(".")[0] not in only:
        return
    make()
    if film:
        setup(samples, 1, look="AgX - Punchy", exposure=0.3)
        r = bpy.context.scene.render
        r.film_transparent = True
        r.resolution_x = r.resolution_y = round(640 * scale)
        r.image_settings.color_mode = "RGBA"
    render(path)
    print("BAKE", key, flush=True)


paint_all("room", facility, False)
for name in COLOR:
    for part in ("body", "ring"):
        paint_all(f"{name}.{part}", lambda: (stage(name), globals()[name](part == "ring")), True)
