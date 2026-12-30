"""CAM 03 2층 사무실. 켜 두고 간 모니터 둘과 창밖의 달빛."""
from kit import *
from props import *

W, L, H = 8.4, 7.2, 2.8


def sheet_screen():
    def draw(d, im):
        d.rectangle((0, 0, 800, 500), fill="#E6ECEA")
        d.rectangle((0, 0, 800, 44), fill="#2D6B5A")
        d.text((20, 22), "시설 폐쇄 정리표", font=font(24), fill="#FFF", anchor="lm")
        rng = random.Random(2)
        for r in range(14):
            for c in range(6):
                x, y = 14 + c * 130, 60 + r * 31
                d.rectangle((x, y, x + 128, y + 29), outline="#B6C2BE", fill="#D3E2DB" if r == 0 else "#F4F7F5")
                d.line((x + 10, y + 15, x + rng.randint(40, 110), y + 15), fill="#6D7A76", width=6)
    return picture("sheet", 800, 500, draw)


def saver():
    def draw(d, im):
        d.rectangle((0, 0, 800, 500), fill="#081A33")
        for i in range(9):
            d.arc((-200 + i * 40, 120 + i * 14, 900 + i * 30, 700 + i * 30), 190, 330, fill=(30 + i * 8, 90 + i * 14, 150 + i * 10), width=5)
        d.text((400, 190), "HAEMU", font=font(80), fill="#BFE0F2", anchor="mm")
    return picture("saver", 800, 500, draw)


def guard_view():
    """관제실을 위에서 내려다본 화면. 의자에 앉은 뒷모습이 있다."""
    def draw(d, im):
        d.rectangle((0, 0, 800, 500), fill="#050908")
        d.polygon([(90, 500), (260, 210), (560, 210), (720, 500)], fill="#13201C")
        for i in range(4):
            d.rectangle((250 + i * 80, 120, 320 + i * 80, 175), fill="#5FBF9A")
        d.rectangle((220, 190, 590, 215), fill="#26332E")
        d.ellipse((355, 205, 445, 305), fill="#020303")
        d.rounded_rectangle((310, 285, 490, 480), 60, fill="#020303")
        d.text((30, 34), "CAM 00  관제실", font=font(34), fill="#B8F5DA", anchor="lm")
        d.ellipse((740, 24, 762, 46), fill="#E04038")
    return picture("guard", 800, 500, draw, blur=1.2)


NOTES = ["12/28 장비 반출", "12/29 시료 폐기", "12/30 서버 종료", "12/31 전원 차단"]


def whiteboard(lines=NOTES, head="폐쇄 일정", red=None):
    def draw(d, im):
        d.rectangle((0, 0, 1200, 700), fill="#D9DDD9")
        rng = random.Random(1)
        for _ in range(60):
            x, y = rng.randint(0, 1200), rng.randint(0, 700)
            d.line((x, y, x + rng.randint(60, 200), y + rng.randint(-14, 14)), fill="#CDD2CF", width=rng.randint(6, 20))
        d.text((70, 84), head, font=font(78), fill="#1C3F7A", anchor="lm")
        d.line((70, 142, 520, 138), fill="#1C3F7A", width=7)
        for i, line in enumerate(lines):
            d.text((90, 220 + i * 100), line, font=font(62 if not red else 74, "SemiBold"), fill=red or "#22262B", anchor="lm")
        if not red:
            d.rectangle((760, 110, 1110, 330), outline="#1C3F7A", width=6)
            d.line((760, 220, 1110, 220), fill="#1C3F7A", width=5)
            d.line((930, 110, 930, 330), fill="#1C3F7A", width=5)
            d.line((800, 610, 880, 500, 960, 560, 1080, 420), fill="#A8261E", width=9, joint="curve")
    path = picture(f"white-{hash(str(lines)) & 0xffff}", 1200, 700, draw)
    g = group("whiteboard", (1.75, L, 1.55))
    alu = metal("#A9AEB0", 0.3)
    card(2.0, 1.16, (0, -0.02, 0), printed(str(path), 0.18), parent=g)
    for x, z, sx, sz in ((0, 0.59, 2.05, 0.03), (0, -0.59, 2.05, 0.03), (-1.01, 0, 0.03, 1.2), (1.01, 0, 0.03, 1.2)):
        box((sx, 0.035, sz), (x, -0.018, z), alu, 0.004, parent=g)
    box((1.2, 0.07, 0.015), (0.1, -0.05, -0.6), alu, 0.003, parent=g)
    for i, c in enumerate(("#1C3F7A", "#A8261E", "#1B1D20")):
        cyl(0.009, 0.12, (-0.2 + i * 0.17, -0.055, -0.585), plastic(c), rot=(0, 90, 0), parent=g, seg=12)
    return g


