"""CAM 06 제1 실험실. 차갑고 밝은 불 아래 놓인 장비."""
from kit import *
from props import *

W, L, H = 8.6, 7.4, 2.9
TOP = 0.92


def bench(x, y, w, name):
    g = group(name, (x, y, 0))
    white = paint("#C9CDCB", 0.3, 0.3)
    box((w, 0.85, 0.03), (0, 0, TOP - 0.015), plastic("#15181A", 0.22), 0.006, parent=g)
    box((w - 0.08, 0.74, 0.1), (0, 0.02, 0.05), plastic("#1D2022"), 0.003, parent=g)
    n = round(w / 0.55)
    box((w - 0.04, 0.78, 0.78), (0, 0, 0.5), white, 0.004, parent=g)
    for i in range(n):
        cx = -w / 2 + (i + 0.5) * w / n
        for z, h in ((0.77, 0.18), (0.39, 0.52)):
            box((w / n - 0.02, 0.016, h), (cx, -0.395, z), white, 0.004, parent=g)
            box((0.14, 0.018, 0.012), (cx, -0.41, z + h / 2 - 0.05), metal(), 0.004, parent=g)
    return g


def flask(loc, color="#3FA7D6", r=0.05, parent=None, lit=False):
    g = group("flask", loc, parent=parent)
    lathe([(0, 0.002), (r, 0.0), (r, 0.01), (r * 0.36, r * 1.9), (r * 0.36, r * 2.7), (r * 0.46, r * 2.75)], (0, 0, 0), glass("#F2FFFF"), parent=g, seg=28)
    lathe([(0, 0.005), (r * 0.93, 0.005), (r * 0.7, r * 0.85), (0, r * 0.85)], (0, 0, 0), glow(color, 5) if lit else plastic(color, 0.05), parent=g, seg=28)
    return g


def microscope(loc, turn=0):
    g = group("microscope", loc, (0, 0, turn))
    white, black = plastic("#D8DAD6", 0.3), plastic("#111315", 0.35)
    box((0.18, 0.24, 0.035), (0, 0, 0.018), white, 0.012, parent=g)
    box((0.06, 0.07, 0.3), (0, 0.08, 0.17), white, 0.015, parent=g)
    box((0.14, 0.13, 0.014), (0, -0.02, 0.15), black, 0.003, parent=g)
    box((0.08, 0.2, 0.06), (0, 0.0, 0.33), white, 0.018, parent=g)
    for i in range(3):
        cyl(0.013, 0.06, (-0.02 + i * 0.02, -0.04, 0.265), metal(), parent=g, seg=16)
    for s in (-1, 1):
        cyl(0.016, 0.1, (s * 0.032, -0.1, 0.39), black, rot=(-48, 0, 0), parent=g, seg=20)
        cyl(0.026, 0.02, (s * 0.045, 0.08, 0.12), black, rot=(0, 90, 0), parent=g, seg=24)
    return g


def machine(loc, turn=0, kind=0, name="machine"):
    g = group(name, loc, (0, 0, turn))
    shell = plastic("#CDD1CE", 0.35)
    if kind == 0:  # 원심분리기
        box((0.46, 0.5, 0.26), (0, 0, 0.13), shell, 0.03, parent=g)
        cyl(0.19, 0.05, (0, 0.04, 0.28), plastic("#8D9396", 0.25), parent=g, bevel=0.02)
        box((0.36, 0.02, 0.1), (0, -0.25, 0.12), plastic("#15181A", 0.2), 0.004, rot=(-12, 0, 0), parent=g)
        box((0.12, 0.012, 0.045), (-0.08, -0.263, 0.12), glow("#59F0C0", 2.4), 0.002, rot=(-12, 0, 0), parent=g)
    else:  # 분석기
        box((0.62, 0.5, 0.5), (0, 0, 0.25), shell, 0.02, parent=g)
        card(0.36, 0.22, (-0.08, -0.252, 0.33), screen(str(lab_monitor_wave()), 1.8), parent=g)
        for i in range(4):
            cyl(0.016, 0.02, (0.2, -0.255, 0.42 - i * 0.055), plastic("#26292C"), rot=(90, 0, 0), parent=g, seg=20)
        box((0.5, 0.01, 0.06), (0, -0.25, 0.09), plastic("#26292C"), 0.004, parent=g)
    return g


