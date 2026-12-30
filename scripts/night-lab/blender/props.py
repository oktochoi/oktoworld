"""여러 방이 함께 쓰는 물건. 모두 바닥 가운데가 원점이고 -y를 바라본다."""
import math, random, tempfile
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from kit import *

TMP = Path(tempfile.gettempdir()) / "night-lab"
TMP.mkdir(exist_ok=True)


def find(name):
    return bpy.data.objects[name]


def turn(name, by):
    find(name).rotation_euler.z += math.radians(by)


def move(name, to, by=0):
    """to는 놓을 자리."""
    ob = find(name)
    ob.location = to
    turn(name, by)
    return ob


def shift(name, d, by=0):
    ob = find(name)
    ob.location = Vector(ob.location) + Vector(d)
    turn(name, by)
    return ob


def tip(name, rot, dz=0.0):
    """넘어뜨린다."""
    ob = find(name)
    ob.rotation_euler = [math.radians(a) for a in rot]
    ob.location.z += dz
    return ob


def font(size, weight="Bold"):
    return ImageFont.truetype(str(FONTS / f"Pretendard-{weight}.otf"), size)


def picture(name, w, h, draw, back="#000000", blur=0):
    im = Image.new("RGB", (w, h), back)
    draw(ImageDraw.Draw(im), im)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    path = TMP / f"{name}.png"
    im.save(path)
    return path


# ── 의자와 책상 ─────────────────────────────────────────────────────────
def office_chair(loc, turn=0, color="#2C3138", name="chair", scale=1.0):
    g = group(name, loc, (0, 0, turn))
    g.scale = (scale,) * 3
    black = plastic("#15171A", 0.45)
    steel = metal("#8D9296", 0.25)
    cloth = fabric(color)
    for i in range(5):
        a = i / 5 * math.tau + 0.3
        c, s = math.cos(a), math.sin(a)
        tube([(0, 0, 0.12), (c * 0.16, s * 0.16, 0.105), (c * 0.3, s * 0.3, 0.075)], 0.02, black, g)
        for off in (-0.022, 0.022):
            cyl(0.03, 0.018, (c * 0.3 - s * off, s * 0.3 + c * off, 0.03), black, rot=(90, 0, math.degrees(a) + 0), parent=g, seg=20)
    cyl(0.03, 0.22, (0, 0, 0.23), black, parent=g)
    cyl(0.018, 0.2, (0, 0, 0.36), steel, parent=g)
    box((0.2, 0.24, 0.035), (0, 0, 0.44), black, 0.01, parent=g)
    # 앉는 판과 등받이는 가장자리가 둥근 쿠션이다.
    cushion((0.5, 0.48, 0.09), (0, 0, 0.5), cloth, g)
    back = cushion((0.46, 0.08, 0.56), (0, 0.27, 0.88), cloth, g, curve=0.06)
    back.rotation_euler = (D(-9), 0, 0)
    tube([(0, 0.08, 0.45), (0, 0.27, 0.47), (0, 0.32, 0.6), (0, 0.33, 0.82)], 0.022, black, g)
    for x in (-0.29, 0.29):
        tube([(x * 0.7, 0.02, 0.45), (x, 0.02, 0.5), (x, 0.02, 0.68)], 0.015, black, g)
        box((0.065, 0.27, 0.028), (x, 0.0, 0.7), black, 0.012, parent=g)
    return g


def cushion(size, loc, mat, parent=None, curve=0.0, name="cushion"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5, use_grid_fill=True)
    long = max(size)
    for v in bm.verts:
        # 가장자리로 갈수록 얇아지고 살짝 휜다.
        u = [v.co[i] / (size[i] / 2) for i in range(3)]
        thin = size.index(min(size))
        others = [i for i in range(3) if i != thin]
        edge = max(abs(u[i]) for i in others)
        v.co[thin] *= 1 - 0.42 * edge**4
        for i in others:
            v.co[i] *= 1 - 0.07 * abs(u[others[0] if i == others[1] else others[1]]) ** 4
        if curve:
            v.co[1] -= curve * (v.co[0] / (long / 2)) ** 2
    ob = mesh(name, bm, mat, loc, parent=parent, smooth=180)
    mod = ob.modifiers.new("s", "SUBSURF")
    mod.levels = mod.render_levels = 1
    return ob


def desk(w=1.6, d=0.75, h=0.73, top=None, leg=None, loc=(0, 0, 0), turn=0, drawers=True, name="desk"):
    g = group(name, loc, (0, 0, turn))
    top = top or wood("#9A7B58", "#6E5238", 0.38)
    leg = leg or paint("#5E6468", 0.42, 0.3)
    box((w, d, 0.032), (0, 0, h - 0.016), top, 0.006, parent=g)
    box((w - 0.12, 0.018, 0.42), (0, d / 2 - 0.08, h - 0.26), leg, 0.003, parent=g)
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        box((0.04, d - 0.08, 0.03), (x, 0, 0.015), leg, 0.008, parent=g)
        box((0.045, 0.3, h - 0.05), (x, 0.05, h / 2), leg, 0.008, parent=g)
    if drawers:
        x = w / 2 - 0.3
        box((0.4, d - 0.14, h - 0.12), (x, 0.0, (h - 0.12) / 2 + 0.06), leg, 0.006, parent=g)
        for i in range(3):
            box((0.375, 0.018, 0.175), (x, -(d - 0.14) / 2 - 0.006, 0.175 + i * 0.19), leg, 0.005, parent=g)
            box((0.12, 0.016, 0.014), (x, -(d - 0.14) / 2 - 0.022, 0.23 + i * 0.19), metal(), 0.005, parent=g)
    return g


