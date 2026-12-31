"""폐교와 놀이공원의 밤. 창밖 풍경, 달빛, 안개, 살아 있는 불빛, 버려진 흔적을 방마다 정한다.
카메라와 물건의 자리는 건드리지 않는다. 사건은 school_rooms.py와 park_rooms.py에 있다."""
from props import *
from math import sin, cos, pi, tau

# lit: 켜져 있는 천장등의 번호. 나머지는 죽어 있다.
SCHOOL = {
    "classroom": dict(lit=(3,), tube="#D6F0C8", watt=46, moon=17, wall=("#A9A892", "#4E6B62"), exposure=0.75),
    "s_hall": dict(lit=(), moon=5, wall=("#9AA898", "#4C6A60"), exposure=0.7),
    "s_music": dict(lit=(), moon=30, moonlight="#7F9BFF", wall=("#8C8794", "#3C4560"), exposure=1.2, gloom=2.3),
    "s_science": dict(lit=(2,), tube="#A8F0E4", watt=58, moon=10, wall=("#8FA3A0", "#3E5F62"), exposure=1.0, gloom=2.6),
    "s_wash": dict(lit=(1,), tube="#C4F29A", watt=48, wall=("#9BA583", "#4B6652"), exposure=0.85, gloom=2),
    "s_gym": dict(lit=(), wall=("#8E8368", "#51604F"), exposure=1.45, gloom=2.6),
    "s_library": dict(lit=(0,), tube="#FFD79A", watt=44, moon=14, wall=("#9C9078", "#55604E"), exposure=0.95, gloom=2.4),
    "s_nurse": dict(lit=(2,), tube="#CFE9FF", watt=42, moon=13, wall=("#A5B0AE", "#5B7C7C"), exposure=0.7),
    "s_radio": dict(lit=(1,), tube="#FFC98E", watt=20, wall=("#857C70", "#434A50"), exposure=1.05, gloom=5),
}
PARK = {
    "p_claw": dict(lit=(), tube="#BD90FF", exposure=0.95, fill="#6E4CA8"),
    "p_maze": dict(lit=(), tube="#7243FE", exposure=1.2, fill="#3A2C8C"),
    "p_dressing": dict(lit=(), tube="#C1C5FF", exposure=1.05, fill="#7A6070", gloom=2.2),
    "p_ghost": dict(lit=(), tube="#C7A5ED", exposure=1.35, fill="#6A50A0", gloom=2.6),
    "p_food": dict(lit=(3,), tube="#D9F5E4", exposure=1.0, fill="#5C6C90", gloom=1.9),
}


def outside(kind="school"):
    """창밖. 낮은 달, 잎 떨어진 나무, 멀리 켜진 창 몇 개."""
    def draw(d, im):
        for y in range(600):
            t = (y / 600) ** 1.6
            d.line((0, y, 2400, y), fill=(int(7 + 27 * t), int(13 + 36 * t), int(28 + 46 * t)))
        for r in range(150, 0, -6):
            k = (1 - r / 150) ** 2
            d.ellipse((1500 - r, 130 - r, 1500 + r, 130 + r), fill=(int(14 + 60 * k), int(22 + 66 * k), int(41 + 70 * k)))
        d.ellipse((1466, 96, 1534, 164), fill="#C9D3DA")
        rng = random.Random(3)
        x = 0
        while x < 2400:
            w, h = rng.randint(90, 230), rng.randint(70, 190)
            d.rectangle((x, 600 - h, x + w, 600), fill="#0B111C")
            for _ in range(2):
                if rng.random() < 0.4:
                    u, v = x + rng.randint(10, w - 22), 600 - rng.randint(20, h - 14)
                    d.rectangle((u, v, u + 8, v + 11), fill="#8A7340")
            x += w

        def limb(x, y, a, n, r):
            if n < 1 or r < 1:
                return
            u, v = x + n * cos(a), y - n * sin(a)
            d.line((x, y, u, v), fill="#04070C", width=max(2, int(r)))
            for s in (-1, 1):
                limb(u, v, a + s * rng.uniform(0.22, 0.6), n * rng.uniform(0.66, 0.82), r * 0.68)
        for i in range(9):
            limb(120 + i * 270 + rng.randint(-50, 50), 610, pi / 2 + rng.uniform(-0.1, 0.1), rng.randint(110, 165), 17)
    return picture("outside-" + kind, 2400, 600, draw, blur=1.6)