def cabinet(open_=0, empty=False):
    g = group("glasscase", (0.9, L - 0.24, 0))
    frame_ = paint("#AEB4B4", 0.35, 0.3)
    w = 2.6
    for x in (-w / 2, 0, w / 2):
        box((0.04, 0.44, 1.95), (x, 0, 0.98), frame_, 0.004, parent=g)
    for z in (0.03, 0.62, 1.05, 1.48, 1.94):
        box((w, 0.44, 0.025), (0, 0, z), frame_, 0.003, parent=g)
    box((w, 0.01, 1.95), (0, 0.21, 0.98), frame_, 0, parent=g)
    if not empty:
        rng = random.Random(3)
        for z in (0.07, 0.635, 1.065, 1.495):
            for i in range(15):
                x = -w / 2 + 0.14 + i * 0.165
                if abs(x) < 0.05 or rng.random() < 0.15:
                    continue
                r = rng.uniform(0.032, 0.055)
                h = rng.uniform(0.12, 0.27)
                c = rng.choice(("#5A2E12", "#5A2E12", "#D9DCD8", "#2B4B6B", "#B08B2E", "#6D7E72"))
                cyl(r, h, (x, rng.uniform(-0.08, 0.05), z + h / 2), plastic(c, 0.12), parent=g, seg=22, bevel=0.01)
                cyl(r * 0.55, 0.035, (x, 0, z + h + 0.012), plastic("#17191B"), parent=g, seg=18) if rng.random() < 0 else None
    for s in (-1, 1):
        h = group("glassdoor", (s * w / 2, -0.225, 0), (0, 0, s * open_), g)
        card(w / 2 - 0.05, 1.86, (-s * w / 4, 0, 0.99), glass(), parent=h)
        for x in (-s * 0.03, -s * (w / 2 - 0.03)):
            box((0.05, 0.02, 1.92), (x, 0, 0.98), frame_, 0.003, parent=h)
        box((w / 2, 0.02, 0.05), (-s * w / 4, 0, 1.93), frame_, 0.003, parent=h)
        box((w / 2, 0.02, 0.05), (-s * w / 4, 0, 0.05), frame_, 0.003, parent=h)
    lamp = area((2.4, 0.1), (0, -0.05, 1.9), (0, 0, 0), 9, "#DDF1FF", parent=g)
    return g


def suit(loc, turn=0, name="suit", hang=True):
    """보호복. 빈 옷이라 얼굴 자리는 검은 창이다."""
    yellow = paint("#C9A21C", 0.4, 0.15, 0.1, 0, 0.3)
    g = figure(loc, turn, 1.86, name=name, bare=yellow)
    for ob in g.children:
        if ob.name.startswith(("head", "hand")):
            hide(ob)
    ball(0.17, (0, 0.0, 1.76), yellow, (0.9, 0.95, 1.15), parent=g)
    ball(0.13, (0, -0.075, 1.78), plastic("#06080A", 0.05), (0.92, 0.8, 0.85), parent=g)
    for s in (-1, 1):
        ball(0.055, (s * 0.25, -0.06, 0.78), plastic("#15181A", 0.5), (0.8, 1, 1.7), parent=g)
        ball(0.08, (s * 0.105, -0.05, 0.05), plastic("#15181A", 0.5), (0.8, 1.7, 0.75), parent=g)
    if hang:
        tube([(0, 0.02, 1.95), (0, 0.02, 2.05), (0, 0.16, 2.08)], 0.008, metal(), g)
    return g