def monitor(loc, turn=0, image=None, w=0.52, strength=1.4, name="monitor", color="#17191C"):
    """w는 화면 너비. 16:10."""
    g = group(name, loc, (0, 0, turn))
    body = plastic(color, 0.42)
    h = w * 0.625
    box((w + 0.03, 0.035, h + 0.045), (0, 0.0, 0.16 + h / 2), body, 0.008, parent=g)
    box((w * 0.5, 0.05, h * 0.6), (0, 0.035, 0.16 + h / 2), body, 0.02, parent=g)
    box((0.05, 0.03, 0.2), (0, 0.045, 0.12), body, 0.008, parent=g)
    box((0.24, 0.18, 0.014), (0, 0.03, 0.007), body, 0.006, parent=g)
    g["face"] = card(w, h, (0, -0.0185, 0.166 + h / 2), screen(str(image), strength) if image else plastic("#050607", 0.12), parent=g, name="face").name
    return g


def keyboard(loc, turn=0, color="#1B1D20", key="#2C2F33", name="keyboard"):
    g = group(name, loc, (0, 0, turn))
    box((0.44, 0.14, 0.018), (0, 0, 0.009), plastic(color, 0.5), 0.005, parent=g)
    cap = plastic(key, 0.55)
    for row in range(5):
        for col in range(15):
            if row == 0 and 3 < col < 10:
                continue
            box((0.022, 0.02, 0.009), (-0.203 + col * 0.029, -0.05 + row * 0.025, 0.022), cap, 0.003, parent=g, seg=1)
    box((0.17, 0.02, 0.009), (-0.03, -0.05, 0.022), cap, 0.003, parent=g)
    return g


def mug(loc, color="#C9C4B6", name="mug", turn=0):
    g = group(name, loc, (0, 0, turn))
    m = plastic(color, 0.18)
    lathe([(0, 0.004), (0.034, 0.0), (0.039, 0.008), (0.041, 0.095), (0.037, 0.095), (0.034, 0.012), (0, 0.012)], (0, 0, 0), m, parent=g)
    tube([(0.038, 0, 0.078), (0.066, 0, 0.074), (0.068, 0, 0.034), (0.037, 0, 0.022)], 0.006, m, g)
    cyl(0.034, 0.002, (0, 0, 0.078), plastic("#1C0F07", 0.05), parent=g, bevel=0)
    return g


def papers(loc, n=6, seed=1, turn=0, name="papers", image=None):
    g = group(name, loc, (0, 0, turn))
    rng = random.Random(seed)
    sheet = image or page("memo")
    for i in range(n):
        card(0.21, 0.297, (rng.uniform(-0.01, 0.01), rng.uniform(-0.01, 0.01), 0.001 + i * 0.0014), printed(str(sheet)), rot=(0, 0, rng.uniform(-6, 6)), parent=g)
    return g


def page(kind="memo"):
    def draw(d, im):
        rng = random.Random(kind)
        d.text((60, 60), "해무연구소 업무 일지", font=font(34), fill="#23262B")
        d.line((60, 116, 560, 116), fill="#23262B", width=3)
        for i in range(19):
            d.line((60, 160 + i * 34, 60 + rng.randint(250, 500), 160 + i * 34), fill="#5A5E66", width=7)
    return picture(f"page-{kind}", 620, 877, draw, "#E4E0D3")


# ── 벽에 붙는 것 ────────────────────────────────────────────────────────
def wall_clock(loc, hour=0.0, r=0.17, name="clock", hands=True, rot=(0, 0, 0)):
    """hour는 실수 시각. 바늘은 따로 이름을 붙여 게임이 가리거나 돌릴 수 있게 한다."""
    g = group(name, loc, rot)
    lathe([(r + 0.018, 0), (r + 0.02, 0.03), (r + 0.008, 0.042), (r, 0.036), (r, 0.02)], (0, 0, 0), plastic("#1D1F22", 0.35), rot=(90, 0, 0), parent=g)

    def face(d, im):
        c = 300
        d.ellipse((4, 4, 596, 596), fill="#E9E6DA")
        for i in range(60):
            a = i / 60 * math.tau
            inner = 236 if i % 5 == 0 else 256
            d.line((c + math.sin(a) * inner, c - math.cos(a) * inner, c + math.sin(a) * 274, c - math.cos(a) * 274), fill="#1B1D20", width=11 if i % 5 == 0 else 4)
        for i in range(1, 13):
            a = i / 12 * math.tau
            d.text((c + math.sin(a) * 190, c - math.cos(a) * 190), str(i), font=font(66), fill="#1B1D20", anchor="mm")
        d.text((c, 390), "HAEMU", font=font(24), fill="#6C6F74", anchor="mm")

    card(r * 2, r * 2, (0, -0.021, 0), printed(str(picture("clock", 600, 600, face, "#1D1F22")), 0.35), parent=g)
    if hands:
        black = plastic("#101113", 0.4)
        for length, width, turn, z in ((r * 0.5, 0.013, hour / 12, 0.025), (r * 0.78, 0.008, hour % 1, 0.028)):
            h = group("hand", (0, -z, 0), (0, -turn * -360, 0), g)
            box((width, 0.003, length + 0.03), (0, 0, length / 2 - 0.012), black, 0.001, parent=h)
        cyl(0.009, 0.012, (0, -0.03, 0), black, rot=(90, 0, 0), parent=g)
    return g