def panes(w, d, h, moon, color):
    """밤이 보이는 유리와 바닥에 떨어지는 달빛."""
    path = outside()
    whole = Image.open(path)
    k = 0
    for j in range(1, int(d), 2):
        for a in (-0.47, 0.47):
            crop = TMP / f"pane-{k % 8}.png"
            left = (k % 8) * 300
            whole.crop((left, 0, left + 290, 600)).save(crop)
            card(0.83, h * 0.46, (w / 2 - 0.085, j + a, h * 0.56), screen(str(crop), 1.5), rot=(90, 0, -90), name="pane")
            k += 1
            if moon:
                lamp = area((0.66, h * 0.4), (w / 2 - 0.14, j + a, h * 0.58), (w / 2 - 3.1, j + a - 0.9, 0), moon, color, 42, name="moon")
                lamp.visible_glossy = False


def fog(size, loc, density, color=(0.7, 0.8, 1.0)):
    m = Nodes("fog")
    m.n.remove(m.bsdf)
    node = m.new("ShaderNodeVolumeScatter")
    node.inputs["Density"].default_value = density
    node.inputs["Color"].default_value = (*color, 1)
    node.inputs["Anisotropy"].default_value = 0.4
    m.link(node.outputs[0], m.n["Material Output"].inputs["Volume"])
    return box(size, loc, m.mat, 0, name="fog")


def abandoned(w, d, h, seed=4, leaves=True):
    """바닥의 종이와 낙엽, 천장에서 빠진 판과 늘어진 전선."""
    rng = random.Random(seed)
    sheets = [paint(c, 0.9, 0.5) for c in ("#B9B49E", "#A8A48F", "#C4BFA9")]
    for i in range(16):
        x, y = rng.uniform(-w * 0.45, w * 0.45), rng.uniform(d * 0.12, d * 0.95)
        box((0.21, 0.297, 0.003), (x, y, 0.004 + i * 0.0004), sheets[i % 3], 0, (rng.uniform(-2, 2), rng.uniform(-2, 2), rng.uniform(0, 360)))
    if leaves:
        brown = [paint(c, 0.9) for c in ("#5A3A1E", "#6D4A22", "#3E2A18")]
        for i in range(70):
            x = w / 2 - abs(rng.gauss(0, w * 0.13)) - 0.15
            ball(1, (x, rng.uniform(0.6, d - 0.4), 0.012), brown[i % 3], (0.05, 0.032, 0.006), (rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(0, 360)), seg=8)


def web(corner, sx, size=0.9):
    """벽 모서리의 거미줄. sx는 벽이 있는 쪽."""
    x, y, z = corner
    silk = paint("#8E918C", 0.9)
    ends = [(x - sx * size * cos(a), y - 0.06 - 0.25 * sin(2 * a), z - size * sin(a)) for a in [i * pi / 10 for i in range(6)]]
    for e in ends:
        tube([(x, y - 0.02, z), e], 0.0022, silk, bend=False, seg=2)
    for t in (0.3, 0.5, 0.7, 0.9):
        ring = [tuple(a + (b - a) * t for a, b in zip((x, y - 0.02, z), e)) for e in ends]
        tube([(p[0], p[1], p[2] - 0.0) for p in ring], 0.0016, silk, bend=False, seg=2)