def build():
    scene = reset()
    ambient((0.08, 0.12, 0.17), 0.06)
    room(W, L, H, tiles("#A9B2B4", "#9EA8AB", 0.6, 0.1, 0.002, 0.35), wall("#BAC5C8", None, stain=0.25), None)
    at = ceiling_grid(W, L, H, paint("#B4B8B8", 0.9, 0.5, 0.2), paint("#8D9294", 0.4), skip={(3, 3), (10, 3), (3, 8), (10, 8), (6, 6)})
    box((W + 1, L + 1, 0.1), (0, L / 2, H + 0.5), concrete("#1E1F1F"), 0)
    for i, j in ((3, 3), (10, 3), (3, 8), (10, 8), (6, 6)):
        panel_light(at(i, j), 62, "#D9EEFF", on=(i, j) in ((3, 8), (6, 6)))
    skirting(W, L, paint("#2A3034", 0.35), 0.1)
    bench(-0.9, 3.7, 3.3, "bench0")
    bench(-2.55, L - 0.45, 3.0, "bench1")
    microscope((-1.9, 3.75, TOP), 25)
    machine((-0.5, 3.8, TOP), 12, 0)
    machine((-3.3, L - 0.42, TOP), 0, 1, "analyzer")
    machine((-2.4, L - 0.42, TOP), 0, 0, "spinner")
    monitor((-1.45, L - 0.4, TOP), 14, lab_monitor_wave(), strength=2.2)
    keyboard((-1.45, L - 0.7, TOP), 6)
    rack = group("rack", (0.3, 3.62, TOP))
    for i, c in enumerate(("#3FA7D6", "#B8362E", "#D9A02B", "#4C9A5B")):
        flask((-0.21 + i * 0.14, (i % 2) * 0.09, 0), c, 0.052, rack)
    box((0.3, 0.09, 0.012), (-1.25, 3.55, TOP + 0.09), plastic("#D8DAD6"), 0.003, name="tubes")
    for i in range(6):
        cyl(0.009, 0.11, (-1.37 + i * 0.048, 3.55, TOP + 0.08), glass("#E8F6FF"), seg=14)
        cyl(0.008, 0.045, (-1.37 + i * 0.048, 3.55, TOP + 0.05), plastic("#7B1D18", 0.1), seg=14)
    papers((-0.95, 3.45, TOP), 4, 7, 20)
    # 늘어진 전선.
    black = plastic("#0D0E0F", 0.45)
    tube([(-0.3, 4.05, TOP + 0.05), (-0.1, 4.2, 0.6), (0.4, 4.35, 0.03), (1.5, 4.9, 0.012), (2.2, 6.0, 0.012), (2.55, 7.35, 0.25)], 0.011, black)
    tube([(-2.0, 4.05, TOP), (-2.2, 4.25, 0.5), (-2.5, 4.8, 0.012), (-2.3, 5.9, 0.012), (-2.6, 6.5, 0.02)], 0.009, black)
    stool((-1.7, 2.85, 0))
    stool((-0.35, 2.75, 0))
    stool((0.75, 3.05, 0))
    cabinet()
    # 보호복 걸이.
    box((0.04, 1.5, 0.08), (-W / 2 + 0.03, 4.75, 2.08), metal("#7E8386"), 0.006)
    suit((-W / 2 + 0.3, 4.35, 0.02), 90, "suit0")
    suit((-W / 2 + 0.3, 5.15, 0.02), 90, "suit1")

    def haz(d, im):
        d.rectangle((0, 0, 500, 500), fill="#D9B21C")
        d.polygon([(250, 60), (460, 430), (40, 430)], outline="#15130A", width=26)
        d.rectangle((235, 180, 265, 320), fill="#15130A")
        d.ellipse((232, 345, 268, 381), fill="#15130A")
    sign(0.5, 0.5, (3.0, L, 1.75), picture("haz", 500, 500, haz), depth=0.008, name="hazard")
    door((3.65, L, 0), label=("303", "제1 실험실"), color="#7F8E92", lit="#31453F")
    camera((3.9, 0.3, 2.65), (-0.75, 4.9, 0.72), 19)
    setup(haze=0.006, exposure=0.7, haze_color=(0.8, 0.92, 1.0))
    return scene


