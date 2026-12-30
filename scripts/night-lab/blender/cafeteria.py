"""CAM 04 식당. 자판기 두 대의 불빛이 거의 전부다."""
from kit import *
from props import *

W, L, H = 9.2, 8.4, 2.95


def vending(x, y, turn, name, front="#B3261E", on=True, gone=False):
    g = group(name, (x, y, 0), (0, 0, turn))
    shell = paint(front, 0.3, 0.3)
    box((0.98, 0.78, 1.86), (0, 0.0, 0.95), shell, 0.015, parent=g)
    glow_mat = glow("#FFE7B5", 0.2) if on else plastic("#15130F", 0.3)
    box((0.7, 0.02, 1.16), (-0.08, -0.392, 1.17), glow_mat, 0.002, parent=g)
    colors = ["#C4302B", "#2F7D4F", "#2B5FA8", "#D9A02B", "#6B3E8C", "#D8D8D2", "#C96A2A"]
    rng = random.Random(x * 7)
    for r in range(4):
        z = 0.68 + r * 0.28
        box((0.68, 0.1, 0.012), (-0.08, -0.42, z), metal("#8D9296"), 0.002, parent=g)
        for c in range(8):
            if gone or rng.random() < 0.1:
                continue
            cyl(0.031, 0.16, (-0.37 + c * 0.082, -0.43, z + 0.09), plastic(colors[(r * 3 + c // 2) % 7], 0.25), parent=g, seg=18)
    card(0.72, 1.18, (-0.08, -0.475, 1.17), glass(dirty=0.03), parent=g)
    for sx, sz, cx, cz in ((0.76, 0.05, -0.08, 1.78), (0.76, 0.05, -0.08, 0.57), (0.04, 1.2, -0.45, 1.17), (0.04, 1.2, 0.29, 1.17)):
        box((sx, 0.11, sz), (cx, -0.435, cz), shell, 0.004, parent=g)
    box((0.17, 0.05, 0.5), (0.39, -0.4, 1.2), plastic("#141618", 0.3), 0.006, parent=g)
    for i in range(6):
        box((0.045, 0.02, 0.03), (0.36 + i % 2 * 0.06, -0.43, 1.3 - i // 2 * 0.05), glow("#7FF0B8", 1.5) if on else plastic("#333"+"333"), 0.003, parent=g)
    box((0.6, 0.02, 0.18), (-0.08, -0.395, 0.32), plastic("#0B0C0D", 0.25), 0.006, parent=g)
    if on:
        lamp = area((0.66, 1.1), (-0.08, -0.5, 1.17), (-0.08, -5, 0.6), 36, "#FFE3AE", 150, parent=g, name="vendlight")
        lamp.rotation_euler = (D(80), 0, 0)
    return g


def menu(lines=None):
    lines = lines or [("월", "콩나물국밥"), ("화", "제육볶음"), ("수", "카레라이스"), ("목", "생선구이"), ("금", "비빔밥")]

    def draw(d, im):
        d.rectangle((0, 0, 1100, 620), fill="#17211C")
        d.text((60, 74), "이번 주 식단", font=font(70), fill="#F0E7C8", anchor="lm")
        d.line((60, 128, 1040, 128), fill="#7D8A7C", width=4)
        for i, (a, b) in enumerate(lines):
            d.text((70, 190 + i * 84), a, font=font(54), fill="#E6AD59", anchor="lm")
            d.text((190, 190 + i * 84), b, font=font(54, "Medium"), fill="#E6EAE2", anchor="lm")
    path = picture(f"menu-{lines[0][1]}", 1100, 620, draw)
    g = sign(1.95, 1.1, (-0.4, L, 2.1), path, name="menu", rough=0.5)
    card(1.93, 1.08, (0, -0.024, 0), screen(str(path), 0.55), parent=g)
    return g


TABLES = [(-2.3, 2.9), (0.3, 2.9), (-2.3, 5.1), (0.3, 5.1)]


def table(i):
    x, y = TABLES[i]
    g = group(f"table{i}", (x, y, 0))
    box((1.7, 0.78, 0.035), (0, 0, 0.72), paint("#D8D3C4", 0.22, 0.25, 0, 0.0, 0.3), 0.01, parent=g)
    box((1.72, 0.8, 0.015), (0, 0, 0.7), metal("#8D9296"), 0.004, parent=g)
    for s in (-0.68, 0.68):
        box((0.06, 0.06, 0.7), (s, 0, 0.35), metal("#6A6F72"), 0.008, parent=g)
        box((0.06, 0.62, 0.03), (s, 0, 0.015), metal("#6A6F72"), 0.008, parent=g)
    for k in range(4):
        side_chair((x - 0.42 + k % 2 * 0.84, y + (0.62 if k > 1 else -0.62), 0), (0 if k > 1 else 180) + (k * 37 + i * 23) % 19 - 9 + 180 * 0, ("#B5562E", "#8C8F3E")[(i + k) % 2], name=f"seat{i}{k}")
    return g


def place(loc, turn=0, name="tray"):
    g = group(name, loc, (0, 0, turn))
    steel = metal("#A9AEB0", 0.22, brushed=False)
    box((0.4, 0.29, 0.008), (0, 0, 0.006), steel, 0.004, parent=g)
    for x, y, r in ((-0.11, -0.06, 0.065), (0.1, -0.06, 0.06), (-0.12, 0.08, 0.045), (0, 0.08, 0.045), (0.12, 0.08, 0.045)):
        lathe([(r * 0.6, 0.004), (r, 0.03), (r + 0.005, 0.03), (r * 0.65, 0.0)], (x, y, 0.012), steel, parent=g, seg=28)
    box((0.012, 0.2, 0.003), (0.225, 0, 0.004), steel, 0.001, parent=g)
    return g


def fridge(open_=0):
    g = group("fridge", (3.75, L - 0.42, 0))
    steel = metal("#A4A9AB", 0.28)
    box((1.2, 0.02, 1.95), (0, 0.36, 1.0), steel, 0.004, parent=g)
    for x in (-0.6, 0.6):
        box((0.03, 0.74, 1.95), (x, 0, 1.0), steel, 0.006, parent=g)
    for z in (0.04, 1.96):
        box((1.22, 0.74, 0.06), (0, 0, z), steel, 0.006, parent=g)
    if open_:
        for z in (0.6, 1.05, 1.5):
            box((1.14, 0.6, 0.012), (0, 0.02, z), metal("#C9CED0"), 0.002, parent=g)
        point((0, -0.1, 1.8), 26, "#BFE6FF", 0.1, parent=g)
        for i in range(5):
            cyl(0.07, 0.2, (-0.4 + i * 0.2, 0.05, 1.16), plastic(("#6A1512", "#C9C4B6")[i % 2], 0.3), parent=g)
    for s in (-1, 1):
        h = group("leaf", (s * 0.6, -0.38, 0), (0, 0, s * open_), g)
        box((0.59, 0.05, 1.86), (-s * 0.3, 0, 1.0), steel, 0.01, parent=h)
        tube([(-s * 0.53, -0.03, 0.8), (-s * 0.53, -0.07, 0.83), (-s * 0.53, -0.07, 1.27), (-s * 0.53, -0.03, 1.3)], 0.012, metal("#C9CED0"), h)
    return g


def build():
    scene = reset()
    ambient((0.12, 0.09, 0.06), 0.05)
    shell = room(W, L, H, tiles("#B9B29C", "#5B6B60", 0.4, 0.12, 0.004, 0.5, checker=True), wall("#C2B797", "#6D7C68", 1.05, "#4A5445", 0.45), None)
    at = ceiling_grid(W, L, H, paint("#B0ADA2", 0.9, 0.5, 0.2), paint("#87857D", 0.4), skip={(3, 5), (10, 5), (3, 10), (10, 10)})
    box((W + 1, L + 1, 0.1), (0, L / 2, H + 0.5), concrete("#1E1F1F"), 0)
    for i, j in ((3, 5), (10, 5), (3, 10), (10, 10)):
        panel_light(at(i, j), 120, "#FFE9C8", on=(i, j) == (10, 10))
    skirting(W, L, paint("#2A2D28", 0.35), 0.1)
    vending(-4.18, 3.6, 90, "vend0")
    vending(-4.18, 4.75, 90, "vend1", "#1F4F7A")
    for i in range(4):
        table(i)
    # 배식대.
    g = group("counter", (0.1, L - 1.15, 0))
    steel = metal("#A4A9AB", 0.26)
    box((4.6, 0.75, 0.86), (0, 0, 0.45), steel, 0.008, parent=g)
    box((4.7, 0.95, 0.03), (0, -0.05, 0.9), steel, 0.006, parent=g)
    for i in range(4):
        x = -1.65 + i * 1.1
        box((0.9, 0.55, 0.02), (x, 0.03, 0.918), plastic("#0B0C0D", 0.25), 0.004, parent=g)
        box((0.84, 0.5, 0.02), (x, 0.03, 0.925), metal("#8D9296", 0.18), 0.02, parent=g)
        tube([(x - 0.08, 0.03, 0.94), (x - 0.06, 0.03, 0.97), (x + 0.06, 0.03, 0.97), (x + 0.08, 0.03, 0.94)], 0.008, steel, g)
    for x in (-2.2, 0, 2.2):
        cyl(0.014, 0.42, (x, -0.25, 1.12), steel, parent=g)
    shield = card(4.5, 0.36, (0, -0.32, 1.22), glass(), rot=(66, 0, 0), parent=g)
    box((4.55, 0.3, 0.02), (0, -0.16, 1.34), steel, 0.004, parent=g)
    for i in range(3):
        for k in range(8):
            box((0.4, 0.29, 0.006), (2.0, -0.3 + 0 * i, 0.925 + k * 0.012), steel, 0.003, rot=(0, 0, (k * 7) % 5), parent=g) if i == 0 else None
    for k in range(9):
        cyl(0.036, 0.1, (-2.05 + k % 3 * 0.09, -0.36 + k // 3 * 0.09, 0.97), metal("#B9BEC0", 0.2), parent=g, seg=24)
    menu()
    fridge()
    place((-2.55, 2.75, 0.74), 4)
    place((0.05, 5.2, 0.74), 176, "tray.b")
    mug((0.62, 2.85, 0.74), "#D8D3C4")
    # 쓰레기통과 물통.
    box((0.5, 0.4, 0.95), (-4.2, 6.3, 0.48), paint("#4F5B55", 0.4, 0.4), 0.02, rot=(0, 0, 90), name="bin")
    box((0.3, 0.02, 0.16), (-3.99, 6.3, 0.76), plastic("#050505"), 0.004, rot=(0, 0, -90))
    door((-3.55, L, 0), label=("B", "주방"), color="#7C7F6B", w=0.9)
    camera((4.25, 0.3, 2.7), (-0.75, 5.0, 0.55), 19)
    setup(haze=0.008, exposure=1.15, haze_color=(1.0, 0.93, 0.8))
    return scene


def stacked():
    n = 0
    for i in range(4):
        for k in range(4):
            c = find(f"seat{i}{k}")
            x, y = TABLES[i]
            if i == 1:
                c.location = (x - 0.45 + k * 0.3, y, 0.74 + k * 0.0)
                c.rotation_euler = (0, 0, D(90))
                c.location = (x + (k % 2 - 0.5) * 0.7, y, 0.74 + k // 2 * 0.86)


def all_face():
    for i in range(4):
        for k in range(4):
            c = find(f"seat{i}{k}")
            d = Vector((4.25, 0.3)) - Vector(c.location[:2])
            c.rotation_euler.z = math.atan2(d.x, -d.y)


VARIANTS = {
    "stacked": stacked,
    "seats-face": all_face,
    "seats-gone": lambda: [hide(find(f"seat{i}{k}")) for i in range(4) for k in range(4)],
    "vend-off": lambda: (hide(find("vend0")), hide(find("vend1")), vending(-4.18, 3.6, 90, "off0", on=False), vending(-4.18, 4.75, 90, "off1", "#1F4F7A", on=False)),
    "vend-empty": lambda: (hide(find("vend0")), hide(find("vend1")), vending(-4.18, 3.6, 90, "e0", gone=True), vending(-4.18, 4.75, 90, "e1", "#1F4F7A", gone=True)),
    "fridge-open": lambda: (hide(find("fridge")), fridge(105)),
    "menu-you": lambda: (hide(find("menu")), menu([("월", "너"), ("화", "너"), ("수", "너"), ("목", "너"), ("금", "너")])),
    "table-gone": lambda: [hide(find(n)) for n in ("table1", "seat10", "seat11", "seat12", "seat13", "mug")],
    "trays": lambda: [place((x + dx, y + dy, 0.74), 0 if dy < 0 else 180, "extra") for x, y in TABLES for dx in (-0.42, 0.42) for dy in (-0.2, 0.2)],
    "server": lambda: figure((0.5, L - 0.5, 0), 0, 2.05),
    "diner": lambda: figure((0.72, 3.5, -0.52), 0, 1.9, pose="sit"),
    "kitchen-open": lambda: (hide(find("door")), door((-3.55, L, 0), label=("B", "주방"), color="#7C7F6B", w=0.9, open_=70)),
    "doll": lambda: doll((0.3, 2.95, 0.74), 40, scale=1.4),
    "table-hang": lambda: (setattr(find("table1"), "rotation_euler", (math.pi, 0, 0)), setattr(find("table1"), "location", (0.3, 2.9, H - 0.02))),
    "lights-out": lambda: (hide(find("panel.003")), gloom(W, L, H, 1.2)),
    "flicker": lambda: hide(find("panel.003")),
}