def ceiling(w, d, h, seed):
    rng = random.Random(seed)
    n, m = round((w + 0.2) / 0.6), round(d / 0.6)
    gone = {(rng.randrange(1, n - 1), rng.randrange(m // 3, m - 1)) for _ in range(3)}
    ceiling_grid(w + 0.2, d, h - 0.02, paint("#A3A498", 0.92, 0.6, 0.2, dirt=0.7), paint("#6B6E68", 0.45), missing=gone)
    dark = paint("#0A0B0C", 0.9)
    for i, j in gone:
        x, y = -n * 0.3 + (i + 0.5) * 0.6, (j + 0.5) * 0.6
        box((0.57, 0.57, 0.004), (x, y, h - 0.012), dark, 0)
        tube([(x, y, h), (x + 0.05, y, h - 0.22), (x - 0.04, y + 0.03, h - 0.38), (x + 0.02, y, h - 0.5)], 0.007, plastic("#17181A"), seg=3)


def sky():
    """별이 드문 하늘. 지평선 쪽은 도시 불빛에 조금 붉다."""
    tree = bpy.context.scene.world.node_tree
    n = tree.nodes
    coord = n.new("ShaderNodeTexCoord")
    xyz = n.new("ShaderNodeSeparateXYZ")
    tree.links.new(coord.outputs["Generated"], xyz.inputs[0])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.034, 0.024, 0.031, 1)
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (0.0025, 0.004, 0.011, 1)
    mid = ramp.color_ramp.elements.new(0.16)
    mid.color = (0.009, 0.013, 0.028, 1)
    tree.links.new(xyz.outputs[2], ramp.inputs[0])
    cloud = n.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value = 3.2
    cloud.inputs["Detail"].default_value = 9
    stretch = n.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (1, 1, 4.5)
    tree.links.new(coord.outputs["Generated"], stretch.inputs[0])
    tree.links.new(stretch.outputs[0], cloud.inputs["Vector"])
    vary = n.new("ShaderNodeMapRange")
    for i, v in enumerate((0.35, 0.72, 0.55, 2.1)):
        vary.inputs[i + 1].default_value = v
    tree.links.new(cloud.outputs[0], vary.inputs[0])
    out = n.new("ShaderNodeVectorMath")
    out.operation = "SCALE"
    tree.links.new(ramp.outputs[0], out.inputs[0])
    tree.links.new(vary.outputs[0], out.inputs["Scale"])
    tree.links.new(out.outputs[0], n["Background"].inputs[0])
    n["Background"].inputs[1].default_value = 1.0


def oil(face, away=False):
    """낡은 초상화. away면 뒤통수만 보인다."""
    skin, coat, hair, back = [("#A98766", "#1B2230", "#5C5348", "#3B2F22"), ("#9C7A5C", "#2B1C1A", "#2A1D14", "#2C3226"), ("#B08C6B", "#20261F", "#6B5138", "#33281F")][face % 3]

    def draw(d, im):
        d.rectangle((0, 0, 440, 560), fill=back)
        d.ellipse((40, 30, 400, 420), fill=tuple(min(255, int(int(back[i : i + 2], 16) * 1.5)) for i in (1, 3, 5)))
        d.ellipse((40, 372, 400, 760), fill=coat)
        d.polygon([(178, 380), (262, 380), (240, 470), (200, 470)], fill="#CFC5AC")
        d.rectangle((188, 312, 252, 398), fill=skin)
        d.ellipse((136, 120, 304, 366), fill=hair if away else skin)
        d.pieslice((122, 92, 318, 330), 176, 364, fill=hair)
        if face % 3 == 0 and not away:
            d.ellipse((112, 160, 164, 320), fill=hair)
            d.ellipse((276, 160, 328, 320), fill=hair)
        if not away:
            for x in (182, 258):
                d.ellipse((x - 21, 217, x + 21, 247), fill="#7E6048")
                d.ellipse((x - 13, 222, x + 13, 242), fill="#C9BEA6")
                d.ellipse((x - 6, 224, x + 7, 241), fill="#0C0A09")
                d.line((x - 27, 202, x + 26, 200), fill="#4A3425", width=8)
            d.polygon([(220, 236), (204, 288), (234, 290)], fill="#8A6A4E")
            d.line((190, 322, 250, 320), fill="#5F3527", width=7)
    return printed(str(picture(f"oil-{face}-{away}", 440, 560, draw, blur=2.2)), 0.35)


def skeleton(x, y, head=True, turned=False):
    """받침대에 세운 골격 모형. 평소에는 등을 돌리고 있다."""
    bone = plastic("#CDC3A2", 0.45)
    dark = plastic("#0D0C0B", 0.8)
    g = group("skeleton", (x, y, 0), (0, 0, 0))
    cyl(0.018, 1.75, (0, 0.09, 0.9), metal("#777C7E", 0.3), parent=g)
    for i in range(19):
        z = 0.98 + i * 0.034
        ball(1, (0, 0.05 - 0.05 * sin(i / 18 * pi), z), bone, (0.032, 0.03, 0.017), parent=g, seg=10)
    for i in range(9):
        z, r = 1.5 - i * 0.045, 0.105 + 0.05 * sin((i + 1) / 9 * pi * 0.8)
        pts = [(r * sin(a), 0.03 - r * 0.72 * cos(a), z - 0.055 * (1 - abs(a) / pi)) for a in [pi * (k / 9 * 2 - 1) * 0.93 for k in range(10)]]
        tube(pts, 0.0105, bone, g, seg=3)
    box((0.035, 0.014, 0.24), (0, -0.095, 1.37), bone, 0.005, parent=g)
    for s in (-1, 1):
        tube([(0.01 * s, -0.08, 1.52), (0.1 * s, -0.05, 1.545), (0.2 * s, 0.02, 1.52)], 0.012, bone, g, seg=3)
        for a, b, r in (((0.2, 0.02, 1.51), (0.255, 0.04, 1.21), 0.017), ((0.247, 0.04, 1.2), (0.27, -0.01, 0.96), 0.011), ((0.268, 0.045, 1.2), (0.29, 0.01, 0.96), 0.01), ((0.1, 0.02, 0.93), (0.115, 0, 0.5), 0.022), ((0.105, 0, 0.49), (0.11, 0.02, 0.1), 0.017), ((0.135, 0.01, 0.49), (0.13, 0.025, 0.1), 0.009)):
            p, q = [(v[0] * s, v[1], v[2]) for v in (a, b)]
            tube([p, q], r, bone, g, bend=False, seg=3)
            ball(r * 1.65, p, bone, parent=g, seg=10)
            ball(r * 1.55, q, bone, parent=g, seg=10)
        for f in range(4):
            tube([((0.262 + f * 0.012) * s, 0.0, 0.94), ((0.257 + f * 0.017) * s, -0.015, 0.8 + 0.012 * abs(f - 1.5))], 0.006, bone, g, seg=2)
        ball(1, (0.075 * s, 0.03, 0.965), bone, (0.085, 0.045, 0.09), (0, s * 28, 0), parent=g, seg=16)
        ball(1, (0.12 * s, -0.05, 0.075), bone, (0.036, 0.11, 0.028), parent=g, seg=12)
    if head:
        h = group("skull", (0, 0.02, 1.71), (0, 0, 0 if turned else 180), parent=g)
        ball(1, (0, 0.02, 0.03), bone, (0.095, 0.115, 0.1), parent=h)
        ball(1, (0, -0.055, -0.035), bone, (0.066, 0.055, 0.062), parent=h, seg=16)
        box((0.082, 0.05, 0.03), (0, -0.075, -0.115), bone, 0.012, parent=h)
        for s in (-1, 1):
            ball(1, (0.037 * s, -0.088, 0.005), dark, (0.027, 0.02, 0.026), parent=h, seg=12)
            box((0.013, 0.055, 0.06), (0.05 * s, -0.035, -0.08), bone, 0.005, parent=h)
        ball(1, (0, -0.105, -0.04), dark, (0.011, 0.01, 0.019), parent=h, seg=10)
        for i in range(8):
            for z in (-0.083, -0.1):
                box((0.0085, 0.008, 0.014), (-0.0315 + i * 0.009, -0.103 + abs(i - 3.5) * 0.002, z), bone, 0.002, parent=h)
    return g
