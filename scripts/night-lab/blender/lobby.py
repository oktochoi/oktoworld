"""CAM 01 로비. 문 닫은 연구소의 밤. 켜진 등은 셋뿐이고 유리문 밖에는 가로등이 하나 있다."""
from kit import *
from props import *

W, L, H = 9.6, 8.6, 3.15


def directory(changed=None):
    rows = changed or [("4F", "연구동", "RESEARCH"), ("3F", "실험실", "LABORATORY"), ("2F", "사무실 · 식당", "OFFICE"), ("1F", "로비 · 경비실", "LOBBY"), ("B1", "주차장 · 창고", "PARKING")]

    def draw(d, im):
        d.rectangle((0, 0, 700, 900), fill="#16211F")
        d.text((50, 70), "층별 안내", font=font(58), fill="#E9EFE9", anchor="lm")
        d.text((50, 130), "FLOOR DIRECTORY", font=font(28, "Medium"), fill="#7FA99C", anchor="lm")
        d.line((50, 170, 650, 170), fill="#7FA99C", width=4)
        for i, (f, ko, en) in enumerate(rows):
            y = 250 + i * 130
            d.text((50, y), f, font=font(64), fill="#85E6BA", anchor="lm")
            d.text((190, y - 16), ko, font=font(44), fill="#E9EFE9", anchor="lm")
            d.text((190, y + 30), en, font=font(24, "Medium"), fill="#86958F", anchor="lm")

    return picture(f"directory-{hash(str(rows)) & 0xffff}", 700, 900, draw)


def elevator_display(label="1", arrow=""):
    def draw(d, im):
        d.rectangle((0, 0, 300, 160), fill="#0A0504")
        d.text((150, 82), f"{arrow}{label}", font=font(120), fill="#FF5A2A", anchor="mm")

    return picture(f"elev-{label}-{arrow}", 300, 160, draw)


def elevator(x, y, label="1", gap=0.0):
    g = group("elevator", (x, y, 0))
    steel = metal("#A3A7A8", 0.24, worn=0.3)
    dark = metal("#5C6062", 0.3)
    w, h = 1.3, 2.2
    for sx in (-w / 2 - 0.11, w / 2 + 0.11):
        box((0.22, 0.12, h + 0.24), (sx, -0.03, (h + 0.24) / 2), dark, 0.006, parent=g)
    box((w + 0.44, 0.12, 0.27), (0, -0.03, h + 0.135), dark, 0.006, parent=g)
    for s in (-1, 1):
        box((w / 2 - 0.004, 0.04, h), (s * (w / 4 + gap / 2), 0.0, h / 2), steel, 0.003, parent=g)
    if gap:
        card(gap + 0.02, h, (0, -0.006, h / 2), plastic("#000000", 1.0, 0.0), parent=g)
    box((w, 0.05, 0.02), (0, -0.05, 0.01), dark, 0.003, parent=g)
    box((0.6, 0.03, 0.22), (0, -0.095, h + 0.13), plastic("#0C0D0E", 0.2), 0.006, parent=g)
    card(0.38, 0.19, (0, -0.1115, h + 0.13), screen(str(elevator_display(label)), 3.0), parent=g, name="readout")
    box((0.12, 0.02, 0.26), (w / 2 + 0.46, 0.02, 1.12), steel, 0.005, parent=g)
    for z in (1.17, 1.07):
        cyl(0.026, 0.02, (w / 2 + 0.46, 0.005, z), glow("#FFB066", 2.2), rot=(90, 0, 0), parent=g)
    return g


def reception():
    """낮은 안쪽 책상과 높은 앞판. 돌로 된 윗판과 나무 살을 댄 앞면."""
    g = group("reception", (1.75, 5.0, 0), (0, 0, -68))
    slats = wood("#6B4A2E", "#3B2616", 0.4, axis="z")
    stone = paint("#C8C6BE", 0.16, 0.5, 0.0, dirt=0.3)
    base = paint("#2A2D2F", 0.4, 0.3)
    w = 3.3
    box((w, 0.1, 1.02), (0, -0.35, 0.51), base, 0.005, parent=g)
    n = 46
    for i in range(n):
        box((0.045, 0.03, 0.94), (-w / 2 + (i + 0.5) * w / n, -0.415, 0.54), slats, 0.005, parent=g)
    box((w + 0.12, 0.36, 0.05), (0, -0.33, 1.06), stone, 0.008, parent=g)
    box((w, 0.62, 0.035), (0, 0.02, 0.74), wood("#8A6A48", "#5F4630", 0.35), 0.006, parent=g)
    for x in (-w / 2, w / 2):
        box((0.05, 0.75, 1.04), (x, 0.0, 0.52), slats, 0.006, parent=g)
    box((w, 0.02, 0.05), (0, -0.4, 0.04), metal("#6F7476"), 0.003, parent=g)

    def logo(d, im):
        d.rectangle((0, 0, 900, 200), fill="#1B2624")
    # 앞판의 글자.
    brass = metal("#B7A06C", 0.3, brushed=False)
    text("해무연구소", 0.17, (-0.75, -0.445, 0.66), brass, parent=g, depth=0.006, weight="ExtraBold")
    text("HAEMU RESEARCH INSTITUTE", 0.062, (-0.75, -0.445, 0.5), brass, parent=g, depth=0.004, weight="SemiBold")
    return g