def exit_sign(loc, on=True, rot=(0, 0, 0), name="exit", arrow=1):
    g = group(name, loc, rot)

    def draw(d, im):
        d.rectangle((0, 0, 600, 220), fill="#0A7A3C" if on else "#0B2B1A")
        ink = "#F2FFF6" if on else "#6B7A70"
        # 직접 그린 달리는 사람과 문.
        d.rectangle((60, 40, 150, 180), outline=ink, width=10)
        d.ellipse((168, 44, 196, 72), fill=ink)
        d.line((180, 78, 160, 122), fill=ink, width=20)
        d.line((178, 84, 214, 104), fill=ink, width=12)
        d.line((174, 86, 144, 98), fill=ink, width=12)
        d.line((162, 120, 196, 142, 188, 178), fill=ink, width=14, joint="curve")
        d.line((160, 120, 140, 150, 110, 158), fill=ink, width=14, joint="curve")
        d.text((250, 74), "비상구", font=font(74), fill=ink, anchor="lm")
        d.text((250, 148), "EXIT", font=font(54), fill=ink, anchor="lm")
        x = 540
        d.polygon([(x - arrow * 34, 84), (x - arrow * 34, 136), (x + arrow * 22, 110)], fill=ink)

    box((0.5, 0.06, 0.2), (0, 0, 0), plastic("#D3D6D2", 0.4), 0.01, parent=g)
    path = str(picture(f"exit-{on}-{arrow}", 600, 220, draw))
    card(0.46, 0.17, (0, -0.0315, 0), screen(path, 2.6) if on else printed(path), parent=g)
    if on:
        point((0, -0.18, -0.05), 1.5, "#39F08A", 0.1, parent=g)
    return g


def extinguisher(loc, name="extinguisher", turn=0):
    g = group(name, loc, (0, 0, turn))
    red = plastic("#A5140F", 0.22)
    black = plastic("#111214", 0.4)
    lathe([(0, 0), (0.076, 0), (0.08, 0.012), (0.08, 0.36), (0.066, 0.41), (0.03, 0.435), (0.024, 0.46), (0, 0.46)], (0, 0, 0), red, parent=g)
    cyl(0.022, 0.05, (0, 0, 0.48), metal(), parent=g)
    box((0.02, 0.13, 0.014), (0, -0.03, 0.525), black, 0.004, rot=(12, 0, 0), parent=g)
    box((0.02, 0.12, 0.012), (0, -0.03, 0.495), black, 0.004, parent=g)
    tube([(0.02, 0, 0.485), (0.1, 0, 0.47), (0.115, -0.01, 0.32), (0.1, -0.02, 0.14)], 0.011, black, g)
    cyl(0.018, 0.09, (0.1, -0.02, 0.1), black, r2=0.012, parent=g)

    def label(d, im):
        d.rectangle((0, 0, 300, 360), fill="#E9E4D4")
        d.rectangle((0, 0, 300, 80), fill="#9E1410")
        d.text((150, 42), "소화기", font=font(52), fill="#FFF", anchor="mm")
        for i in range(6):
            d.line((30, 120 + i * 36, 270 - i * 18, 120 + i * 36), fill="#50535A", width=10)

    band = lathe([(0.081, 0.12), (0.081, 0.28)], (0, 0, 0), plastic("#DAD5C6", 0.45), parent=g)
    return g


def vent(w, h, loc, rot=(0, 0, 0), name="vent", open_=False):
    g = group(name, loc, rot)
    grey = paint("#8F9492", 0.45, 0.5)
    for x, z, sx, sz in ((0, h / 2, w, 0.03), (0, -h / 2, w, 0.03), (-w / 2, 0, 0.03, h + 0.03), (w / 2, 0, 0.03, h + 0.03)):
        box((sx, 0.02, sz), (x, -0.01, z), grey, 0.004, parent=g)
    card(w, h, (0, -0.001, 0), plastic("#020203", 0.9), parent=g)
    if not open_:
        n = max(3, int(h / 0.035))
        for i in range(n):
            box((w - 0.02, 0.026, 0.004), (0, -0.012, -h / 2 + (i + 0.5) * h / n), grey, 0.001, rot=(38, 0, 0), parent=g)
    return g


def frame(w, h, loc, image, rot=(0, 0, 0), color="#2B1D12", name="frame"):
    g = group(name, loc, rot)
    m = wood(color, "#160E08", 0.3)
    t = 0.035
    for x, z, sx, sz in ((0, h / 2, w + t, t), (0, -h / 2, w + t, t), (-w / 2, 0, t, h), (w / 2, 0, t, h)):
        box((sx, 0.028, sz), (x, -0.014, z), m, 0.006, parent=g)
    card(w, h, (0, -0.006, 0), printed(str(image), 0.25), parent=g)
    return g


