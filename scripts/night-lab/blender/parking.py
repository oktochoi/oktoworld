"""CAM 05 지하 1층 주차장. 나트륨등 셋, 젖은 콘크리트."""
from kit import *
from props import *

W, L, H = 15.5, 20.0, 3.0


def pillar(x, y, code):
    g = group("pillar", (x, y, 0))
    box((0.62, 0.62, H), (0, 0, H / 2), concrete("#8B877D", 0.8, 0.6), 0.02, parent=g)

    def draw(d, im):
        for i in range(-2, 14):
            d.polygon([(i * 100, 300), (i * 100 + 50, 300), (i * 100 + 170, 0), (i * 100 + 120, 0)], fill="#D8A21A")
    stripes = printed(str(picture("stripe", 600, 300, draw, "#14130F")), 0.5)

    def label(d, im):
        d.rectangle((0, 0, 400, 400), fill="#1C5E8C")
        d.text((200, 120), "B1", font=font(110), fill="#F0F0EA", anchor="mm")
        d.text((200, 270), code, font=font(150, "ExtraBold"), fill="#F0F0EA", anchor="mm")
    tag = printed(str(picture(f"pillar-{code}", 400, 400, label)), 0.5)
    for a in range(4):
        side = group("side", (0, 0, 0), (0, 0, a * 90), g)
        card(0.62, 0.9, (0, -0.313, 0.5), stripes, parent=side)
        card(0.5, 0.5, (0, -0.313, 1.75), tag, parent=side)
    return g


CODES = ["A7", "A8", "A9"]


def pillars(codes=CODES):
    for (x, y), c in zip(((-2.2, 7.2), (-2.2, 12.6), (4.2, 12.6)), codes):
        pillar(x, y, c)


def barrier(up=False):
    g = group("barrier", (3.4, 15.6, 0))
    box((0.35, 0.3, 1.05), (0, 0, 0.53), paint("#C98A1E", 0.35, 0.5), 0.02, parent=g)
    arm = group("arm", (0, -0.2, 0.92), (0, -78 if up else 0, 0), g)
    for i in range(10):
        box((0.36, 0.03, 0.09), (0.3 + i * 0.36, 0, 0), plastic("#B3261E" if i % 2 else "#DEDCD4", 0.4), 0.002, parent=arm)
    ball(0.05, (0, 0, 1.1), glow("#FF3A22", 6), parent=g)
    return g


def stair():
    """불 꺼진 계단실 입구."""
    g = group("stair", (-0.6, L, 0))
    box((1.7, 0.14, 0.12), (0, -0.03, 2.26), paint("#8A6A22", 0.4, 0.5), 0.006, parent=g)
    for x in (-0.85, 0.85):
        box((0.12, 0.14, 2.3), (x, -0.03, 1.15), paint("#8A6A22", 0.4, 0.5), 0.006, parent=g)
    for i in range(9):
        box((1.6, 0.3, 0.17), (0, 0.35 + i * 0.28, 0.085 + i * 0.17), concrete("#6B675F"), 0.006, parent=g)
    return g


def build():
    scene = reset()
    ambient((0.07, 0.06, 0.05), 0.04)
    con = concrete("#77736A", 0.75, 0.7)
    shell = room(W, L, H, concrete("#5E5B54", 0.62, 0.7, wet=0.55), wall("#8E897C", "#4E6470", 0.95, "#C08A1E", 0.7), con)
    cut(shell["back"], (1.6, 1.2, 2.25), (-0.6, L + 0.1, 1.12))
    box((3, 0.2, 5), (-0.6, L + 3.2, 2.5), concrete("#3B3833"), 0)
    for x in (-1.5, 0.3):
        box((0.1, 3.2, 5), (x, L + 1.7, 2.5), concrete("#3B3833"), 0)
    stair()
    for y in (10.0, 15.0):
        box((W, 0.45, 0.16), (0, y, H - 0.08), con, 0.01)
    pillars()
    # 바닥 줄.
    white = paint("#BDB9AC", 0.6, 0.6, 0, 0, 0.9)
    for y in (2.4, 5.0, 7.6, 10.2, 12.8, 15.4):
        box((4.9, 0.12, 0.004), (-W / 2 + 2.6, y, 0.002), white, 0)
    box((0.12, 13.0, 0.004), (-W / 2 + 5.05, 8.9, 0.002), white, 0)
    for i in range(5):
        text(f"{i + 21}", 0.7, (-W / 2 + 4.2, 3.7 + i * 2.6, 0.004), white, rot=(0, 0, 90), depth=0.001)
        for s in (-0.55, 0.55):
            box((0.16, 0.55, 0.1), (-W / 2 + 0.65, 3.7 + i * 2.6 + s, 0.05), plastic("#C7A02B", 0.6), 0.02)
    arrow = bmesh.new()
    pts = [(-0.12, -1.2), (0.12, -1.2), (0.12, 0.2), (0.42, 0.2), (0, 1.2), (-0.42, 0.2), (-0.12, 0.2)]
    arrow.faces.new([arrow.verts.new((x, y, 0.004)) for x, y in pts])
    mesh("arrow", arrow, white, (1.0, 7.2, 0), (0, 0, 180))
    car((-W / 2 + 2.75, 6.3, 0), 88, "#4E565C", "car0", plate="24해 0731")
    car((-W / 2 + 2.8, 11.5, 0), 91, "#6B2420", "car1", plate="13무 4402")
    van = car((5.9, 9.4, 0), 2, "#C2C3BD", "car2", plate="81연 2090")
    barrier()
    for i, (x, y) in enumerate(((0.9, 5.6), (0.9, 11.2), (0.9, 17.0))):
        tube_light((x, y, H - 0.42 + 0.35), 1.3, 330 if i < 2 else 220, "#FFC68A", on=True, name=f"tube{i}")
    tube_light((-5.6, 8.9, H - 0.07), 1.3, 0, on=False, name="dead")
    tube_light((-0.6, 17.8, H - 0.07), 1.3, 120, "#D9F0E4", name="stairlight")
    # 천장 배관.
    for x, r, c in ((-3.4, 0.09, "#8A2B22"), (-3.05, 0.05, "#80857F"), (3.0, 0.13, "#7B807C")):
        cyl(r, L, (x, L / 2, H - 0.17), paint(c, 0.4, 0.6), rot=(90, 0, 0), bevel=0)
        for y in range(1, 20, 3):
            box((r * 2.6, 0.03, 0.24), (x, y, H - 0.12), metal("#5F6462"), 0.004)
    for y in (3.5, 6.5, 9.5, 13.0):
        cyl(0.025, 0.16, (-3.4, y, H - 0.3), metal("#B08A3A"))
        cyl(0.045, 0.01, (-3.4, y, H - 0.39), metal("#B08A3A"))

    def way(d, im):
        d.rectangle((0, 0, 900, 200), fill="#1C5E8C")
        d.text((60, 100), "출구  EXIT", font=font(110), fill="#F0F0EA", anchor="lm")
        d.polygon([(800, 40), (860, 100), (800, 160), (800, 125), (720, 125), (720, 75), (800, 75)], fill="#F0F0EA")
    sign(1.7, 0.38, (1.4, 9.75, 2.5), picture("way", 900, 200, way), depth=0.05, name="way")
    extinguisher((-1.72, 7.0, 0), turn=20)
    for i in range(3):
        lathe([(0.17, 0), (0.17, 0.02), (0.11, 0.03), (0.03, 0.62), (0.02, 0.62)], (3.1 + i * 0.75, 6.4 + i * 0.5, 0), plastic("#C4511C", 0.45), name="cone", seg=32)
    exit_sign((-0.6, L - 0.06, 2.62), name="exit")
    camera((6.9, 0.4, 2.72), (-1.3, 10.2, 0.75), 20)
    setup(haze=0.007, exposure=1.25, haze_color=(1.0, 0.85, 0.65))
    return scene