def bench(loc, turn=0, n=4, name="bench"):
    g = group(name, loc, (0, 0, turn))
    steel = metal("#7E8386", 0.3)
    seat = plastic("#33463F", 0.38)
    box((n * 0.56 + 0.1, 0.06, 0.05), (0, 0, 0.36), steel, 0.01, parent=g)
    for x in (-n * 0.28 + 0.2, n * 0.28 - 0.2):
        box((0.05, 0.05, 0.34), (x, 0, 0.18), steel, 0.006, parent=g)
        box((0.06, 0.55, 0.03), (x, 0, 0.015), steel, 0.01, parent=g)
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.56
        s = cushion((0.5, 0.46, 0.05), (x, -0.02, 0.42), seat, g)
        b = cushion((0.48, 0.045, 0.46), (x, 0.26, 0.68), seat, g, curve=0.05)
        b.rotation_euler = (D(-14), 0, 0)
    return g


def build():
    scene = reset()
    ambient((0.10, 0.14, 0.2), 0.05)
    shell = room(W, L, H, tiles("#8F8C82", "#7B786F", 0.6, 0.12, 0.004, 0.4), wall("#A9AFA6", None, stain=0.35), None)
    ceiling = ceiling_grid(W + 0.2, L, H, paint("#B4B6B0", 0.9, 0.5, 0.2), paint("#8D918E", 0.4), skip={(3, 4), (8, 4), (12, 4), (3, 10), (8, 10), (12, 10), (8, 7)}, missing={(5, 12)})
    box((W + 1, L + 1, 0.1), (0, L / 2, H + 0.6), concrete("#2A2A2A"), 0)
    skirting(W, L, paint("#23282A", 0.35), 0.12)
    # 켜진 등은 셋, 나머지는 꺼져 있다.
    lit = {(12, 10), (8, 10), (3, 4)}
    for i, j in ((3, 4), (8, 4), (12, 4), (3, 10), (8, 10), (12, 10), (8, 7)):
        panel_light(ceiling(i, j), 95 if (i, j) != (3, 4) else 55, "#F3E9D2", on=(i, j) in lit)

    # 왼쪽 벽: 유리 출입문과 밤.
    cut(shell["left"], (0.6, 3.3, 2.55), (-W / 2 - 0.1, 3.7, 1.275))
    alu = metal("#54595C", 0.35)
    x = -W / 2 - 0.05
    for y in (2.05, 3.7, 5.35):
        box((0.08, 0.07, 2.55), (x, y, 1.275), alu, 0.006)
    for z in (0.04, 2.1, 2.52):
        box((0.08, 3.3, 0.07), (x, 3.7, z), alu, 0.006)
    for y in (2.88, 4.52):
        card(1.58, 2.02, (x, y, 1.07), glass(), rot=(90, 0, 90), name="pane")
        tube([(x + 0.09, y + (0.62 if y < 3.7 else -0.62), 0.85), (x + 0.09, y + (0.62 if y < 3.7 else -0.62), 1.45)], 0.016, metal(), bend=False)
    card(3.2, 0.36, (x, 3.7, 2.31), glass(), rot=(90, 0, 90))
    outside = box((9, 14, 0.1), (-W / 2 - 4.8, 4, -0.08), concrete("#33363A", 0.6, wet=0.6), 0)
    card(26, 9, (-W / 2 - 9.4, 5, 3), glow("#0B1524", 0.35), rot=(90, 0, 90))
    pole = (-W / 2 - 5.2, 6.3)
    cyl(0.05, 4.2, (*pole, 2.1), metal("#3A3D40"))
    tube([(pole[0], pole[1], 4.15), (pole[0] + 0.3, pole[1], 4.4), (pole[0] + 0.9, pole[1], 4.4)], 0.035, metal("#3A3D40"))
    spot((pole[0] + 0.9, pole[1], 4.3), (pole[0] + 1.2, pole[1] - 0.5, 0), 900, "#FFC27A", 120, 0.8, 0.12)
    for i in range(5):
        tube([(-W / 2 - 3.4 - i * 0.5, 8.5 - i * 0.3, 0), (-W / 2 - 3.3 - i * 0.5, 8.4, 1.4 + i % 2 * 0.5)], 0.02, wood("#2A2119", "#15100B", 0.9))
    box((1.7, 2.7, 0.018), (-W / 2 + 1.15, 3.7, 0.009), fabric("#20262A"), 0.006, name="mat")

    # 뒷벽.
    elevator(-1.15, L)
    elevator(-3.2, L, "3")
    sign(0.95, 1.22, (0.62, L, 1.72), directory(), name="directory")
    brass = metal("#B7A06C", 0.3, brushed=False)
    text("해무연구소", 0.34, (2.55, L - 0.03, 1.72), brass, depth=0.02, weight="ExtraBold")
    text("HAEMU RESEARCH INSTITUTE", 0.115, (2.55, L - 0.03, 1.42), brass, depth=0.012, weight="SemiBold")
    wall_clock((2.55, L, 2.5), 0.05, 0.24, hands=False)

    def notice(d, im):
        d.rectangle((0, 0, 500, 700), fill="#D9D3BF")
        d.rectangle((0, 0, 500, 120), fill="#7C1E18")
        d.text((250, 62), "폐쇄 안내", font=font(66), fill="#F3EBDC", anchor="mm")
        for i, line in enumerate(["본 시설은 이달 말일부로", "운영을 종료합니다.", "", "야간에는 경비실 외", "출입을 금합니다."]):
            d.text((250, 210 + i * 62), line, font=font(38, "SemiBold"), fill="#26282B", anchor="mm")
    frame(0.5, 0.7, (4.1, L, 1.7), picture("notice", 500, 700, notice), color="#1E1E1F", name="notice")

    r = reception()
    M = r.matrix_basis
    at = lambda *p: tuple((M @ Vector(p)))

    def guard(d, im):
        d.rectangle((0, 0, 800, 500), fill="#071012")
        for i in range(6):
            a, b = i % 3 * 262 + 10, i // 3 * 240 + 12
            d.rectangle((a, b, a + 250, b + 225), fill="#12302B", outline="#2D6B5A", width=3)
            d.line((a, b + 190, a + 90, b + 110, a + 160, b + 110, a + 250, b + 200), fill="#2C7A66", width=4)

    monitor(at(0.75, 0.1, 0.757), 70, picture("desk", 800, 500, guard), name="monitor")
    keyboard(at(0.72, 0.3, 0.757), 112, name="keyboard")
    office_chair(at(0.25, 0.85, 0), 60, "#26343A", name="chair")
    book = group("book", at(-1.0, -0.33, 1.086), (0, 0, -8))
    for s in (-1, 1):
        card(0.2, 0.28, (s * 0.1, 0, 0.012), printed(str(page("guest"))), rot=(0, s * -5, 0), parent=book)
    box((0.42, 0.3, 0.008), (0, 0, 0.004), plastic("#381512", 0.5), 0.003, parent=book)
    tube([(0.14, -0.1, 0.03), (0.24, 0.06, 0.026)], 0.0045, plastic("#101318", 0.3), book, bend=False)
    bell = group("bell", at(-0.55, -0.33, 1.086))
    lathe([(0.05, 0), (0.05, 0.008), (0.044, 0.012), (0.042, 0.03), (0.026, 0.047), (0, 0.052)], (0, 0, 0), metal("#C2A25A", 0.18, brushed=False), parent=bell)
    ball(0.008, (0, 0, 0.056), metal(), parent=bell)
    lamp = group("lamp", at(1.3, 0.05, 0.757))
    cyl(0.07, 0.015, (0, 0, 0.008), plastic("#14202A", 0.3), parent=lamp)
    tube([(0, 0, 0.01), (0, 0.02, 0.24), (0.02, -0.06, 0.4)], 0.008, metal("#50565A"), lamp)
    lathe([(0.02, 0.06), (0.03, 0.055), (0.085, -0.03), (0.08, -0.03), (0.02, 0.05)], (0.02, -0.08, 0.38), plastic("#14202A", 0.3), rot=(16, 0, 0), parent=lamp)
    ball(0.024, (0.02, -0.08, 0.385), glow("#FFD79A", 30), parent=lamp)
    point(at(1.32, -0.03, 1.1), 6, "#FFCE8C", 0.03)

    plant((-4.15, 7.7, 0), 3, 1.85)
    plant((3.95, 7.9, 0), 8, 1.25)
    bench((-3.0, 1.85, 0), 90 + 78, 4)
    low = group("table", (-1.45, 2.2, 0), (0, 0, 12))
    box((1.05, 0.58, 0.035), (0, 0, 0.4), wood("#7D5E40", "#523A25", 0.3), 0.01, parent=low)
    for a in (-0.46, 0.46):
        for b in (-0.23, 0.23):
            cyl(0.018, 0.39, (a, b, 0.195), metal("#54595C"), parent=low, seg=16)
    papers((-1.65, 2.23, 0.418), 3, 4, 30, name="leaflets")
    mug((-1.15, 2.15, 0.418), "#7E2F27", turn=40)
    extinguisher((-0.12, L - 0.16, 0), turn=10)
    # 줄을 친 기둥 둘.
    for i, (px, py) in enumerate(((-1.7, 4.55), (-0.6, 3.95))):
        cyl(0.15, 0.02, (px, py, 0.01), metal("#8F9496"))
        cyl(0.028, 0.92, (px, py, 0.47), metal("#8F9496"))
        ball(0.038, (px, py, 0.94), metal("#8F9496"), name="post")
    tube([(-1.7, 4.55, 0.86), (-1.15, 4.25, 0.66), (-0.6, 3.95, 0.86)], 0.017, fabric("#5A1512"))
    camera((4.45, 0.3, 2.9), (-0.3, 6.2, 0.3), 18.5)
    setup(haze=0.006, exposure=0.55)
    return scene