def sign(w, h, loc, image, rot=(0, 0, 0), depth=0.02, edge="#6B7074", name="sign", rough=0.35, parent=None):
    g = group(name, loc, rot, parent)
    box((w, depth, h), (0, -depth / 2, 0), metal(edge, 0.35), 0.003, parent=g)
    card(w - 0.02, h - 0.02, (0, -depth - 0.001, 0), printed(str(image), rough), parent=g)
    return g


def door(loc, rot=(0, 0, 0), color="#5E6F70", w=0.95, h=2.1, label=None, window=True, open_=0, lit=None, name="door", handle=1):
    """벽에 붙은 문. open_은 카메라 쪽으로 열린 각도. lit이 있으면 창 너머가 그 색으로 밝다."""
    g = group(name, loc, rot)
    trim = paint("#3F474A", 0.45, 0.4)
    leaf_mat = paint(color, 0.42, 0.45)
    for x in (-w / 2 - 0.04, w / 2 + 0.04):
        box((0.08, 0.14, h + 0.08), (x, -0.01, (h + 0.08) / 2), trim, 0.008, parent=g)
    box((w + 0.16, 0.14, 0.08), (0, -0.01, h + 0.04), trim, 0.008, parent=g)
    hinge = group("hinge", (-handle * w / 2, 0.0, 0), (0, 0, -handle * open_), g)
    x = handle * w / 2
    if open_:
        card(w, h, (0, -0.004, h / 2), plastic("#010102", 1.0, 0.0), parent=g, name="void")
    if window:
        ww, wh, wz = 0.24, 0.62, 1.5
        for sx, sz, cx, cz in (((w - ww) / 2, h, -(w + ww) / 4, h / 2), ((w - ww) / 2, h, (w + ww) / 4, h / 2), (ww, wz - wh / 2, 0, (wz - wh / 2) / 2), (ww, h - wz - wh / 2, 0, (h + wz + wh / 2) / 2)):
            box((sx, 0.045, sz), (x + cx, 0, cz), leaf_mat, 0.002, parent=hinge)
        for cx, cz, sx, sz in ((0, wz + wh / 2, ww + 0.04, 0.025), (0, wz - wh / 2, ww + 0.04, 0.025), (-ww / 2, wz, 0.025, wh), (ww / 2, wz, 0.025, wh)):
            box((sx, 0.058, sz), (x + cx, 0, cz), trim, 0.004, parent=hinge)
        card(ww, wh, (x, -0.012, wz), glow(lit, 1.6) if lit else plastic("#07090A", 0.08), parent=hinge, name="pane")
    else:
        box((w, 0.045, h), (x, 0, h / 2), leaf_mat, 0.004, parent=hinge)
    box((w - 0.06, 0.05, 0.2), (x, 0, 0.13), metal("#8A8E90", 0.35), 0.002, parent=hinge)
    hx = x + handle * (w / 2 - 0.075)
    cyl(0.026, 0.012, (hx, -0.03, 1.0), metal(), rot=(90, 0, 0), parent=hinge)
    tube([(hx, -0.03, 1.0), (hx, -0.07, 1.0), (hx - handle * 0.03, -0.075, 1.0), (hx - handle * 0.13, -0.072, 1.0)], 0.009, metal(), hinge)
    if label:
        def draw(d, im):
            d.rectangle((0, 0, 500, 150), fill="#D8D6CB")
            d.rectangle((0, 0, 16, 150), fill="#2F6F62")
            d.text((44, 54), label[0], font=font(52), fill="#1B1E21", anchor="lm")
            d.text((44, 112), label[1], font=font(30, "Medium"), fill="#5A5E62", anchor="lm")
        sign(0.36, 0.108, (0, -0.06, h + 0.2), picture(f"door-{label[0]}", 500, 150, draw), parent=g)
    return g


# ── 식물 ────────────────────────────────────────────────────────────────
def leaf_mesh(length, width, droop, mat, parent, loc, rot, fold=0.25):
    bm = bmesh.new()
    n = 9
    rows = []
    for i in range(n + 1):
        t = i / n
        w = width * math.sin(math.pi * min(1, t * 0.94 + 0.05)) ** 0.75 * (1 - t * 0.25)
        y = length * t
        z = -droop * t**2 * length
        rows.append([bm.verts.new((-w / 2, y, z + w * fold)), bm.verts.new((0, y, z)), bm.verts.new((w / 2, y, z + w * fold))])
    for a, b in zip(rows, rows[1:]):
        for i in range(2):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return mesh("leaf", bm, mat, loc, rot, parent, smooth=180)


@cached
def leaf_mat(color="#2F5A2C"):
    m = Nodes("leaf")
    c = rgb(color)
    m.link(m.mix(m.ramp(m.noise(7, 5), 0.35, 0.7), c, shade(c, 0.45)), m.bsdf.inputs["Base Color"])
    m.set(rough=0.32, sss=0.08)
    return m.mat