def gurney(loc, turn=0, occupied=True):
    g = group("gurney", loc, (0, 0, turn))
    steel = metal("#A4A9AB", 0.25)
    box((0.68, 1.95, 0.05), (0, 0, 0.72), steel, 0.02, parent=g)
    for x in (-0.28, 0.28):
        for y in (-0.8, 0.8):
            cyl(0.015, 0.68, (x, y, 0.38), steel, parent=g, seg=14)
            cyl(0.06, 0.03, (x, y, 0.06), plastic("#111"+"315"), rot=(0, 90, 0), parent=g, seg=20)
    top = box((0.62, 1.9, 0.09), (loc[0], loc[1], 0.79), plastic("#33463F"), 0.03, rot=(0, 0, turn), name="pad")
    shapes = [top]
    a = math.radians(turn)
    put = lambda x, y, z: (loc[0] + x * math.cos(a) - y * math.sin(a), loc[1] + x * math.sin(a) + y * math.cos(a), z)
    if occupied:
        for x, y, z, sx, sy, sz in ((0, 0.72, 0.94, 0.1, 0.13, 0.11), (0, 0.3, 0.93, 0.21, 0.3, 0.12), (0, -0.05, 0.92, 0.18, 0.22, 0.1), (-0.09, -0.48, 0.9, 0.075, 0.4, 0.075), (0.09, -0.48, 0.9, 0.075, 0.4, 0.075), (-0.09, -0.86, 0.95, 0.05, 0.05, 0.12), (0.09, -0.86, 0.95, 0.05, 0.05, 0.12)):
            shapes.append(ball(1, put(x, y, z), plastic("#777777"), (sx, sy, sz), rot=(0, 0, turn)))
    cloth_over(None, (loc[0], loc[1], 1.12), (1.25, 2.3), fabric("#C9CDCB"), frames=70, colliders=shapes, turn=turn)
    return g


VARIANTS = {
    "doll": lambda: doll((0.35, 3.35, TOP), 30, scale=1.4),
    "suit-gone": lambda: hide(find("suit1")),
    "suit-walk": lambda: (hide(find("suit1")), suit((1.75, 4.6, 0), 25, "walk", False)),
    "suits-turn": lambda: (turn("suit0", 180), turn("suit1", 180)),
    "case-open": lambda: (hide(find("glasscase")), cabinet(100)),
    "case-empty": lambda: (hide(find("glasscase")), cabinet(empty=True)),
    "flask-glow": lambda: (hide(find("rack")), [flask((0.09 + i * 0.14, 3.62 + (i % 2) * 0.09, TOP), "#59FF8A", 0.052, lit=True) for i in range(4)], point((0.3, 3.6, TOP + 0.3), 16, "#59FF8A", 0.08)),
    "gurney": lambda: gurney((2.0, 4.4, 0), 24),
    "stools-gone": lambda: [hide(find(n)) for n in ("stool", "stool.001", "stool.002")],
    "stools-line": lambda: [setattr(find(n), "location", (1.6, 2.6 + i * 0.75, 0)) for i, n in enumerate(("stool", "stool.001", "stool.002"))],
    "monitor-eye": lambda: eye_screens(),
    "machine-gone": lambda: (hide(find("machine")), hide(find("microscope"))),
    "door-open": lambda: (hide(find("door")), door((3.65, L, 0), label=("303", "제1 실험실"), color="#7F8E92", open_=60)),
    "lights-out": lambda: ([hide(find(f"panel.00{i}")) for i in (2, 4)], gloom(W, L, H, 1.5)),
    "technician": lambda: figure((-0.9, 4.75, 0), 0, 2.0, tilt=-12),
    "hazard-text": lambda: (hide(find("hazard")), stay_sign()),
    "ceiling-gap": lambda: ceiling_hand(),
    "flicker": lambda: hide(find("panel.004")),
}


def eye_screens():
    def draw(d, im):
        d.rectangle((0, 0, 800, 500), fill="#1A0403")
        d.ellipse((90, 60, 710, 440), fill="#E8DDD2")
        d.ellipse((250, 80, 550, 420), fill="#5B1712")
        d.ellipse((330, 170, 470, 330), fill="#050101")
        d.ellipse((360, 190, 395, 225), fill="#F5F0EA")
    m = screen(str(picture("eye", 800, 500, draw, blur=2)), 2.6)
    find(find("monitor")["face"]).data.materials[0] = m
    for ob in everything(find("analyzer")):
        if ob.name.startswith("card"):
            ob.data.materials[0] = m


def stay_sign():
    def draw(d, im):
        d.rectangle((0, 0, 500, 500), fill="#A3150F")
        d.text((250, 180), "나가지", font=font(130, "ExtraBold"), fill="#FFF", anchor="mm")
        d.text((250, 330), "마시오", font=font(130, "ExtraBold"), fill="#FFF", anchor="mm")
    sign(0.5, 0.5, (3.0, L, 1.75), picture("stay", 500, 500, draw), depth=0.008)


def ceiling_hand():
    """천장에 거꾸로 선 사람."""
    f = figure((1.3, 4.9, H - 0.01), 25, 1.75)
    f.rotation_euler = (math.pi, 0, math.radians(200))
