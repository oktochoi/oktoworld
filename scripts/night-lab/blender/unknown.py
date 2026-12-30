"""CAM 09. 있을 수 없는 곳. 얕은 검은 물 위에 문 하나와 켜진 모니터들."""
from kit import *
from props import *
from office import guard_view


def water():
    m = Nodes("water")
    m.color((0.002, 0.003, 0.004))
    m.set(rough=0.03, spec=0.8)
    m.bump(m.noise(5, 3, stretch=(1, 0.35, 1)), 0.12, 0.02)
    return m.mat


def crt(loc, turn=0, tilt=0, image=None, name="crt", s=1.0, on=True):
    g = group(name, loc, (tilt, 0, turn))
    g.scale = (s,) * 3
    shell = plastic("#1C1D1E", 0.5)
    box((0.56, 0.2, 0.48), (0, 0, 0.24), shell, 0.03, parent=g)
    box((0.44, 0.26, 0.36), (0, 0.2, 0.25), shell, 0.05, parent=g)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=12, y_segments=12, size=0.5)
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for lp in f.loops:
            lp[uv].uv = (lp.vert.co.x + 0.5, lp.vert.co.y + 0.5)
    for v in bm.verts:
        v.co.z = 0.05 * (1 - (v.co.x * 2) ** 2) * (1 - (v.co.y * 2) ** 2)
        v.co.x *= 0.45
        v.co.y *= 0.34
    mesh("glass", bm, screen(str(image), 3.2) if on else plastic("#060708", 0.08), (0, -0.095, 0.26), (90, 0, 0), g, smooth=180)
    return g


def build(who=False):
    scene = reset()
    ambient((0.02, 0.035, 0.05), 0.1)
    box((80, 80, 0.1), (0, 30, -0.05), water(), 0, name="water")
    view = guard_view()
    for x, y, z, t, s, on in ((-2.6, 5.6, 0, 24, 1.15, 1), (-2.05, 6.1, 0, -6, 1.0, 0), (-2.45, 5.95, 0.52, 12, 1.0, 1), (2.3, 5.2, 0, -28, 1.1, 1), (2.9, 5.7, 0, -12, 1.0, 1), (2.55, 5.5, 0.5, -34, 0.95, 0), (-1.2, 8.6, 0, 8, 1.0, 1), (3.6, 9.5, 0, -20, 1.0, 1), (-4.6, 9.0, 0, 30, 1.0, 1), (0.95, 3.9, 0, -14, 1.0, 1)):
        crt((x, y, z - 0.02), t, image=view, s=s, on=bool(on))
    d = door((0.35, 7.6, 0), color="#6B2420", window=False, open_=58, name="lonely", handle=-1)
    area((0.9, 2.0), (0.35, 7.55, 1.05), (0.35, 0, 0.4), 65, "#FFB070", 120)
    card(0.94, 2.08, (0.35, 7.592, 1.05), glow("#FFB878", 2.4))
    for i in range(9):
        x = -14 + i * 3.6 + (i % 2) * 0.8
        cyl(0.05, 6, (x, 26 + (i * 7) % 5, 3), plastic("#0A0D10", 0.9))
        tube([(x - 0.8, 26 + (i * 7) % 5, 5.2), (x + 0.8, 26 + (i * 7) % 5, 5.2)], 0.04, plastic("#0A0D10", 0.9))
    spot((0, 34, 7), (0, 6, 0), 5200, "#5F8FB8", 80, 1, 0.5)
    camera((0.2, -0.6, 2.35), (0.15, 7.0, 0.85), 22)
    setup(haze=0.03, exposure=0.7, haze_color=(0.7, 0.85, 1.0))
    return scene


VARIANTS = {
    "someone": lambda: figure((0.3, 7.35, 0), 0, 2.02),
    "closer": lambda: figure((0.1, 3.6, 0), 0, 2.0, tilt=12),
}