def plant(loc, seed=3, height=1.5, dead=False, name="plant", pot="#B9B4A6", stems=7):
    g = group(name, loc)
    rng = random.Random(seed)
    k = height / 1.5
    lathe([(0, 0), (0.17 * k, 0), (0.185 * k, 0.02), (0.235 * k, 0.38 * k), (0.25 * k, 0.4 * k), (0.25 * k, 0.43 * k), (0.225 * k, 0.43 * k), (0.21 * k, 0.37 * k), (0, 0.37 * k)], (0, 0, 0), plastic(pot, 0.3), parent=g)
    cyl(0.212 * k, 0.012, (0, 0, 0.375 * k), concrete("#2A1E15", 0.95, 0), parent=g, bevel=0)
    green = leaf_mat("#4A4023" if dead else "#33602F")
    bark = wood("#5B4B32", "#33291B", 0.8, axis="z")
    for s in range(stems):
        a = s / stems * math.tau + rng.uniform(-0.3, 0.3)
        lean = rng.uniform(0.1, 0.32) * k
        top = rng.uniform(0.62, 1.0) * (height - 0.45 * k) * (0.75 if dead else 1)
        z0 = 0.37 * k
        pts = [(math.cos(a) * 0.05, math.sin(a) * 0.05, z0), (math.cos(a) * lean * 0.5, math.sin(a) * lean * 0.5, z0 + top * 0.55), (math.cos(a) * lean, math.sin(a) * lean, z0 + top)]
        tube(pts, 0.008 * k, bark if dead else green, g)
        for i in range(8):
            t = 0.35 + 0.65 * i / 7
            p = Vector(pts[0]).lerp(Vector(pts[1]), min(1, t * 2)) if t < 0.5 else Vector(pts[1]).lerp(Vector(pts[2]), t * 2 - 1)
            leaf_mesh(rng.uniform(0.2, 0.33) * k, rng.uniform(0.075, 0.12) * k * (0.5 if dead else 1), rng.uniform(1.6, 2.6) if dead else rng.uniform(0.3, 1.0), green, g, p, (rng.uniform(-10, 10) if dead else rng.uniform(15, 55), 0, math.degrees(a) - 90 + rng.uniform(-110, 110)))
    return g


# ── 사람의 모양 ─────────────────────────────────────────────────────────
def body(joints, bones, mat, parent, name="body", levels=2):
    """관절과 굵기로 살을 붙인다. joints: {이름: (x, y, z, 굵기x, 굵기y)}."""
    data = bpy.data.meshes.new(name)
    names = list(joints)
    data.from_pydata([joints[n][:3] for n in names], [(names.index(a), names.index(b)) for a, b in bones], [])
    ob = add(name, data, parent)
    skin = ob.modifiers.new("skin", "SKIN")
    skin.use_smooth_shade = True
    skin.branch_smoothing = 0.6
    for v, n in zip(data.skin_vertices[0].data, names):
        v.radius = joints[n][3:5]
    data.skin_vertices[0].data[0].use_root = True
    sub = ob.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = levels
    data.materials.append(mat)
    return ob


def figure(loc, turn=0, height=1.95, coat="#0B0C0E", skin="#8C8478", pose="stand", name="figure", tilt=0, bare=None):
    """얼굴이 없는 키 큰 사람. 팔이 조금 길다."""
    g = group(name, loc, (0, 0, turn))
    k = height / 1.95
    g.scale = (k,) * 3
    cloth = bare or plastic(coat, 0.95, 0.1)
    flesh = bare or m_skin(skin)
    j = {
        "hip": (0, 0, 1.0, 0.15, 0.105), "waist": (0, 0.005, 1.16, 0.135, 0.095), "chest": (0, 0.01, 1.4, 0.175, 0.115), "neck0": (0, 0.0, 1.58, 0.085, 0.075),
        "ls": (-0.2, 0.0, 1.52, 0.068, 0.066), "le": (-0.255, 0.015, 1.18, 0.05, 0.05), "lw": (-0.25, -0.05, 0.85, 0.04, 0.04),
        "rs": (0.2, 0.0, 1.52, 0.068, 0.066), "re": (0.255, 0.015, 1.18, 0.05, 0.05), "rw": (0.25, -0.05, 0.85, 0.04, 0.04),
        "lh": (-0.09, 0, 0.92, 0.1, 0.1), "lk": (-0.1, -0.01, 0.5, 0.066, 0.068), "la": (-0.1, 0.02, 0.08, 0.05, 0.05), "lt": (-0.11, -0.13, 0.045, 0.045, 0.035),
        "rh": (0.09, 0, 0.92, 0.1, 0.1), "rk": (0.1, -0.01, 0.5, 0.066, 0.068), "ra": (0.1, 0.02, 0.08, 0.05, 0.05), "rt": (0.11, -0.13, 0.045, 0.045, 0.035),
    }
    if pose == "reach":
        j["re"] = (0.27, -0.22, 1.36, 0.05, 0.05)
        j["rw"] = (0.22, -0.5, 1.5, 0.04, 0.04)
    if pose == "sit":
        for s, x in (("l", -0.1), ("r", 0.1)):
            j[f"{s}k"] = (x, -0.45, 0.98, 0.07, 0.07)
            j[f"{s}a"] = (x, -0.47, 0.55, 0.05, 0.05)
            j[f"{s}t"] = (x, -0.6, 0.52, 0.045, 0.035)
            j[f"{s}w"] = (x * 1.4, -0.32, 1.06, 0.04, 0.04)
            j[f"{s}e"] = (x * 2.7, -0.02, 1.2, 0.05, 0.05)
    body(j, [("hip", "waist"), ("waist", "chest"), ("chest", "neck0"), ("chest", "ls"), ("ls", "le"), ("le", "lw"), ("chest", "rs"), ("rs", "re"), ("re", "rw"), ("hip", "lh"), ("lh", "lk"), ("lk", "la"), ("la", "lt"), ("hip", "rh"), ("rh", "rk"), ("rk", "ra"), ("ra", "rt")], cloth, g)
    # 무릎까지 오는 외투 자락.
    if pose != "sit" and not bare:
        lathe([(0.155, 1.12), (0.165, 0.98), (0.19, 0.72), (0.215, 0.5), (0.2, 0.5), (0.15, 0.98)], (0, 0.005, 0), cloth, parent=g, smooth=180).scale = (1, 0.72, 1)
    head = group("head", (0, 0, 1.62), (tilt * 0.3, tilt, 0), g)
    cyl(0.052, 0.12, (0, 0.0, 0.0), flesh, parent=head, bevel=0)
    ball(0.105, (0, -0.012, 0.165), flesh, (0.86, 0.98, 1.24), parent=head)
    ball(0.07, (0, -0.03, 0.09), flesh, (0.9, 0.95, 0.95), parent=head)
    for s, w in (("l", -1), ("r", 1)):
        x, y, z = j[f"{s}w"][:3]
        hand(g, (x, y, z), flesh, w, up=pose == "reach" and s == "r")
    return g


