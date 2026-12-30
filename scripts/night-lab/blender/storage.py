"""CAM 07 지하 창고. 갓 없는 전구 하나."""
from kit import *
from props import *

W, L, H = 7.6, 7.6, 2.9


def shelf(x, y, turn, w, name, seed, full=True):
    g = group(name, (x, y, 0), (0, 0, turn))
    steel = metal("#6E7475", 0.42, worn=0.6)
    for a in (-w / 2, w / 2):
        for b in (-0.22, 0.22):
            box((0.035, 0.035, 2.2), (a, b, 1.1), steel, 0.003, parent=g)
    rng = random.Random(seed)
    for z in (0.12, 0.68, 1.24, 1.8):
        box((w, 0.48, 0.025), (0, 0, z), steel, 0.003, parent=g)
        x_ = -w / 2 + 0.06
        while full and x_ < w / 2 - 0.25:
            bw = rng.uniform(0.24, 0.46)
            if x_ + bw > w / 2 - 0.04:
                break
            bh = rng.uniform(0.16, 0.42)
            kind = rng.random()
            c = (x_ + bw / 2, rng.uniform(-0.03, 0.03), z + 0.013 + bh / 2)
            if kind < 0.68:
                box((bw - 0.02, 0.36, bh), c, paint(rng.choice(("#9A7748", "#8B6B42", "#A58253", "#77603F")), 0.85, 0.35, 0.05), 0.004, rot=(0, 0, rng.uniform(-5, 5)), parent=g)
                box((bw - 0.015, 0.05, 0.002), (c[0], c[1], z + 0.014 + bh), plastic("#B99C6A", 0.3), 0, parent=g)
            elif kind < 0.86:
                cyl(min(bw, 0.3) / 2, bh, c, metal(rng.choice(("#7B8487", "#8A4A32", "#49606E")), 0.4, brushed=False), parent=g)
            x_ += bw + rng.uniform(0.01, 0.12)
    return g


def ladder(loc, turn=0, lean=14):
    g = group("ladder", loc, (lean, 0, turn))
    alu = metal("#A9AEB0", 0.32)
    for x in (-0.22, 0.22):
        box((0.03, 0.07, 2.5), (x, 0, 1.25), alu, 0.006, parent=g)
    for i in range(8):
        cyl(0.016, 0.44, (0, 0, 0.25 + i * 0.3), alu, rot=(0, 90, 0), parent=g, seg=14)
    return g


def covered(height=1.35, loc=(0.35, 5.4), spread=1.0):
    """천을 덮은 물건. 속에는 의자와 상자가 있다."""
    x, y = loc
    solids = [box((0.62 * spread, 0.55 * spread, height * 0.55), (x, y, height * 0.275), plastic("#444444"), 0.05), ball(0.16, (x, y + 0.02, height - 0.15), plastic("#444444"), (1, 1, 1.05)), box((0.5, 0.26, height * 0.35), (x, y + 0.03, height * 0.66), plastic("#444444"), 0.09)]
    ground = box((4, 4, 0.02), (x, y, -0.012), None, 0)
    ob = cloth_over(None, (x, y, height + 0.12), (2.0 + height * 0.6,) * 2, fabric("#BDB8AA"), frames=90, colliders=[*solids, ground])
    ob.name = "sheet"
    ground.hide_render = True
    for s in solids:
        s.name = "under"
    return ob


SHEET = {}