def portrait(faces=True):
    def draw(d, im):
        d.rectangle((0, 0, 800, 560), fill="#6E7F86")
        d.rectangle((0, 300, 800, 560), fill="#4C5750")
        d.rectangle((110, 90, 690, 330), fill="#8E9696")
        for i in range(8):
            d.rectangle((135 + i * 70, 130, 175 + i * 70, 185), fill="#51656E")
            d.rectangle((135 + i * 70, 215, 175 + i * 70, 270), fill="#51656E")
        for i in range(7):
            x = 130 + i * 90
            y = 300 + i % 2 * 24
            if faces:
                d.rounded_rectangle((x - 38, y + 44, x + 38, y + 210), 22, fill="#DDE2DF")
                d.ellipse((x - 25, y - 10, x + 25, y + 52), fill="#B99A80")
                d.pieslice((x - 27, y - 16, x + 27, y + 40), 180, 360, fill="#1C1815")
    return picture(f"group-{faces}", 800, 560, draw, blur=1.5)


def window(view=None, blind=True):
    """왼쪽 벽의 창. view는 창밖 그림."""
    g = group("window", (-W / 2, 0, 0))
    alu = metal("#6A6F72", 0.35)
    for y0 in (1.9, 4.5):
        for y in (y0 - 0.95, y0, y0 + 0.95):
            box((0.09, 0.05, 1.45), (-0.05, y, 1.62), alu, 0.005, parent=g)
        for z in (0.92, 2.33):
            box((0.09, 1.95, 0.05), (-0.05, y0, z), alu, 0.005, parent=g)
        box((0.2, 2.05, 0.03), (0.03, y0, 0.88), paint("#C9CCC6", 0.3), 0.006, parent=g)
        card(1.9, 1.4, (-0.06, y0, 1.62), glass(), rot=(90, 0, 90), parent=g, name="pane")
        slat = paint("#B9BCB4", 0.5, 0.2)
        for i in range(7 if y0 < 3 else 16):
            box((0.03, 1.86, 0.002), (0.03, y0, 2.28 - i * 0.032), slat, 0, rot=(0, 24, 0), parent=g)
    return g


def build():
    scene = reset()
    ambient((0.05, 0.08, 0.16), 0.06)
    shell = room(W, L, H, tiles("#5C6468", "#535B5F", 0.5, 0.75, 0.001, 0.3), wall("#9FA6A8", None, stain=0.3), None)
    for y in (1.9, 4.5):
        cut(shell["left"], (0.6, 1.9, 1.42), (-W / 2 - 0.1, y, 1.62))
    at = ceiling_grid(W, L, H, paint("#A9ACAA", 0.9, 0.5, 0.2), paint("#83878A", 0.4), skip={(3, 3), (10, 3), (3, 8), (10, 8)})
    box((W + 1, L + 1, 0.1), (0, L / 2, H + 0.5), concrete("#1E1F1F"), 0)
    for i, j in ((3, 3), (10, 3), (3, 8), (10, 8)):
        panel_light(at(i, j), 75, "#D5E4FF", on=(i, j) == (10, 8))
    skirting(W, L, paint("#1D2226", 0.35), 0.1)
    window()
    # 창밖: 어두운 언덕과 달빛.
    card(40, 14, (-W / 2 - 14, 4, 4), glow("#1A2C4A", 0.6), rot=(90, 0, 90), name="sky")
    rng = random.Random(9)
    for i in range(16):
        r = rng.uniform(1.2, 2.6)
        ball(r, (-W / 2 - 9 + rng.uniform(-2, 2), -6 + i * 1.4, -0.4), plastic("#04070A", 1), (1, 1, rng.uniform(0.7, 1.4)), seg=16)
    lamp = area((3.4, 2.4), (-W / 2 - 3, 3.0, 4.2), (0.6, 3.6, 0), 520, "#8FB4FF", 60, name="moon")

    top, leg = wood("#A08768", "#7C6549", 0.36), paint("#767D80", 0.42, 0.3)
    cloth = fabric("#4A5B63")
    images = [sheet_screen(), None, saver(), None]
    spots = [(-1.7, 2.9), (0.35, 2.9), (-1.7, 4.75), (0.35, 4.75)]
    for i, (x, y) in enumerate(spots):
        desk(1.7, 0.75, 0.73, top, leg, (x, y, 0), 0, name=f"desk{i}")
        monitor((x - 0.05, y + 0.12, 0.73), (22, 10, 26, 14)[i], images[i], strength=2.2, name=f"monitor{i}")
        keyboard((x + 0.0, y - 0.18, 0.73), 0, "#C2C1B8" if i % 2 else "#1B1D20", "#D8D7CF" if i % 2 else "#2C2F33", name=f"keyboard{i}")
        box((1.75, 0.035, 0.42), (x, y + 0.42, 0.94), cloth, 0.008, name=f"screen{i}")
        office_chair((x + (-0.1, 0.15, 0.1, -0.2)[i], y - 0.78, 0), 180 + (15, -35, 28, 160)[i], "#2C3A46", name=f"chair{i}")
        point((x, y - 0.3, 1.05), 2.2 if images[i] else 0, "#BFD9FF" if i == 0 else "#5F9BE0", 0.15)
    papers((-2.25, 3.0, 0.732), 9, 1, 14)
    papers((0.9, 4.8, 0.732), 5, 6, -20)
    papers((-1.0, 4.85, 0.732), 12, 3, 8)
    mug((-1.15, 3.05, 0.73), "#2F5D50")
    mug((0.95, 3.05, 0.73), "#C9C4B6", turn=70)
    for i, c in enumerate(("#7E2F27", "#2C4A66", "#6B6A3A", "#3C3F44", "#7E2F27")):
        box((0.055, 0.25, 0.31), (-0.42 + i * 0.062 + 0.0, 2.93, 0.89), plastic(c, 0.45), 0.004, name="binder")
    whiteboard()
    frame(0.95, 0.66, (-0.62, L, 1.85), portrait(), name="photo")
    cab = group("cabinet", (-3.2, L - 0.26, 0))
    grey = paint("#8C9294", 0.4, 0.4)
    for k in range(2):
        x = k * 0.92
        box((0.9, 0.48, 1.86), (x, 0, 0.93), grey, 0.008, parent=cab)
        for z in (0.48, 1.38):
            box((0.86, 0.015, 0.84), (x, -0.245, z), grey, 0.005, parent=cab)
            box((0.1, 0.02, 0.02), (x + 0.3, -0.26, z), metal(), 0.004, parent=cab)
    for i in range(3):
        box((0.42, 0.34, 0.26), (-3.25 + i * 0.52, L - 0.28, 1.99), paint("#94734A", 0.85, 0.3), 0.004, rot=(0, 0, i * 7 - 6), name="carton")
    door((3.55, L, 0), label=("207", "행정실"), color="#59676C", lit="#27352F")
    plant((3.75, 5.2, 0), 5, 1.5)
    bin_ = lathe([(0, 0), (0.12, 0), (0.15, 0.32), (0.145, 0.32), (0.115, 0.01), (0, 0.01)], (1.5, 2.75, 0), plastic("#23272A"), name="bin")
    camera((3.95, 0.25, 2.55), (-0.75, 4.75, 0.55), 19)
    setup(haze=0.008, exposure=1.15, haze_color=(0.75, 0.87, 1.0))
    return scene