def hand(parent, at, mat, side, up=False):
    h = group("hand", at, (-100 if up else 0, 0, 0), parent)
    ball(0.045, (0, 0, -0.06), mat, (0.55, 0.95, 1.25), parent=h)
    cyl(0.03, 0.15, (0, 0, 0.0), mat, r2=0.036, parent=h, seg=16)
    for i in range(4):
        y = -0.032 + i * 0.021
        tube([(0, y, -0.09), (0.004 * side, y * 1.1, -0.15), (-0.008 * side, y * 1.15, -0.2)], 0.0088, mat, h)
    tube([(0, -0.035, -0.05), (-0.012 * side, -0.066, -0.09), (-0.014 * side, -0.07, -0.13)], 0.01, mat, h)


@cached
def m_skin(color):
    m = Nodes("skin")
    c = rgb(color)
    m.link(m.mix(m.ramp(m.noise(9, 6), 0.35, 0.75), c, shade(c, 0.6)), m.bsdf.inputs["Base Color"])
    m.set(rough=0.5, sss=0.12)
    return m.mat


def cloth_over(points, loc, size, mat, name="sheet", frames=60, colliders=(), n=64, seed=1, turn=0):
    """천을 실제로 떨어뜨려 덮는다. 부딪힐 물건은 이미 놓여 있어야 한다."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=n, y_segments=round(n * size[1] / size[0]), size=0.5)
    bmesh.ops.scale(bm, vec=(size[0], size[1], 1), verts=bm.verts)
    ob = mesh(name, bm, mat, loc, (0, 0, turn), smooth=180)
    for c in colliders:
        mod = c.modifiers.new("hit", "COLLISION")
        c.collision.thickness_outer = 0.012
    mod = ob.modifiers.new("cloth", "CLOTH")
    s = mod.settings
    s.quality = 6
    s.mass = 0.35
    s.tension_stiffness = 12
    s.bending_stiffness = 0.6
    mod.collision_settings.use_self_collision = False
    mod.collision_settings.distance_min = 0.012
    mod.point_cache.frame_start, mod.point_cache.frame_end = 1, frames
    scene = bpy.context.scene
    for f in range(1, frames + 1):
        scene.frame_set(f)
    deps = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    ob.modifiers.clear()
    ob.data = done
    for c in colliders:
        c.modifiers.remove(c.modifiers["hit"])
    scene.frame_set(1)
    solid = ob.modifiers.new("thick", "SOLIDIFY")
    solid.thickness = 0.006
    sub = ob.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 1
    return ob


def doll(loc, turn=0, name="doll", scale=1.0, dress="#7A2A2E"):
    """앉은 헝겊 인형. 얼굴에는 단추 눈만 있다."""
    g = group(name, loc, (0, 0, turn))
    g.scale = (scale,) * 3
    skin = fabric("#CDB89C")
    cloth = fabric(dress)
    dark = plastic("#0A0A0A", 0.15)
    lathe([(0, 0.0), (0.1, 0.0), (0.092, 0.05), (0.06, 0.15), (0.034, 0.2), (0, 0.205)], (0, 0, 0), cloth, parent=g, smooth=180)
    ball(0.075, (0, -0.005, 0.27), skin, (1, 0.92, 1), parent=g)
    ball(0.081, (0, 0.012, 0.283), fabric("#2A1A10"), (1.02, 0.93, 0.98), parent=g)
    for s in (-1, 1):
        ball(0.0135, (s * 0.028, -0.071, 0.272), dark, (1, 0.5, 1), parent=g)
        tube([(s * 0.05, 0, 0.17), (s * 0.095, -0.03, 0.11), (s * 0.1, -0.07, 0.05)], 0.018, skin, g)
        tube([(s * 0.045, -0.05, 0.02), (s * 0.055, -0.14, 0.022), (s * 0.06, -0.2, 0.02)], 0.021, skin, g)
        ball(0.026, (s * 0.06, -0.215, 0.03), dark, (0.9, 1.0, 1.3), parent=g)
    for s in (-1, 1):
        ball(0.024, (s * 0.085, 0.01, 0.24), fabric("#2A1A10"), (0.8, 0.8, 1.9), parent=g)
    return g


def mannequin(loc, turn=0, color="#CFC5B2", pose="stand", name="mannequin", tilt=0, head=True):
    g = figure(loc, turn, 1.84, pose=pose, name=name, tilt=tilt, bare=plastic(color, 0.3))
    if not head:
        for ob in g.children:
            if ob.name.startswith("head"):
                hide(ob)
    if pose != "sit":
        cyl(0.2, 0.015, (0, 0.06, 0.008), metal("#7E8386"), parent=g)
    return g


def stool(loc, name="stool", h=0.62):
    g = group(name, loc)
    steel = metal("#9CA1A2", 0.25)
    for i in range(4):
        a = i / 4 * math.tau + 0.78
        tube([(math.cos(a) * 0.1, math.sin(a) * 0.1, h - 0.04), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.01)], 0.012, steel, g, bend=False)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.165, minor_radius=0.008, location=(0, 0, 0.2))
    ring = bpy.context.object
    ring.data.materials.append(steel)
    ring.parent = g
    cyl(0.17, 0.05, (0, 0, h), plastic("#1D2226", 0.45), parent=g, bevel=0.018)
    return g


def side_chair(loc, turn=0, color="#B5562E", name="seat"):
    """식당 의자. 한 판으로 휜 플라스틱."""
    g = group(name, loc, (0, 0, turn))
    steel = metal("#8D9296", 0.25)
    shell = plastic(color, 0.35)
    bm = bmesh.new()
    prof = [(-0.23, 0.45), (-0.2, 0.462), (-0.05, 0.45), (0.12, 0.445), (0.19, 0.47), (0.225, 0.55), (0.25, 0.7), (0.275, 0.84)]
    rows = []
    for y, z in prof:
        row = []
        for i in range(9):
            u = i / 8 * 2 - 1
            half = 0.225 - (0.03 if z > 0.6 else 0)
            row.append(bm.verts.new((u * half, y - (0.05 * u * u if z > 0.5 else 0), z + (0.03 * u * u if z < 0.5 else 0))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(8):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ob = mesh("shell", bm, shell, parent=g, smooth=180)
    t = ob.modifiers.new("t", "SOLIDIFY")
    t.thickness = 0.01
    m = ob.modifiers.new("s", "SUBSURF")
    m.levels = m.render_levels = 1
    for s in (-1, 1):
        tube([(s * 0.21, -0.23, 0.01), (s * 0.18, -0.17, 0.43), (s * 0.18, 0.12, 0.43), (s * 0.21, 0.24, 0.01)], 0.011, steel, g, bend=False)
    return g


def car(loc, turn=0, color="#5B6166", name="car", lights=False, plate="24해 0731", driver=False):
    """세단. 옆모습을 이은 뼈대를 부드럽게 다듬는다. 앞이 -y."""
    g = group(name, loc, (0, 0, turn))
    body_mat = paint(color, 0.16, 0.12, 0.0, 0.5, 0.4)
    body_mat.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.6
    dark, black = plastic("#050607", 0.08), plastic("#0D0E0F", 0.6)

    def loft(name, stations, mat):
        """각 자리마다 (y, 아래, 위, 아래 반너비, 위 반너비)."""
        bm = bmesh.new()
        rings = []
        for y, z0, z1, w0, w1 in stations:
            zm = z0 + (z1 - z0) * 0.55
            wm = max(w0, w1) * 1.0
            pts = [(-w0 * 0.93, z0), (-wm, z0 + (z1 - z0) * 0.25), (-wm, zm), (-w1, z1 - (z1 - z0) * 0.06), (-w1 * 0.8, z1), (0, z1 + 0.012), (w1 * 0.8, z1), (w1, z1 - (z1 - z0) * 0.06), (wm, zm), (wm, z0 + (z1 - z0) * 0.25), (w0 * 0.93, z0)]
            rings.append([bm.verts.new((x, y, z)) for x, z in pts])
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)):
                j = (i + 1) % len(a)
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        ob = mesh(name, bm, mat, parent=g, smooth=50)
        m = ob.modifiers.new("s", "SUBSURF")
        m.levels = m.render_levels = 2
        return ob

    hull = loft("hull", [(-2.24, 0.3, 0.56, 0.7, 0.66), (-2.2, 0.24, 0.66, 0.78, 0.72), (-1.9, 0.2, 0.76, 0.86, 0.78), (-1.0, 0.2, 0.86, 0.88, 0.8), (-0.8, 0.2, 0.89, 0.88, 0.82), (1.3, 0.2, 0.92, 0.88, 0.82), (1.95, 0.22, 0.94, 0.86, 0.78), (2.2, 0.26, 0.9, 0.8, 0.74), (2.25, 0.32, 0.74, 0.74, 0.7)], body_mat)
    loft("cabin", [(-1.02, 0.8, 0.86, 0.74, 0.7), (-0.3, 0.8, 1.34, 0.77, 0.6), (0.1, 0.8, 1.42, 0.77, 0.6), (0.8, 0.8, 1.41, 0.77, 0.6), (1.25, 0.8, 1.3, 0.76, 0.6), (1.85, 0.8, 0.93, 0.74, 0.68)], dark)
    loft("roof", [(-0.24, 1.36, 1.385, 0.6, 0.56), (0.1, 1.405, 1.44, 0.6, 0.57), (0.8, 1.4, 1.435, 0.6, 0.57), (1.2, 1.31, 1.34, 0.59, 0.55)], body_mat)
    for s in (-1, 1):
        # 창틀 기둥
        for y0, z0, y1, z1, r in ((-0.98, 0.87, -0.26, 1.37, 0.025), (0.42, 0.9, 0.4, 1.4, 0.022), (1.82, 0.93, 1.2, 1.34, 0.04)):
            tube([(s * 0.75, y0, z0), (s * 0.615, y1, z1)], r, body_mat, g, bend=False)
        for y in (-1.38, 1.34):
            tool = cyl(0.36, 0.5, (s * 0.8, y, 0.32), None, rot=(0, 90, 0), parent=g, bevel=0)
            tool.hide_render = True
            mod = hull.modifiers.new("arch", "BOOLEAN")
            mod.object = tool
            mod.solver = "EXACT"
            wheel = group("wheel", (s * 0.76, y, 0.32), (0, s * 90, 0), g)
            lathe([(0.2, -0.1), (0.3, -0.1), (0.322, -0.07), (0.322, 0.07), (0.3, 0.1), (0.21, 0.1), (0.2, 0.07)], (0, 0, 0), black, parent=wheel)
            cyl(0.21, 0.02, (0, 0, 0.05), plastic("#101112", 0.5), parent=wheel)
            for i in range(5):
                a = i / 5 * 360
                spoke = group("spoke", (0, 0, 0.075), (0, 0, a), wheel)
                box((0.05, 0.19, 0.02), (0, 0.1, 0), metal("#9DA2A5", 0.3), 0.008, parent=spoke)
            cyl(0.045, 0.03, (0, 0, 0.08), metal("#9DA2A5", 0.3), parent=wheel)
        ball(0.09, (s * 0.9, -0.62, 0.98), body_mat, (0.95, 0.6, 0.68), parent=g)
        box((0.02, 0.16, 0.022), (s * 0.885, 0.0, 0.78), metal(), 0.006, parent=g)
        box((0.02, 0.16, 0.022), (s * 0.885, 0.95, 0.79), metal(), 0.006, parent=g)
        lamp_mat = glow("#FFF3D8", 30) if lights else glass("#FFFFFF")
        ball(0.1, (s * 0.58, -2.13, 0.62), lamp_mat if lights else plastic("#C9CED0", 0.05), (1.55, 0.6, 0.62), parent=g)
        ball(0.1, (s * 0.6, 2.17, 0.76), glow("#FF1A10", 9) if lights else plastic("#6A0D0A", 0.1), (1.5, 0.5, 0.55), parent=g)
        if lights:
            a = math.radians(turn)
            for_ = Vector((math.sin(a), -math.cos(a), 0))
            at = Vector(loc) + Vector((s * 0.58 * math.cos(a), s * 0.58 * math.sin(a), 0.62)) + for_ * 2.3
            spot(at, at + for_ * 5 - Vector((0, 0, 0.35)), 900, "#FFF0D2", 60, 0.7, 0.05, name="beam")
    box((0.9, 0.04, 0.13), (0, -2.235, 0.5), black, 0.01, parent=g)

    def draw(d, im):
        d.rectangle((0, 0, 520, 110), fill="#E8E8E2")
        d.rectangle((4, 4, 515, 105), outline="#1B1D20", width=4)
        d.text((260, 56), plate, font=font(76), fill="#15171A", anchor="mm")
    pic = printed(str(picture(f"plate-{plate}", 520, 110, draw)), 0.3)
    card(0.5, 0.106, (0, -2.262, 0.4), pic, parent=g)
    card(0.5, 0.106, (0, 2.262, 0.6), pic, rot=(90, 0, 180), parent=g)
    return g


def lab_monitor_wave():
    def draw(d, im):
        d.rectangle((0, 0, 800, 500), fill="#04100E")
        for i in range(1, 8):
            d.line((i * 100, 0, i * 100, 500), fill="#0E2C26", width=2)
            d.line((0, i * 70, 800, i * 70), fill="#0E2C26", width=2)
        for k, c in enumerate(("#63F0BE", "#F0C063", "#6FA8FF")):
            pts = [(x, 110 + k * 140 + 40 * math.sin(x / 26 + k) * math.exp(-((x % 260 - 130) ** 2) / 2600)) for x in range(0, 800, 4)]
            d.line(pts, fill=c, width=5)
    return picture("wave", 800, 500, draw)