def build(cover=1.35):
    scene = reset()
    ambient((0.1, 0.08, 0.06), 0.045)
    room(W, L, H, concrete("#6B665C", 0.72, 0.8), wall("#8A8272", None, stain=0.9), concrete("#5B574E", 0.85, 0.5))
    if cover:
        covered(cover)
    for i in range(3):
        box((0.12, L, 0.22), (-2.4 + i * 2.4, L / 2, H - 0.11), wood("#4A3826", "#2A1F15", 0.8, axis="y"), 0.01)
    shelf(-W / 2 + 0.3, 2.9, 90, 2.4, "shelf0", 2)
    shelf(-W / 2 + 0.3, 5.5, 90, 2.4, "shelf1", 5)
    shelf(-1.9, L - 0.3, 0, 2.3, "shelf2", 8)
    shelf(2.6, L - 0.3, 0, 2.0, "shelf3", 11)
    bulb = group("bulb", (0.2, 3.9, 2.2))
    tube([(0, 0, 0.06), (0.01, 0, 0.35), (0, 0, 0.7)], 0.006, plastic("#111315"), bulb)
    cyl(0.022, 0.07, (0, 0, 0.07), plastic("#17191B"), parent=bulb)
    ball(0.045, (0, 0, 0), glow("#FFC98A", 60), (1, 1, 1.15), parent=bulb)
    point((0.2, 3.9, 2.12), 190, "#FFD8AC", 0.045, name="bulblight")
    mannequin((-1.55, 5.7, 0), 160, name="mannequin0")
    mannequin((-0.95, 6.35, 0), 195, "#B9AE9A", name="mannequin1", head=False)
    ladder((1.45, L - 0.72, 0), 0)
    cart = group("cart", (2.5, 4.4, 0), (0, 0, 20))
    blue = paint("#2F5673", 0.4, 0.5)
    box((0.7, 1.1, 0.05), (0, 0, 0.22), blue, 0.01, parent=cart)
    for x in (-0.28, 0.28):
        for y in (-0.42, 0.42):
            cyl(0.08, 0.04, (x, y, 0.08), plastic("#111315"), rot=(0, 90, 0), parent=cart, seg=24)
    tube([(-0.3, 0.52, 0.22), (-0.3, 0.6, 0.98), (0.3, 0.6, 0.98), (0.3, 0.52, 0.22)], 0.018, metal(), cart, bend=False)
    for i, (w, h, z, r) in enumerate(((0.55, 0.36, 0.43, 4), (0.45, 0.3, 0.76, -9))):
        box((w, 0.5, h), (0, 0.05, z), paint("#94734A", 0.85, 0.35), 0.005, rot=(0, 0, r), parent=cart)
    # 말아 둔 카펫과 낡은 틀.
    for i in range(3):
        cyl(0.09, 1.9, (3.45, 6.0 + i * 0.2, 0.95), fabric(("#5A2A24", "#3B4A3E", "#6B5A3C")[i]), rot=(0, 5, 0), name="roll")
    box((0.6, 0.5, 0.42), (-2.3, 1.75, 0.21), paint("#8B6B42", 0.85, 0.35), 0.005, rot=(0, 0, 14), name="crate")
    box((0.42, 0.4, 0.3), (-2.25, 1.75, 0.57), paint("#A58253", 0.85, 0.35), 0.005, rot=(0, 0, -8), name="crate")
    camera((3.35, 0.3, 2.62), (-0.7, 5.1, 0.72), 18.5)
    setup(haze=0.014, exposure=0.75, haze_color=(1.0, 0.88, 0.7))
    return scene


def heads():
    for i in range(7):
        g = group("skull", (-2.75 + i * 0.05, 2.7 + i * 0.52, 0.03), (0, 0, 55))
        m = plastic("#CFC5B2", 0.3)
        ball(0.105, (0, -0.012, 0.12), m, (0.86, 0.98, 1.24), parent=g)
        cyl(0.05, 0.1, (0, 0, 0), m, parent=g)


VARIANTS = {
    "mannequin-turn": lambda: turn("mannequin0", -130),
    "mannequin-near": lambda: (move("mannequin0", (1.35, 2.9, 0), -138)),
    "mannequin-gone": lambda: hide(find("mannequin1")),
    "mannequins": lambda: [mannequin((x, y, 0), a, name="more") for x, y, a in ((0.95, 6.2, 10), (1.6, 5.6, 25), (-0.3, 4.6, 30), (-1.9, 4.5, 35), (0.6, 4.3, 25))],
    "mannequin-point": lambda: (hide(find("mannequin0")), mannequin((-1.45, 5.4, 0), 72, pose="reach", name="pointing")),
    "sheet-gone": lambda: [hide(ob) for ob in bpy.data.objects if ob.name.startswith(("sheet", "under"))],
    "ladder-gone": lambda: hide(find("ladder")),
    "ladder-mid": lambda: (hide(find("ladder")), ladder((0.55, 3.6, 0), 30, 0)),
    "cart-tipped": lambda: tip("cart", (0, 90, 40), 0.36),
    "shelf-empty": lambda: (hide(find("shelf1")), hide(find("shelf0")), shelf(-W / 2 + 0.3, 5.5, 90, 2.4, "bare", 5, False), shelf(-W / 2 + 0.3, 2.9, 90, 2.4, "bare", 5, False)),
    "heads": heads,
    "light-out": lambda: (hide(find("bulb")), hide(find("bulblight")), gloom(W, L, H, 2.0)),
    "red-light": lambda: (setattr(find("bulblight").data, "color", rgb("#FF2415")),),
    "lurker": lambda: figure((2.0, 6.15, 0), 12, 2.1, tilt=8),
    "door": lambda: door((0.55, L, 0), color="#6B2420", window=False, name="newdoor"),
    "doll": lambda: doll((2.5, 4.38, 0.93), 20, scale=1.5),
}


def sheet_tall():
    build(1.95)


REBUILD = {"sheet-tall": sheet_tall}