# ── 달라진 모습 ─────────────────────────────────────────────────────────
def lights_out():
    for ob in list(bpy.data.objects):
        if ob.name.startswith("panel"):
            hide(ob)
    gloom(W, L, H, 1.5)


def elevator_open():
    hide(find("elevator"))
    elevator(-1.15, L, "1", 0.95)


def floor_b4():
    for name in ("readout", "readout.001"):
        find(name).data.materials[0] = screen(str(elevator_display("B4")), 5.0)


def directory_b4():
    hide(find("directory"))
    sign(0.95, 1.22, (0.62, L, 1.72), directory([("4F", "연구동", "RESEARCH"), ("3F", "실험실", "LABORATORY"), ("1F", "로비 · 경비실", "LOBBY"), ("B4", "대기실", "WAITING ROOM"), ("B4", "대기실", "WAITING ROOM")]))


def notice_stay():
    hide(find("notice"))

    def draw(d, im):
        d.rectangle((0, 0, 500, 700), fill="#D9D3BF")
        d.rectangle((0, 0, 500, 700), outline="#7C1E18", width=26)
        d.text((250, 330), "아직", font=font(150, "ExtraBold"), fill="#7C1E18", anchor="mm")
        d.text((250, 500), "있음", font=font(150, "ExtraBold"), fill="#7C1E18", anchor="mm")
    frame(0.5, 0.7, (4.1, L, 1.7), picture("notice-stay", 500, 700, draw), color="#1E1E1F")