def other_lights(color, k):
    for ob in bpy.data.objects:
        if ob.type == "LIGHT" and ob.name.startswith("lamp"):
            ob.data.color = rgb(color)
            ob.data.energy *= k


VARIANTS = {
    "doll": lambda: doll((3.85, 6.9, 0), 25, scale=2.0),
    "car-gone": lambda: hide(find("car1")),
    "car-lights": lambda: (hide(find("car1")), car((-W / 2 + 2.8, 11.5, 0), 91, "#6B2420", "carx", lights=True, plate="13무 4402")),
    "car-turned": lambda: (setattr(find("car0"), "location", (0.9, 9.0, 0)), turn("car0", -78)),
    "car-extra": lambda: car((1.0, 13.8, 0), 4, "#0B0B0C", "carx", plate="00망 0000"),
    "pillar-gone": lambda: hide(find("pillar")),
    "codes": lambda: ([hide(find(n)) for n in ("pillar", "pillar.001", "pillar.002")], pillars(["B4", "B4", "B4"])),
    "barrier-up": lambda: (hide(find("barrier")), barrier(True)),
    "lights-out": lambda: ([hide(find(f"tube{i}")) for i in (0, 1)], gloom(W, L, H, 0.5)),
    "red-light": lambda: other_lights("#FF2415", 0.9),
    "stair-man": lambda: figure((-0.5, L - 0.4, 0), 20, 2.15),
    "behind-pillar": lambda: figure((-1.35, 7.7, 0), 42, 2.05, tilt=12),
    "lane-man": lambda: figure((1.3, 9.0, 0), 28, 2.1),
    "cones": lambda: [setattr(find("cone" if i == 0 else f"cone.00{i}"), "location", (0.2 + 0.0 * i, 6.6, 0.0 + i * 0.12)) for i in range(3)],
    "extinguisher-gone": lambda: hide(find("extinguisher")),
    "cart": lambda: stroller((1.2, 7.6, 0), 30),
    "flicker": lambda: hide(find("tube1")),
}


def stroller(loc, a):
    """아무도 두고 가지 않은 유모차."""
    g = group("stroller", loc, (0, 0, a))
    steel, cloth = metal("#8D9296"), fabric("#2A2E4A")
    for s in (-1, 1):
        for y in (-0.32, 0.32):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.018, location=(s * 0.27, y, 0.138), rotation=(0, math.pi / 2, 0))
            w = bpy.context.object
            w.data.materials.append(plastic("#101112"))
            w.parent = g
            cyl(0.03, 0.03, (s * 0.27, y, 0.138), steel, rot=(0, 90, 0), parent=g)
        tube([(s * 0.25, -0.32, 0.14), (s * 0.25, 0.1, 0.5), (s * 0.25, 0.55, 1.02)], 0.013, steel, g, bend=False)
        tube([(s * 0.25, 0.32, 0.14), (s * 0.25, 0.0, 0.5)], 0.013, steel, g, bend=False)
    tube([(-0.25, 0.55, 1.02), (0.25, 0.55, 1.02)], 0.018, plastic("#101112"), g, bend=False)
    cushion((0.44, 0.8, 0.26), (0, -0.02, 0.58), cloth, g)
    hood = ball(0.27, (0, 0.2, 0.72), cloth, (0.86, 1.05, 1.0), parent=g)
    return g
