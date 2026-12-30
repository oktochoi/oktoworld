"""CAM 02 3층 복도. 녹색 형광등 여섯 개 중 셋이 살아 있고 끝은 보이지 않는다."""
from kit import *
from props import *

W, L, H = 2.9, 25.0, 2.75
ROOMS = [("301", "분석실"), ("302", "시료 보관실"), ("303", "제1 실험실"), ("304", "제2 실험실"), ("305", "암실"), ("306", "자료실")]
LEFT, RIGHT = (0, 0, 90), (0, 0, -90)


def one_door(i, **more):
    side = i % 2
    y = 4.1 + (i // 2) * 4.6 + side * 1.1
    more.setdefault("label", ROOMS[i])
    return door((W / 2 if side else -W / 2, y, 0), RIGHT if side else LEFT, "#4F6B62", handle=-1 if side else 1, name=f"door{i}", **more)


def board():
    def draw(d, im):
        d.rectangle((0, 0, 900, 600), fill="#6A5138")
        rng = random.Random(4)
        for x, y, w, h, c in ((60, 50, 220, 300, "#DDD8C8"), (320, 70, 230, 170, "#D8C987"), (330, 280, 210, 270, "#E3DFD3"), (600, 60, 240, 330, "#CFD8D3"), (80, 400, 190, 140, "#C98F7C"), (620, 430, 200, 120, "#DDD8C8")):
            d.rectangle((x, y, x + w, y + h), fill=c)
            for k in range(int(h / 34) - 1):
                d.line((x + 20, y + 32 + k * 32, x + rng.randint(w // 2, w - 20), y + 32 + k * 32), fill="#55585C", width=6)
            d.ellipse((x + w / 2 - 9, y + 2, x + w / 2 + 9, y + 20), fill="#8E1D18")
    return frame(1.3, 0.86, (W / 2, 3.15, 1.55), picture("board", 900, 600, draw), rot=RIGHT, color="#8A8D8E", name="board")


def hydrant(word="소화전", sub="FIRE HYDRANT"):
    g = group("hydrant", (W / 2, 7.35, 1.15), RIGHT)
    red = paint("#A01A12", 0.3, 0.3)
    box((0.8, 0.1, 1.3), (0, -0.05, 0), red, 0.01, parent=g)
    box((0.72, 0.012, 1.0), (0, -0.105, -0.1), red, 0.008, parent=g)
    box((0.03, 0.03, 0.12), (0.3, -0.12, -0.1), metal(), 0.006, parent=g)
    ball(0.045, (0, -0.105, 0.52), glow("#FF3A22", 5), (1, 0.7, 1), parent=g)
    white = plastic("#E9E4DA", 0.5)
    for ch, z in zip(word, (0.18, -0.06, -0.3)):
        text(ch, 0.24, (0, -0.113, z), white, parent=g, weight="ExtraBold")
    text(sub, 0.055, (0, -0.113, -0.5), white, parent=g)
    return g


def build(length=L):
    scene = reset()
    ambient((0.05, 0.09, 0.08), 0.05)
    room(W, length, H, tiles("#7F8A80", "#6C776E", 0.5, 0.1, 0.002, 0.6), wall("#A6B0A2", "#5F7A6C", 1.15, "#38463F", 0.55), None)
    ceiling_grid(W + 0.1, length, H, paint("#A8ABA4", 0.9, 0.5, 0.2), paint("#7F837F", 0.4), missing={(3, 14)})
    box((W + 1, length + 1, 0.1), (0, length / 2, H + 0.5), concrete("#1E1F1F"), 0)
    skirting(W, length, paint("#1E2624", 0.35), 0.13)
    for i, y in enumerate((2.6, 6.2, 9.8, 13.4, 17.0, 20.6)):
        tube_light((0.0, y, H - 0.03), 1.25, 42 if i != 3 else 60, "#CFF5DC", on=i in (0, 1, 3), name=f"tube{i}")
    for i in range(6):
        one_door(i, lit="#1D3B34" if i == 3 else None)
    # 천장 옆으로 지나는 배관.
    for x, z, r, c in ((-1.27, 2.52, 0.055, "#7C817E"), (-1.14, 2.6, 0.03, "#8A4A32")):
        cyl(r, length, (x, length / 2, z), paint(c, 0.4, 0.6), rot=(90, 0, 0), bevel=0)
        for y in range(1, int(length), 3):
            box((r * 2.7, 0.03, r * 2.7), (x, y, z), metal("#5F6462"), 0.003)
    exit_sign((0.35, 8.1, 2.42))
    for x in (0.18, 0.52):
        cyl(0.006, 0.25, (x, 8.1, 2.62), metal(), seg=8, bevel=0)
    extinguisher((-1.27, 2.95, 0), turn=70)

    def red(d, im):
        d.rectangle((0, 0, 200, 260), fill="#A3150F")
        d.text((100, 90), "소화기", font=font(54), fill="#FFF", anchor="mm")
        d.polygon([(100, 220), (60, 150), (140, 150)], fill="#FFF")
    sign(0.2, 0.26, (-W / 2, 2.95, 1.35), picture("ext-sign", 200, 260, red), rot=LEFT, depth=0.006)
    vent(0.62, 0.36, (-W / 2, 6.5, 1.95), rot=LEFT)
    board()
    hydrant()
    # 벽 손잡이와 안전 난간.
    for s in (-1, 1):
        for y0, y1 in ((0.2, 3.4), (4.9, 8.0 if s < 0 else 5.6), (9.4, 12.6), (14.0, 17.2)):
            y0, y1 = (y0 + 1.1, y1 + 1.1) if s == 1 else (y0, y1)
            box((0.035, y1 - y0, 0.09), (s * (W / 2 - 0.055), (y0 + y1) / 2, 0.92), wood("#6F5237", "#4A3522", 0.35, axis="y"), 0.012)
    cart = group("cart", (0.98, 10.9, 0), (0, 0, 88))
    steel = metal("#9CA1A2", 0.28)
    for z in (0.25, 0.82):
        box((0.8, 0.46, 0.025), (0, 0, z), steel, 0.008, parent=cart)
    for x in (-0.37, 0.37):
        for y in (-0.2, 0.2):
            cyl(0.014, 0.85, (x, y, 0.5), steel, parent=cart, seg=12)
            cyl(0.045, 0.025, (x, y, 0.045), plastic("#141516"), rot=(90, 0, 0), parent=cart, seg=20)
    for i, c in enumerate(("#9A7748", "#8B6B42")):
        box((0.3, 0.28, 0.2 + i * 0.06), (-0.18 + i * 0.36, 0, 0.94 + i * 0.03), paint(c, 0.85, 0.2), 0.004, parent=cart)
    camera((0.75, 0.12, 2.5), (0.0, 8.4, 0.72), 20)
    setup(haze=0.012, exposure=0.55, haze_color=(0.8, 1.0, 0.9))
    return scene


def all_doors():
    for i in range(6):
        hide(find(f"door{i}"))
        one_door(i, open_=62)


def one_open(i, a):
    hide(find(f"door{i}"))
    one_door(i, open_=a)


def tint(color, k=1.0):
    for ob in bpy.data.objects:
        if ob.type == "LIGHT" and ob.parent and ob.parent.name.startswith("tube"):
            ob.data.color = rgb(color)[:3]
            ob.data.energy *= k
        if ob.type == "MESH" and ob.parent and ob.parent.name.startswith("tube"):
            for slot in ob.material_slots:
                if slot.material and "glow" in slot.material.name:
                    slot.material = glow(color, 6)


def labels_same():
    for i in range(6):
        hide(find(f"door{i}"))
        one_door(i, label=("000", "대기실"))


def extra_door():
    door((-W / 2, 6.4, 0), LEFT, "#7A2320", name="extra", window=False)


def walled():
    box((W, 0.2, H), (0, 9.6, H / 2), wall("#A6B0A2", "#5F7A6C", 1.15, "#38463F", 0.55), 0)
    hide(find("cart"))


def wheelchair(loc, a=0):
    g = group("wheelchair", loc, (0, 0, a))
    steel, black = metal("#A5AAAC", 0.2), plastic("#131416", 0.5)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.29, minor_radius=0.014, major_segments=48, minor_segments=8, location=(s * 0.29, 0.12, 0.305), rotation=(0, math.pi / 2, 0))
        w = bpy.context.object
        w.data.materials.append(black)
        w.parent = g
        for i in range(12):
            t = i / 12 * math.pi
            cyl(0.0025, 0.56, (s * 0.29, 0.12, 0.305), steel, rot=(math.degrees(t), 0, 0), parent=g, seg=6, bevel=0)
        cyl(0.06, 0.03, (s * 0.24, -0.36, 0.06), black, rot=(0, 90, 0), parent=g, seg=20)
        tube([(s * 0.25, 0.27, 0.98), (s * 0.25, 0.2, 0.9), (s * 0.25, 0.2, 0.3), (s * 0.25, -0.3, 0.28), (s * 0.25, -0.42, 0.1)], 0.012, steel, g)
        tube([(s * 0.25, 0.2, 0.7), (s * 0.25, -0.18, 0.7), (s * 0.25, -0.22, 0.48)], 0.012, steel, g)
        box((0.13, 0.17, 0.012), (s * 0.12, -0.46, 0.09), black, 0.004, rot=(18, 0, 0), parent=g)
    cushion((0.46, 0.44, 0.05), (0, -0.02, 0.49), fabric("#1E2B33"), g)
    cushion((0.46, 0.035, 0.42), (0, 0.2, 0.72), fabric("#1E2B33"), g)
    return g


def shadow_only():
    f = figure((0.25, 6.2, 0), 0, 1.6)
    for ob in everything(f):
        ob.visible_camera = False
        ob.visible_glossy = False
    spot((0.3, 9.2, 1.7), (0.15, 3.0, 0), 700, "#CFF5DC", 70, 0.8, 0.02)


def exit_text():
    hide(find("exit"))

    def draw(d, im):
        d.rectangle((0, 0, 600, 220), fill="#8C120E")
        d.text((300, 112), "출구 없음", font=font(118), fill="#FFF0EC", anchor="mm")
    box((0.5, 0.06, 0.2), (0.35, 8.1, 2.42), plastic("#D3D6D2", 0.4), 0.01)
    card(0.46, 0.17, (0.35, 8.068, 2.42), screen(str(picture("exit-none", 600, 220, draw)), 2.6))
    point((0.35, 7.9, 2.37), 1.5, "#FF4A30", 0.1)


VARIANTS = {
    "doll": lambda: doll((-0.1, 5.0, 0), 12, scale=1.6),
    "door-ajar": lambda: one_open(1, 50),
    "doors-all": all_doors,
    "red-light": lambda: tint("#FF2A1C", 0.8),
    "lights-out": lambda: [hide(find(f"tube{i}")) for i in (1, 3)],
    "extinguisher-gone": lambda: hide(find("extinguisher")),
    "vent-open": lambda: (hide(find("vent")), vent(0.62, 0.36, (-W / 2, 6.5, 1.95), rot=LEFT, open_=True), vent(0.62, 0.36, (-0.75, 6.0, 0.02), rot=(-90, 0, 25), name="grille")),
    "exit-text": exit_text,
    "labels-same": labels_same,
    "extra-door": extra_door,
    "walled": walled,
    "wheelchair": lambda: wheelchair((-0.35, 6.3, 0), 12),
    "shadow-only": shadow_only,
    "walker-1": lambda: figure((-0.1, 13.6, 0), 0, 2.15),
    "walker-2": lambda: figure((-0.2, 8.4, 0), 0, 2.15),
    "walker-3": lambda: figure((-0.15, 4.5, 0), 6, 2.15, tilt=14),
    "cart-near": lambda: move("cart", (-0.6, 5.4, 0), 30),
    "flicker": lambda: hide(find("tube1")),
}