def footprints():
    wet = plastic("#0B0C0C", 0.04)
    for i in range(11):
        t = i / 10
        x, y = -3.6 + t * 3.0, 3.6 - math.sin(t * 2.4) * 1.1 + t * 0.2
        side = 0.09 if i % 2 else -0.09
        g = group("print", (x, y + side, 0.003), (0, 0, -90 + math.degrees(-math.cos(t * 2.4) * 0.7)))
        ball(0.05, (0, 0.07, 0), wet, (0.95, 1.6, 0.03), parent=g)
        ball(0.04, (0, -0.07, 0), wet, (0.9, 1.1, 0.03), parent=g)


def plants_dead():
    hide(find("plant"))
    hide(find("plant.001"))
    plant((-4.15, 7.7, 0), 3, 1.5, True)
    plant((3.95, 7.9, 0), 8, 1.0, True)


_c, _r = Vector((2.55, L - 0.045, 2.5)), 0.24
POINTS = {"clock": [tuple(_c), tuple(_c + Vector((_r, 0, 0))), tuple(_c + Vector((0, 0, _r)))]}

VARIANTS = {
    "chair-turn-1": lambda: turn("chair", 60),
    "chair-turn-2": lambda: turn("chair", 120),
    "chair-turn-3": lambda: turn("chair", 200),
    "chair-door": lambda: move("chair", (-2.5, 3.7, 0), 100),
    "plant-gone": lambda: hide(find("plant.001")),
    "plants-dead": plants_dead,
    "elevator-open": elevator_open,
    "floor-b4": floor_b4,
    "directory-b4": directory_b4,
    "notice-stay": notice_stay,
    "lights-out": lights_out,
    "footprints": footprints,
    "visitor-outside": lambda: figure((-W / 2 - 0.4, 4.5, 0), 75, 2.05),
    "visitor-seat": lambda: figure((-3.02, 2.15, -0.52), 78, 1.9, pose="sit"),
    "bench-gone": lambda: hide(find("bench")),
    "doll": lambda: doll((1.45, 4.7, 1.09), -10),
    "flicker": lambda: hide(find("panel.005")),
}