def chairs_turn():
    for i, (x, y) in enumerate(((-1.8, 2.12), (0.5, 2.12), (-1.6, 3.97), (0.15, 3.97))):
        c = find(f"chair{i}")
        d = Vector((3.95, 0.25)) - Vector((x, y))
        c.rotation_euler.z = math.atan2(d.x, -d.y)


def chairs_wall():
    for i in range(4):
        c = find(f"chair{i}")
        c.location = (0.75 + i * 0.68, 6.45, 0)
        c.rotation_euler.z = math.pi


def screens_all():
    for i in range(4):
        find(find(f"monitor{i}")["face"]).data.materials[0] = screen(str(guard_view()), 2.6)


def papers_floor():
    rng = random.Random(8)
    sheet = printed(str(page("memo")))
    for i in range(46):
        card(0.21, 0.297, (rng.uniform(0.9, 3.4), rng.uniform(1.6, 4.6), 0.004 + i * 0.0006), sheet, rot=(rng.uniform(-2, 2), 0, rng.uniform(0, 360)), name="loose")


def daylight():
    find("sky").data.materials[0] = glow("#E8A05A", 2.4)
    find("moon").data.color = rgb("#FFB36B")[:3]
    find("moon").data.energy *= 2.2


VARIANTS = {
    "chairs-turn": chairs_turn,
    "chairs-wall": chairs_wall,
    "chair-desk": lambda: move("chair1", (0.35, 2.85, 0.75), 40),
    "screens-guard": screens_all,
    "board-text": lambda: (hide(find("whiteboard")), whiteboard(["보고 있다", "보고 있다", "보고 있다", "보고 있다"], "보고 있다", "#A8261E")),
    "photo-empty": lambda: (hide(find("photo")), frame(0.95, 0.66, (-0.62, L, 1.85), portrait(False))),
    "photo-gone": lambda: hide(find("photo")),
    "window-figure": lambda: figure((-W / 2 - 0.3, 2.3, 0.0), 80, 2.1),
    "daylight": daylight,
    "papers-floor": papers_floor,
    "desk-gone": lambda: [hide(find(n)) for n in ("desk1", "monitor1", "keyboard1", "screen1", "chair1", "mug.001")],
    "light-out": lambda: (hide(find("panel.003")), gloom(W, L, H, 0.5)),
    "sitter": lambda: figure((0.15, 3.97, -0.4), 178, 1.9, pose="sit"),
    "door-open": lambda: (hide(find("door")), door((3.55, L, 0), label=("207", "행정실"), color="#59676C", open_=65)),
    "doll": lambda: doll((-1.75, 3.0, 0.735), 40, scale=1.15),
    "cartons": lambda: [box((0.5, 0.42, 0.36), (2.35 + (i % 2) * 0.04, 4.9, 0.18 + i * 0.362), paint("#94734A", 0.85, 0.3), 0.004, rot=(0, 0, i * 13), name="tower") for i in range(6)],
}
