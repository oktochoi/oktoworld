"""표지 장면. python scenes.py <이름> <저장할 폴더> [표본 수] [너비]"""
import math
import os
import random
import sys
from os.path import dirname, join

sys.path.insert(0, dirname(__file__))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from kit import *  # noqa: E402,F403
from kit import _light  # noqa: E402


def maze():
    """벽이 높은 미로의 밤. 두 불빛이 서로 다른 길로 달리고 끝에 출구가 빛난다."""
    sky("#0b1230", 0.25)
    rnd = random.Random(5)
    n = 13
    grid = [[1] * n for _ in range(n)]
    stack, grid[1][1] = [(1, 1)], 0
    while stack:
        x, y = stack[-1]
        near = [(dx, dy) for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)) if 0 < x + dx < n - 1 and 0 < y + dy < n - 1 and grid[y + dy][x + dx]]
        if not near:
            stack.pop()
            continue
        dx, dy = rnd.choice(near)
        grid[y + dy // 2][x + dx // 2] = grid[y + dy][x + dx] = 0
        stack.append((x + dx, y + dy))
    wall = mottle(mat("wall", rough=0.75, bump=0.5, scale=5), "#3a4152", "#5d6577", 3)
    top = mat("top", "#7d879c", 0.6, bump=0.3, scale=12)
    floor = mottle(mat("floor", rough=0.22, bump=0.15, scale=9), "#11141d", "#20242f", 2)
    box((0, 0, -0.05), (40, 40, 0.1), floor)
    for y in range(n):
        for x in range(n):
            if grid[y][x]:
                h = 0.85 + rnd.uniform(-0.03, 0.03)
                box((x - n // 2, y - n // 2, h / 2), (1.0, 1.0, h), wall, bevel=0.03)
                box((x - n // 2, y - n // 2, h + 0.02), (1.02, 1.02, 0.05), top, bevel=0.015)
    def cell(x, y):
        return (x - n // 2, y - n // 2)
    def path(a, b):
        seen, q = {a: None}, [a]
        for c in q:
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                e = (c[0] + d[0], c[1] + d[1])
                if e not in seen and not grid[e[1]][e[0]]:
                    seen[e] = c
                    q.append(e)
        out = [b]
        while seen[out[-1]]:
            out.append(seen[out[-1]])
        return out[::-1]
    goal = (11, 11)
    way = path((1, 1), goal)
    lime, red = mat("lime", glow="#b4ff2a", power=5), mat("red", glow="#ff3a1e", power=5)
    for who, line, color in ((lime, way[: len(way) // 2 + 1], "#c8ff4a"), (red, path((11, 1), goal)[:9], "#ff4a2e")):
        pts = [(*cell(*c), 0.1) for c in line]
        tube(pts, 0.05, who, smooth=False)
        x, y = cell(*line[-1])
        ball((x, y, 0.34), 0.24, who)
        point((x, y, 0.7), color, 110, 0.15)
    gx, gy = cell(*goal)
    gold = mat("gold", glow="#ffdc8a", power=30)
    box((gx, gy, 0.03), (0.7, 0.7, 0.04), gold)
    spot((gx, gy, 9), (gx, gy, 0), "#ffd98a", 9000, 9, 0.35)
    point((gx, gy, 0.9), "#ffcf7a", 260, 0.2)
    area((-8, 6, 12), (0, 0, 0), 6, "#8ba8ff", 2200)
    fog((18, 18, 9), (0, 0, 4.4), 0.022, "#b9c8ff")
    camera((-3.4, -6.2, 11.2), (0.45, 0.75, 0), 35, roll=-9)
    return 0.8


def nemesis():
    """작은 전투기 앞에서 거대한 기계가 눈을 뜬다."""
    sky("#05070f", 0.4)
    steel = mottle(mat("steel", rough=0.34, metal=1, bump=0.25, scale=6), "#343b4c", "#6b7488", 3)
    dark = mat("dark", "#0c0f16", 0.4, 1, bump=0.3, scale=14)
    red, hot = mat("red", glow="#ff0a1c", power=7), mat("hot", glow="#ff7a5a", power=14)
    c = Vector((0, 8, 2.6))
    ball(c, 1.45, dark)
    ball(c + Vector((0, -0.62, 0)), 1.02, mat("lens", "#2a0206", 0.05, 0, glow="#c20018", power=2.2, coat=1))
    ball(c + Vector((0, -1.5, 0)), 0.3, hot)
    for r, t, m in ((1.16, 0.09, steel), (0.78, 0.03, red), (1.42, 0.05, red)):
        torus(c + Vector((0, -1.12 if r < 1 else -0.9 if r < 1.3 else -0.5, 0)), r, t, m, (math.pi / 2, 0, 0))
    rnd = random.Random(2)
    for ring, (n, rad, ln) in enumerate(((10, 2.3, 1.75), (15, 4.05, 2.5), (18, 6.3, 3.0))):
        for i in range(n):
            a = i / n * math.tau + ring * 0.2
            at = c + Vector((math.cos(a) * rad, ring * 0.9 + rnd.uniform(-0.1, 0.1), math.sin(a) * rad))
            box(at, (ln, 0.5, 1.25 + ring * 0.32), steel, (0, -a, 0), 0.1)
            box(at + Vector((0, -0.27, 0)), (ln * 0.72, 0.06, 0.5 + ring * 0.2), dark, (0, -a, 0), 0.02)
            box(at + Vector((0, -0.31, 0)), (ln * 0.55, 0.04, 0.05), red, (0, -a, 0))
            tip = c + Vector((math.cos(a) * (rad + ln * 0.5), ring * 0.9, math.sin(a) * (rad + ln * 0.5)))
            rod(tip, tip + Vector((math.cos(a) * 0.9, -0.5, math.sin(a) * 0.9)), 0.2, dark, 0.02, 6)
    white, blue = mat("hull", "#d8e2f2", 0.25, 0.7, coat=1), mat("blue", glow="#4bb8ff", power=5)
    s = Vector((-1.15, -1.5, 0.55))
    rod(s, s + Vector((0.34, 1.15, 0.3)), 0.17, white, 0.015, 8)
    ball(s + Vector((0.12, 0.4, 0.22)), 0.11, mat("glass", "#0a1c33", 0.05, 0.5, coat=1), (0.9, 2, 0.8), (0.25, 0, -0.29))
    for k in (-1, 1):
        w = box(s + Vector((k * 0.42, 0.14, 0.02 + k * 0.1)), (0.75, 0.42, 0.035), white, (0.2, -0.28, k * -0.5 - 0.25), 0.012)
        e = s + Vector((k * 0.2, -0.08, 0.02))
        rod(e, e + Vector((-0.02, -0.16, -0.02)), 0.085, blue)
        rod(e + Vector((-0.02, -0.16, -0.02)), e + Vector((-0.16, -0.75, -0.13)), 0.045, mat("flame", glow="#1f8fff", power=3), 0.0)
    for i, (x, z) in enumerate(((-0.55, 1.35), (0.5, 1.6), (1.35, 0.7), (-2.1, 2.0), (1.9, 2.3), (0.35, 0.4))):
        y = 1.2 + i * 0.75
        ball((x, y, z), 0.1, hot)
        torus((x, y, z), 0.17, 0.02, red, (math.pi / 2, 0, 0))
    dust(150, (-5, -1, -1), (5, 7, 6), mat("spark", glow="#ff6a3c", power=12), (0.006, 0.018))
    area((-6, -3, 6), (0, 5, 2), 4, "#7fb0ff", 4200)
    area((1, -4, 9), (0, 7, 3), 3, "#dfe8ff", 1500)
    area((7, 2, 7), (0, 8, 3), 3, "#ff3a4a", 700)
    point((0, 5.2, 2.6), "#ff2a3c", 500, 0.5)
    fog((24, 22, 16), (0, 7, 3), 0.004, "#ff9aa0", 0.3)
    camera((-0.5, -5.2, 0.5), (0.15, 6, 2.35), 32, 4, (-1, -1, 0.7), roll=-4)
    return 0.3

def inkhero():
    """비 오는 밤, 먹으로 그은 지붕 아래에서 시큰둥한 문어가 비를 피한다."""
    sky("#1c2836", 0.5)
    skin = mottle(mat("skin", rough=0.28, sss=0.35, coat=0.7, bump=0.35, scale=9), "#8f2f1e", "#d0603d", 3.2, 0.36, 0.66)
    pale = mat("pale", "#e0a184", 0.35, sss=0.4, coat=0.5)
    ground = mottle(mat("wet", rough=0.07, bump=0.3, scale=2.2), "#15191d", "#2a2f33", 1.5)
    box((0, 0, -0.1), (40, 40, 0.2), ground)
    head = [((0, 0.06, 1.62), 0.92), ((0.04, 0.16, 1.95), 0.86), ((-0.05, 0.2, 2.18), 0.7), ((0, 0, 1.2), 0.72), ((0, 0, 0.9), 0.66), ((0, 0, 0.66), 0.66)]
    head += [((k * 0.3, -0.42, 1.24), 0.3) for k in (-1, 1)]
    blob(head, skin, 0.035)
    rnd = random.Random(4)
    for i in range(8):
        a = -math.pi / 2 + (i + 0.5) / 8 * math.tau
        r = 1.55 + rnd.uniform(-0.15, 0.3)
        d = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-d.y, d.x, 0)) * (1 if i % 2 else -1)
        pts = [d * 0.2 + Vector((0, 0, 0.72)), d * 0.62 + Vector((0, 0, 0.42)), d * 1.0 + Vector((0, 0, 0.14)), d * r + side * 0.12 + Vector((0, 0, 0.1)), d * (r + 0.22) + side * 0.42 + Vector((0, 0, 0.1)), d * (r - 0.02) + side * 0.62 + Vector((0, 0, 0.13)), d * (r - 0.2) + side * 0.44 + Vector((0, 0, 0.2))]
        tube(pts, 0.25, skin, [1.25, 1.05, 0.8, 0.58, 0.42, 0.3, 0.14])
        for k in range(7):
            t = k / 6
            q = d * (0.85 + (r - 0.8) * t) + side * (0.02 + 0.13 * t * t) - side * (0.15 - 0.06 * t)
            torus((q.x, q.y, 0.15 - 0.04 * t), 0.05 - 0.02 * t, 0.018, pale, (math.pi / 2 - 0.3, 0, math.atan2(side.y, side.x) + math.pi / 2))
    white, pupil = mat("eye", "#f0dfa6", 0.06, coat=1), mat("pupil", "#08060a", 0.05, coat=1)
    for k in (-1, 1):
        e = Vector((k * 0.31, -0.56, 1.25))
        ball(e, 0.2, white)
        ball(e + Vector((0.01, -0.165, -0.035)), 0.1, pupil, (1.05, 0.5, 0.42))
        # 반쯤 감은 눈꺼풀과 눈두덩
        lid = ball(e + Vector((0, -0.008, 0.012)), 0.222, skin, (1, 1, 1))
        cut = box(e + Vector((0, -0.3, -0.27)), (1, 1, 0.6), skin)
        mod = lid.modifiers.new("c", "BOOLEAN")
        mod.operation, mod.object = "DIFFERENCE", cut
        cut.hide_render = True
        tube([e + Vector((-k * 0.24, -0.15, 0.13)), e + Vector((0, -0.25, 0.22)), e + Vector((k * 0.26, -0.1, 0.25))], 0.06, skin, [0.8, 1.1, 0.7])
    tube([(-0.17, -0.63, 0.84), (0, -0.675, 0.865), (0.17, -0.63, 0.84)], 0.024, mat("lip", "#3a0d0c", 0.3), [0.5, 1, 0.5])
    ink = mat("ink", "#020306", 0.06, coat=1, bump=0.25, scale=5)
    arc = [(-2.35, -0.2, 0.05), (-2.5, -0.15, 1.2), (-1.9, -0.1, 2.75), (-0.5, -0.05, 3.5), (1.1, -0.1, 3.35), (2.25, -0.15, 2.3), (2.5, -0.2, 0.9), (2.35, -0.2, 0.05)]
    tube(arc, 0.24, ink, [0.9, 1.15, 0.95, 1.2, 1, 1.2, 0.95, 0.7])
    for i in range(16):
        a = rnd.uniform(0, math.pi)
        ball((math.cos(a) * rnd.uniform(2.5, 2.9), -0.2, 0.2 + math.sin(a) * rnd.uniform(3.1, 3.7)), rnd.uniform(0.03, 0.08), ink)
    water = mat("water", "#dfeeff", 0.02, glass=1, ior=1.33)
    streak = mat("streak", "#cfe4ff", 0.1, glow="#a8cdf5", power=0.5, alpha=0.5)
    for _ in range(260):
        x, y, z = rnd.uniform(-5, 5), rnd.uniform(-1.6, 5), rnd.uniform(0, 6)
        if abs(x) < 2.5 and y < 1.4 and z < 3.6:
            continue
        rod((x, y, z), (x + 0.02, y, z + rnd.uniform(0.2, 0.5)), 0.007, streak, 0.001, 6)
    for _ in range(60):
        a = rnd.uniform(0.15, math.pi - 0.15)
        ball((math.cos(a) * 2.4, rnd.uniform(-0.4, 0.1), 0.35 + math.sin(a) * 3.35 + rnd.uniform(0, 0.25)), rnd.uniform(0.02, 0.05), water)
    for _ in range(45):
        torus((rnd.uniform(-4.5, 4.5), rnd.uniform(-2.5, 3), 0.005), rnd.uniform(0.06, 0.2), 0.006, water)
    area((-4.5, -4.5, 5), (0, 0, 1.3), 2.5, "#ffd6a8", 620)
    area((5, 3, 5), (0, 0, 1.6), 3, "#5f9dff", 1100)
    area((-4, 5, 3), (0, 0, 2), 2, "#8fc0ff", 500)
    fog((24, 16, 9), (0, 3, 4), 0.02, "#a9c4e4")
    camera((0.35, -7.9, 1.35), (0.02, 0, 1.68), 44, 2.4, (0, -0.7, 1.25))
    return 0.35


def museum():
    """자정의 미술관. 보석에 손을 뻗은 도둑 뒤로 조금 전의 자신이 푸르게 남아 있다."""
    sky("#070b1c", 0.5)
    marble = mottle(mat("marble", rough=0.08, coat=0.5), "#1b2036", "#2c3350", 1.2)
    pale = mottle(mat("pale", rough=0.1, coat=0.5), "#8e93a8", "#c3c6d4", 1.2)
    for x in range(-7, 8):
        for y in range(-4, 14):
            box((x * 1.2, y * 1.2, -0.05), (1.19, 1.19, 0.1), pale if (x + y) % 2 else marble)
    wall, gold = mat("wall", "#232a52", 0.7, bump=0.1), mat("gold", "#c8963c", 0.25, 1)
    stone = mat("stone", "#b9bccb", 0.45, bump=0.15, scale=6)
    for k in (-1, 1):
        box((k * 5.3, 6, 4), (0.3, 30, 8), wall)
        for i in range(6):
            y = i * 3.1 - 1
            rod((k * 4.4, y, 0.3), (k * 4.4, y, 6), 0.34, stone, 0.29, 32)
            box((k * 4.4, y, 0.15), (0.95, 0.95, 0.3), stone, bevel=0.04)
            box((k * 4.4, y, 6.1), (0.95, 0.95, 0.3), stone, bevel=0.04)
            at = (k * 5.12, y + 1.55, 2.5)
            box(at, (0.08, 1.5, 1.9), gold, bevel=0.03)
            box((k * 5.07, y + 1.55, 2.5), (0.06, 1.25, 1.65), mottle(mat("p", rough=0.5), ("#5a2233", "#23475c", "#6b5426")[i % 3], "#141627", 2.5))
            spot((k * 3.9, y + 1.55, 4.6), at, "#ffc278", 130, 42, 0.7)
    box((0, 16.5, 4), (11, 0.3, 8), wall)
    # 뒤쪽의 둥근 창과 달빛
    ball((0, 16.3, 4.1), 1.7, mat("moon", glow="#9fc0ff", power=5), (1, 0.02, 1))
    for a in range(4):
        d = Vector((math.cos(a * math.pi / 4), 0, math.sin(a * math.pi / 4))) * 1.72
        rod(Vector((0, 16.2, 4.1)) - d, Vector((0, 16.2, 4.1)) + d, 0.05, wall)
    torus((0, 16.2, 4.1), 1.72, 0.12, stone, (math.pi / 2, 0, 0))
    area((0, 15.5, 6.5), (0, 2, 0), 3, "#7fa6ff", 1500)
    box((1.35, 0.6, 0.55), (0.95, 0.95, 1.1), stone, bevel=0.03)
    box((1.35, 0.6, 1.13), (1.08, 1.08, 0.08), gold, bevel=0.02)
    ball((1.35, 0.6, 1.2), 0.22, mat("velvet", "#5b0f22", 0.9), (1, 1, 0.35))
    gem = mat("gem", "#ff5e9a", 0.0, glass=1, ior=2.2, glow="#ff3d82", power=0.9)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.24, radius2=0.0, depth=0.3, location=(1.35, 0.6, 1.4), rotation=(math.pi, 0, 0.3))
    put(gem, False)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.24, radius2=0.14, depth=0.1, location=(1.35, 0.6, 1.6), rotation=(0, 0, 0.3))
    put(gem, False)
    point((1.35, 0.25, 1.5), "#ff5f97", 45, 0.1)
    spot((1.35, 0.4, 6.5), (1.35, 0.6, 1.2), "#ffe6c0", 900, 16, 0.5)
    coat, hat = mat("coat", "#0c0f1c", 0.55), mat("hat", "#0a0c16", 0.6)
    person((0.38, 0.5, 0), coat, 1.85, 0.0, 0.1, ((-0.33, 0.12), (0.34, 0.62)), 0.22, hat, coat)
    for i, (x, y, a) in enumerate(((-0.85, 0.9, 0.42), (-1.95, 1.35, 0.26), (-2.95, 1.85, 0.15))):
        g = mat("ghost", "#0f7fd0", 0.2, glow="#128fff", power=0.75 - i * 0.12, alpha=a)
        person((x, y, 0), g, 1.85, 0.15, 0.14, ((-0.36, 0.3), (0.38, 0.35)), 0.34 if i % 2 else 0.2, g, g)
        point((x, y - 0.6, 1.1), "#1f9dff", 16 - i * 4, 0.4)
    for i in range(3):
        torus((-1.5, 2.6, 1.2), 2.5 + i * 0.1, 0.005 if i else 0.011, mat("ring", glow="#4fd0ff", power=3), (math.pi / 2, 0, 0.1))
    area((3, -5, 4), (0.5, 0.5, 1), 2, "#ffcfa0", 170)
    fog((12, 26, 9), (0, 7, 4), 0.022, "#a9b9ff")
    camera((-0.7, -5.6, 1.45), (-0.12, 1, 1.42), 36, 2.6, (0.5, 0.5, 1.3))
    return 0.5


def xraymat(color, density=1.0):
    """엑스선처럼 두꺼울수록 짙어지는 재질. 겉은 투명하고 속이 빛을 먹는다."""
    m = bpy.data.materials.new("x")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.remove(t.nodes["Principled BSDF"])
    tr, v = t.nodes.new("ShaderNodeBsdfTransparent"), t.nodes.new("ShaderNodeVolumeAbsorption")
    v.inputs["Color"].default_value = (*rgb(color), 1)
    v.inputs["Density"].default_value = density
    # 비스듬히 지나는 가장자리는 벽을 길게 뚫으므로 더 짙다
    lw, mx = t.nodes.new("ShaderNodeLayerWeight"), t.nodes.new("ShaderNodeMix")
    lw.inputs["Blend"].default_value = 0.22
    mx.data_type = "RGBA"
    k = min(1, 0.35 * density)
    mx.inputs["A"].default_value = (1, 1, 1, 1)
    mx.inputs["B"].default_value = (*[1 - (1 - v) * k for v in rgb(color)], 1)
    t.links.new(lw.outputs["Facing"], mx.inputs["Factor"])
    t.links.new(mx.outputs["Result"], tr.inputs["Color"])
    out = t.nodes["Material Output"]
    t.links.new(tr.outputs[0], out.inputs["Surface"])
    t.links.new(v.outputs[0], out.inputs["Volume"])
    return m


def xray():
    """검색대 화면에 비친 가방. 고무 오리와 두리안, 찻주전자가 겹쳐 보인다. 모두 게임 속 물건이다."""
    s = bpy.context.scene
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.cycles.transparent_max_bounces = 64
    s.cycles.max_bounces = 64
    sky("#f3f7f5", 1.0)
    org, blue, green, steel = xraymat("#ffa636", 2.3), xraymat("#4f93ee", 3.0), xraymat("#58cc62", 2.4), xraymat("#2a4a94", 9)
    shell = xraymat("#a9cfe6", 0.28)
    # 가방: 둘레, 바퀴, 손잡이
    def case(w, h, d, m, b):
        bpy.ops.mesh.primitive_cube_add(size=1)
        bpy.context.object.scale = (w, d, h)
        bpy.ops.object.transform_apply(scale=True)
        return put(m, True, b)
    case(7.6, 5.2, 2.0, shell, 0.55)
    case(7.3, 4.9, 1.8, shell, 0.45)
    for x in (-2.6, 2.6):
        rod((x, -0.35, -2.85), (x, 0.35, -2.85), 0.33, steel)
        rod((x, -0.4, -2.85), (x, 0.4, -2.85), 0.1, steel)
        tube([(x * 0.38, 0, 2.5), (x * 0.38, 0, 3.6)], 0.09, steel, smooth=False)
    tube([(-1.0, 0, 3.55), (1.0, 0, 3.55)], 0.16, steel, smooth=False)
    for z in (-2.35, 2.35):
        tube([(-3.5, 0, z), (3.5, 0, z)], 0.045, steel, smooth=False)
    for x in (-1.25, 1.25):
        tube([(x, 0.6, -2.3), (x, 0.6, 2.3)], 0.05, steel, smooth=False)
    # 두리안
    c = Vector((-2.05, 0, 0.75))
    ball(c, 1.0, org, (1, 0.55, 1.12))
    for i in range(170):
        z = 1 - 2 * (i + 0.5) / 170
        r, a = math.sqrt(1 - z * z), i * 2.39996
        d = Vector((r * math.cos(a), r * math.sin(a) * 0.9, z * 1.12))
        rod(c + d * 0.97, c + d * 1.24, 0.12, org, 0.0, 6)
    for k in (-1, 0, 1):
        ball(c + Vector((k * 0.36, 0, k * 0.14)), 0.34, org, (0.8, 0.8, 1.3))
    tube([c + Vector((0, 0, 1.1)), c + Vector((0.08, 0, 1.5))], 0.1, org)
    # 고무 오리
    d = Vector((1.9, 0, 0.55))
    ball(d, 0.85, green, (1.2, 0.85, 0.82))
    ball(d + Vector((0.55, 0, 0.98)), 0.56, green)
    ball(d + Vector((1.15, 0, 0.93)), 0.24, org, (1.3, 1, 0.5))
    rod(d + Vector((-0.7, 0, 0.2)), d + Vector((-1.35, 0, 0.72)), 0.42, green, 0.05)
    ball(d + Vector((-0.1, -0.5, 0.05)), 0.5, green, (1.1, 0.3, 0.7))
    ball(d + Vector((0.72, -0.4, 1.12)), 0.08, steel)
    ball(d + Vector((0, 0, -0.55)), 0.2, steel, (1, 1, 0.4))
    # 게임기와 그 안의 부품
    g = Vector((0.5, 0.1, -1.35))
    box(g, (3.3, 0.35, 1.25), blue, (0, -0.1, 0), 0.25)
    box(g + Vector((0, 0, 0)), (1.75, 0.2, 0.95), blue, (0, -0.1, 0), 0.03)
    for k in (-1, 1):
        rod(g + Vector((k * 1.28, -0.2, 0.18 + k * 0.13)), g + Vector((k * 1.28, 0.2, 0.18 + k * 0.13)), 0.2, steel)
    rnd = random.Random(3)
    for _ in range(26):
        box(g + Vector((rnd.uniform(-0.8, 0.8), 0, rnd.uniform(-0.36, 0.36))), (rnd.uniform(0.08, 0.3), 0.08, rnd.uniform(0.06, 0.2)), steel, (0, -0.1, 0))
    tube([g + Vector((1.6, 0, -0.2)), (2.9, 0, -1.9), (3.25, 0, -1.0), (2.75, 0, -0.75), (2.55, 0, -1.35), (3.1, 0, -1.6)], 0.05, steel)
    # 찻주전자
    p = Vector((-2.15, 0.35, -1.4))
    ball(p, 0.66, blue, (1.1, 1, 0.88))
    ball(p, 0.58, blue, (1.1, 1, 0.88))
    tube([p + Vector((0.55, 0, -0.1)), p + Vector((1.0, 0, 0.1)), p + Vector((1.15, 0, 0.55))], 0.12, blue, [1.3, 1, 0.7])
    torus(p + Vector((-0.75, 0, 0.05)), 0.34, 0.07, blue, (math.pi / 2, 0, 0))
    ball(p + Vector((0, 0, 0.66)), 0.12, steel)
    # 바나나와 열쇠
    tube([(-0.55, 0.3, 1.9), (0.1, 0.3, 1.25), (0.75, 0.3, 1.1), (1.05, 0.3, 1.3)], 0.25, org, [0.35, 1.1, 1, 0.3])
    torus((0.15, -0.4, 0.25), 0.22, 0.04, steel, (math.pi / 2, 0, 0))
    for a in (-0.5, 0.05, 0.6):
        q = Vector((0.15 + math.sin(a) * 0.25, -0.4, 0.25 - math.cos(a) * 0.25))
        e = q + Vector((math.sin(a) * 0.6, 0, -math.cos(a) * 0.6))
        rod(q, e, 0.045, steel)
        box(e, (0.16, 0.05, 0.1), steel, (0, a, 0))
    camera((0, -40, 0.1), (0, 0, 0.1), 176, roll=-5)
    return 0, 0


def laser():
    """붉은 광선이 얽힌 복도를 한 사람이 몸을 기울여 지나간다."""
    plain()
    sky("#050912", 0.3)
    panel = mottle(mat("panel", rough=0.3, metal=0.8, bump=0.1), "#1d2836", "#344456", 1.5)
    floor = mottle(mat("floor", rough=0.1, metal=0.3, bump=0.08, scale=4), "#0d131c", "#1b2430", 2)
    light, red, core = mat("light", glow="#7fd0f0", power=1.5), mat("red", glow="#ff0818", power=3.2), mat("core", glow="#ff6a5c", power=2.6)
    box((0, 8, -0.1), (6, 34, 0.2), floor)
    for i in range(13):
        y = i * 2.1 - 2
        for k in (-1, 1):
            box((k * 2.75, y, 1.7), (0.3, 1.96, 3.5), panel, bevel=0.05)
            box((k * 2.5, y + 1.02, 1.7), (0.3, 0.16, 3.6), panel, bevel=0.03)
            box((k * 2.1, y, 3.25), (1.3, 1.96, 0.2), panel, (0, k * 0.7, 0), 0.04)
            box((k * 2.57, y, 0.5), (0.05, 1.5, 0.05), light)
        box((0, y, 3.7), (3.3, 1.96, 0.2), panel, bevel=0.04)
        if i % 2:
            box((0, y, 3.57), (1.4, 0.18, 0.05), light)
    torus((0, 24, 1.8), 1.25, 0.12, light, (math.pi / 2, 0, 0))
    area((0, 22, 2.4), (0, 0, 1), 3, "#3f9fd0", 420)
    def beam(a, b):
        rod(a, b, 0.02, red)
        rod(a, b, 0.008, core)
        for q in (a, b):
            ball(q, 0.07, red)
    for a, b in (((-2.55, 0.1, 2.75), (2.55, 0.3, 1.72)), ((-2.55, -0.2, 0.72), (2.55, 0.3, 0.32)), ((-2.55, 0.9, 1.2), (2.55, 1.1, 2.85)), ((-1.5, 2.6, 0.02), (2.2, 2.9, 3.5)), ((2.55, 4, 0.7), (-2.55, 4.4, 2.2)), ((-2.55, 6, 1), (2.55, 6.5, 2.6)), ((-2.55, 8, 2.4), (2.55, 8, 0.8)), ((1.7, -1.5, 0.02), (2.5, -1.1, 3.1))):
        beam(a, b)
    suit = mat("suit", "#0c1119", 0.32, 0.2, coat=0.5)
    person((0.35, 0.25, 0), suit, 1.72, 0.0, -0.42, ((-0.46, 0.72), (0.2, 0.2)), 0.2)
    lime = mat("lime", glow="#c8ff3a", power=1.6)
    k = 1.72 / 1.8
    hx = 0.35 - 0.42 * 1.2 * k
    box((hx, 0.05, 1.735 * k), (0.2, 0.05, 0.05), lime, bevel=0.02)
    for a, b in (((0.02, -0.02, 1.34), (0.3, 0.02, 0.98)), ):
        rod(a, b, 0.012, lime)
    area((-2.2, -3, 2.8), (0, 0.2, 1.2), 1.2, "#9fdcff", 60)
    point((0.9, 0.7, 2.3), "#ff1028", 26, 0.3)
    point((0.2, -0.5, 0.35), "#ff1028", 9, 0.2)
    fog((6, 34, 4), (0, 8, 1.9), 0.03, "#c8e4ff", 0.5)
    camera((-0.15, -4.4, 1.15), (0.05, 2, 1.36), 30, 2.8, (0.2, 0.2, 1.3), roll=3)
    return 0.2, 0.9


def echo():
    """빛나는 구슬이 어둠 속을 달리고, 똑같은 길을 밟으며 메아리들이 쫓아온다."""
    plain()
    sky("#03040a", 0.5)
    floor = mottle(mat("floor", rough=0.16, bump=0.22, scale=7), "#0b0d18", "#171b2b", 3)
    box((0, 8, -0.05), (60, 60, 0.1), floor)
    def way(t):
        return Vector((0.9 - 2.0 * math.sin(t * 0.95) * (0.5 + t * 0.16), -1.9 + t * 1.5, 0.3))
    runs = (("#b6ff1c", 0, 1.0), ("#8a3dff", 1.7, 0.9), ("#ff2447", 3.1, 0.9), ("#12b4ff", 4.5, 0.9), ("#8a3dff", 5.9, 0.8))
    for i, (c, off, p) in enumerate(runs):
        at, r = way(off), 0.3
        # 어두운 유리 속에서 빛이 끓는다
        m = mat("m", "#000000", 0.2, glow=c, power=2.4 * p)
        t = m.node_tree
        noise, ramp = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeValToRGB")
        noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = 1.9, 8, 1.6
        e = ramp.color_ramp.elements
        k = rgb(c)
        e[0].position, e[0].color = 0.36, (*[v * 0.05 for v in k], 1)
        e[1].position, e[1].color = 0.68, (*[min(1, v + 0.35) for v in k], 1)
        e.new(0.54).color = (*k, 1)
        co = t.nodes.new("ShaderNodeTexCoord")
        t.links.new(co.outputs["Object"], noise.inputs["Vector"])
        t.links.new(noise.outputs["Fac"], ramp.inputs[0])
        t.links.new(ramp.outputs[0], t.nodes["Principled BSDF"].inputs["Emission Color"])
        ball(at, r, m)
        ball(at, r * 1.12, mat("shell", "#ffffff", 0.02, glass=1, ior=1.12))
        point(at + Vector((0, -0.1, 0.45)), c, 26 * p, 0.3)
        for w, pw, z in ((0.085, 1.3, 0.05), (0.03, 2.4, 0.09)):
            pts = [way(off + 0.05 + j * 0.13) * 1 for j in range(11)]
            tube([(q.x, q.y, z) for q in pts], w, mat("trail", "#000000", glow=c, power=pw * p), [1 - j * 0.095 for j in range(11)])
    fog((30, 30, 5), (0, 9, 2.5), 0.03, "#c6ccff", 0.3)
    dust(90, (-3, -3, 0.1), (4, 6, 2.5), mat("d", glow="#8fa0ff", power=1), (0.003, 0.008))
    area((-6, 10, 5), (0, 2, 0), 4, "#4a5cff", 260)
    camera((0.1, -4.7, 1.05), (0.25, 1.0, 0.42), 36, 1.6, (0.9, -1.9, 0.3), roll=-2)
    return 0.3, 1.0


def stars():
    """별이 쏟아지는 산. 불 켜진 텐트 옆에서 한 사람이 이어진 별을 올려다본다."""
    plain()
    sky("#02040c", 1)
    w = bpy.context.scene.world.node_tree
    bg, co, sep, ramp = w.nodes["Background"], w.nodes.new("ShaderNodeTexCoord"), w.nodes.new("ShaderNodeSeparateXYZ"), w.nodes.new("ShaderNodeValToRGB")
    w.links.new(co.outputs["Generated"], sep.inputs[0])
    w.links.new(sep.outputs["Z"], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.02, (*rgb("#c98a5a"), 1)
    e[1].position, e[1].color = 0.62, (*rgb("#050a1e"), 1)
    for q, c in ((0.07, "#6f6a7c"), (0.15, "#2c4470"), (0.3, "#12234a")):
        e.new(q).color = (*rgb(c), 1)
    # 은하수: 비스듬한 띠 안에서만 얼룩이 보인다
    mp, band, prof, noise, cl, mul, add = (w.nodes.new(n) for n in ("ShaderNodeMapping", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB", "ShaderNodeTexNoise", "ShaderNodeValToRGB", "ShaderNodeMix", "ShaderNodeMix"))
    mp.inputs["Rotation"].default_value = (0, 0.85, 0)
    mp.inputs["Location"].default_value = (0.35, 0, 0.5)
    w.links.new(co.outputs["Generated"], mp.inputs[0])
    w.links.new(mp.outputs[0], band.inputs[0])
    w.links.new(band.outputs["Z"], prof.inputs[0])
    b = prof.color_ramp.elements
    b[0].position, b[0].color = 0.5, (0, 0, 0, 1)
    b[1].position, b[1].color = 1.0, (0, 0, 0, 1)
    b.new(0.74).color = (1, 1, 1, 1)
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Roughness"].default_value = 6, 14, 0.62
    w.links.new(co.outputs["Generated"], noise.inputs["Vector"])
    w.links.new(noise.outputs["Fac"], cl.inputs[0])
    c = cl.color_ramp.elements
    c[0].position, c[0].color = 0.36, (0, 0, 0, 1)
    c[1].position, c[1].color = 0.74, (*rgb("#d9c3dc"), 1)
    c.new(0.52).color = (*rgb("#54568c"), 1)
    for n, mode, fac in ((mul, "MULTIPLY", 1), (add, "ADD", 0.75)):
        n.data_type, n.blend_type = "RGBA", mode
        n.inputs["Factor"].default_value = fac
    w.links.new(prof.outputs[0], mul.inputs["A"])
    w.links.new(cl.outputs[0], mul.inputs["B"])
    w.links.new(ramp.outputs[0], add.inputs["A"])
    w.links.new(mul.outputs["Result"], add.inputs["B"])
    w.links.new(add.outputs["Result"], bg.inputs[0])
    rnd = random.Random(8)
    tints = [mat("s", "#000000", glow=c, power=p) for c, p in (("#ffffff", 1.0), ("#b9d0ff", 0.8), ("#ffdcb0", 0.8), ("#ffffff", 0.4), ("#cfdcff", 0.25))]
    for _ in range(2600):
        x, z = rnd.uniform(-42, 42), rnd.uniform(2, 52)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.028 + 0.11 * rnd.random() ** 7, location=(x, 60, z))
        bpy.context.object.data.materials.append(rnd.choice(tints))
    lit, thread, last = mat("lit", "#000000", glow="#eaf1ff", power=2), mat("thread", "#000000", glow="#cfe86a", power=0.75), mat("last", "#000000", glow="#ffb070", power=2)
    pts = [(-17, 50, 17.5), (-11.5, 50, 25.5), (-3.2, 50, 22), (0.5, 50, 15.5), (8, 50, 18.5), (13.5, 50, 27), (5.5, 50, 31.5)]
    for i, q in enumerate(pts):
        ball(q, 0.24 if i < 6 else 0.34, lit if i < 6 else last)
        if i:
            a, b2 = Vector(pts[i - 1]), Vector(q)
            d = (b2 - a).normalized()
            rod(a + d * 0.8, b2 - d * 0.8, 0.045, thread)
    def ridge(y, base, amp, color, seed, rough=0.56, n=9, glow=True):
        r = random.Random(seed)
        h = [r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4)]
        a = 1.0
        for _ in range(n):
            out = []
            for i in range(len(h) - 1):
                out += [h[i], (h[i] + h[i + 1]) / 2 + r.uniform(-a, a)]
            h, a = out + [h[-1]], a * rough
        v, f = [], []
        for i, z in enumerate(h):
            x = -50 + 100 * i / (len(h) - 1)
            v += [(x, y, -12), (x, y, base + amp * z)]
            if i:
                f.append((2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 1))
        me = bpy.data.meshes.new("r")
        me.from_pydata(v, [], f)
        o = bpy.data.objects.new("r", me)
        bpy.context.collection.objects.link(o)
        me.materials.append(mat("r", "#000000", 1, glow=color, power=1))
    ridge(48, 6.2, 4.2, "#33456a", 21)
    ridge(42, 3.6, 3.6, "#1a2946", 5)
    ridge(34, 1.2, 2.4, "#0c1528", 14)
    hill = mottle(mat("hill", rough=0.95, bump=1, scale=9), "#0b0e12", "#1a1d1b", 6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=14, location=(1, 9, -13.9))
    put(hill)
    dark = mat("dark", "#05070b", 0.9)
    person((1.55, 8.4, 0.05), dark, 1.75, 0.3, 0.02, ((-0.28, 0.1), (0.28, 0.1)), 0.05, None, dark)
    tent = mat("tent", "#d9813a", 0.7, glow="#ff8a2e", power=0.85)
    me = bpy.data.meshes.new("tent")
    me.from_pydata([(-0.95, -0.6, 0), (0.95, -0.6, 0), (0, -0.6, 1.25), (-0.95, 1.4, 0), (0.95, 1.4, 0), (0, 1.4, 1.25)], [], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)])
    me.materials.append(tent)
    o = bpy.data.objects.new("tent", me)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = (-1.6, 8.3, 0.0), (0, 0, 0.55)
    point((-1.2, 7.1, 0.5), "#ff9a4a", 30, 0.2)
    camera((0, -2.2, 1.0), (0, 30, 9.6), 28)
    return 0.15, 0.55


def walkers():
    """불 꺼진 실험실. 걷는 법을 배우는 기계가 앞 세대의 잔해를 지나 걸어 나온다."""
    sky("#0a0e16", 0.5)
    floor = mottle(mat("floor", rough=0.14, bump=0.1, scale=5), "#14181f", "#262c36", 2)
    box((0, 10, -0.1), (60, 50, 0.2), floor)
    line = mat("line", glow="#3f6bff", power=5)
    for i in range(-9, 16):
        box((i * 0.8, -0.75, 0.003), (0.02, 0.5 if i % 5 == 0 else 0.22, 0.006), line)
    box((2, -1.05, 0.003), (30, 0.018, 0.006), line)
    box((2, 0.95, 0.003), (30, 0.018, 0.006), line)
    metal, rubber = mottle(mat("metal", rough=0.28, metal=1, bump=0.08), "#5a616e", "#9aa2b0", 5), mat("rubber", "#0b0c10", 0.6, bump=0.3, scale=40)
    def beast(at, shell, eye, pose, tilt=0.0, turn=0.0):
        root, made = Vector(at), []
        def P(x, y, z):
            c, s = math.cos(tilt), math.sin(tilt)
            x, z = x * c - z * s, x * s + z * c
            return root + Vector((x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z))
        # 몸통은 등뼈와 그 위에 덮은 판이다
        tube([P(-0.8, 0, 1.2), P(-0.2, 0, 1.26), P(0.4, 0, 1.26), P(0.95, 0, 1.3)], 0.13, rubber)
        for i, x in enumerate((-0.68, -0.34, 0.0, 0.34, 0.68)):
            b = box(P(x, 0, 1.3 + 0.03 * math.sin(i)), (0.3, 0.46 - abs(x) * 0.12, 0.34 - abs(x) * 0.08), shell, (0, -tilt, turn), 0.07)
            box(P(x + 0.17, 0, 1.27), (0.05, 0.34, 0.24), metal, (0, -tilt, turn), 0.02)
        tube([P(0.85, 0, 1.3), P(1.05, 0, 1.42), P(1.2, 0, 1.5)], 0.08, rubber)
        box(P(1.3, 0, 1.52), (0.42, 0.34, 0.3), shell, (0, -tilt + 0.15, turn), 0.08)
        h = P(1.5, 0, 1.5)
        aim = (P(2, 0, 1.47) - P(1.5, 0, 1.5)).normalized()
        rod(h - aim * 0.05, h + aim * 0.06, 0.125, metal)
        rod(h + aim * 0.05, h + aim * 0.065, 0.1, mat("lens", "#050608", 0.03, coat=1))
        rod(h + aim * 0.066, h + aim * 0.07, 0.05, eye)
        for x, s, kx, kz, fx, fz in pose:
            a, b, c = P(x, s * 0.27, 1.22), P(kx, s * 0.36, kz), P(fx, s * 0.36, fz)
            rod(a + Vector((0, -0.08, 0)), a + Vector((0, 0.08, 0)), 0.15, metal)
            rod(a, b, 0.095, shell, 0.07)
            rod(b + Vector((0, -0.09, 0)), b + Vector((0, 0.09, 0)), 0.09, metal)
            rod(b, c, 0.055, metal, 0.035)
            rod(b + (c - b) * 0.12, b + (c - b) * 0.62, 0.07, shell, 0.05)
            # 다리를 당기는 피스톤
            q = a + (b - a) * 0.25 + Vector((0.13, 0, 0))
            rod(q, b + (c - b) * 0.3 + Vector((0.07, 0, 0)), 0.022, metal)
            rod(q, q + (b - q) * 0.55 + Vector((0.05, 0, 0)), 0.038, rubber)
            ball(c, 0.085, rubber, (1.25, 1, 0.8))
    orange = mottle(mat("orange", rough=0.34, coat=0.5, bump=0.06, scale=20), "#c9480c", "#ee6a1c", 7)
    grey = mottle(mat("grey", rough=0.5, metal=0.3, bump=0.1), "#3a404c", "#59616f", 5)
    walk = ((-0.62, -1, -0.38, 0.62, -0.98, 0.07), (-0.62, 1, -0.2, 0.68, -0.42, 0.24), (0.66, -1, 1.02, 0.76, 1.12, 0.3), (0.66, 1, 0.86, 0.62, 0.4, 0.07))
    beast((-0.45, 0, 0), orange, mat("eye", glow="#c8ff4a", power=14), walk, 0, -0.42)
    dead = mat("off", glow="#ff3020", power=2.5)
    fold = ((-0.62, -1, -0.2, 0.75, -0.75, 0.55), (-0.62, 1, -1.0, 0.8, -1.3, 0.4), (0.66, -1, 1.0, 0.75, 0.5, 0.45), (0.66, 1, 0.3, 0.8, 0.9, 0.5))
    beast((-3.3, 3.2, -0.35), grey, dead, fold, -0.3, 0.5)
    beast((3.4, 3.9, -0.55), grey, dead, fold, 0.22, 2.6)
    beast((-0.6, 6.4, -0.3), grey, dead, fold, -0.35, 0.1)
    for x in (-5, -1.6, 1.8, 5.2):
        box((x, 11, 4.6), (1.9, 0.12, 0.12), mat("tube", glow="#bcd6ff", power=6))
    area((-4.5, 3.5, 4.5), (0, 0, 1), 1.6, "#7fb0ff", 900)
    area((3.5, -4.5, 4.2), (0.2, 0, 0.9), 1.6, "#ffe0bd", 420)
    area((4.5, 4.5, 3.5), (0.3, 0, 1), 1.2, "#ff9a5a", 380)
    fog((30, 22, 7), (0, 7, 3.4), 0.03, "#a9c0e8", 0.3)
    camera((1.9, -4.5, 0.85), (0.12, 0.3, 0.98), 33, 2.4, (0.5, -0.5, 1.2))
    return 0.6, 0.6


def planet():
    """고리 행성과 떠오르는 달. 멀리 블랙홀이 빛을 휘감는다."""
    sky("#010207", 1)
    def bands():
        m = mat("band", rough=0.75)
        t = m.node_tree
        co, sep, noise, add, ramp = (t.nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeTexNoise", "ShaderNodeMath", "ShaderNodeValToRGB"))
        mp = t.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (0.7, 0.7, 5)
        noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Distortion"].default_value = 1.1, 12, 0.8
        t.links.new(co.outputs["Object"], mp.inputs[0])
        t.links.new(mp.outputs[0], noise.inputs["Vector"])
        t.links.new(co.outputs["Object"], sep.inputs[0])
        mul = t.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY_ADD"
        mul.inputs[1].default_value, mul.inputs[2].default_value = 0.16, 0.18
        t.links.new(sep.outputs["Z"], mul.inputs[0])
        t.links.new(mul.outputs[0], add.inputs[0])
        sc = t.nodes.new("ShaderNodeMath")
        sc.operation = "MULTIPLY"
        sc.inputs[1].default_value = 0.62
        t.links.new(noise.outputs["Fac"], sc.inputs[0])
        t.links.new(sc.outputs[0], add.inputs[1])
        r = ramp.color_ramp.elements
        r[0].position, r[0].color = 0.2, (*rgb("#5a2a1c"), 1)
        r[1].position, r[1].color = 0.82, (*rgb("#f2d6a6"), 1)
        for q, c in ((0.34, "#b5683a"), (0.43, "#e8b37a"), (0.5, "#8d4527"), (0.57, "#f0cf9c"), (0.66, "#bf7746")):
            r.new(q).color = (*rgb(c), 1)
        t.links.new(add.outputs[0], ramp.inputs[0])
        t.links.new(ramp.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])
        return m
    tilt = (0.32, 0.38, 0)
    p = Vector((0.5, 6, 0.1))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=80, radius=2.2, location=p, rotation=tilt)
    put(bands())
    rnd = random.Random(11)
    r = 2.85
    while r < 4.9:
        w = rnd.uniform(0.02, 0.09)
        if not 3.95 < r < 4.15:
            bpy.ops.mesh.primitive_torus_add(major_radius=r + w / 2, minor_radius=w / 2, major_segments=256, minor_segments=4, location=p, rotation=tilt)
            o = bpy.context.object
            o.scale[2] = 0.05
            o.data.materials.append(mat("ring", rnd.choice(("#d9c09a", "#a98e6c", "#efe0c2", "#7d6a55")), 0.9, alpha=rnd.uniform(0.35, 0.95)))
        r += w + rnd.uniform(0.0, 0.02)
    moon = mottle(mat("moon", rough=0.95, bump=1.0, scale=3), "#6c6f78", "#b9bcc4", 3)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.62, location=(-2.35, 2.1, -1.15))
    put(moon)
    sea = mottle(mat("sea", rough=0.35, coat=0.4), "#123f86", "#3d8a5c", 2.6, 0.5, 0.56)
    ball((3.35, 3.4, 1.9), 0.3, sea)
    hole = Vector((-7.6, 22, 6.2))
    ball(hole, 1.15, mat("hole", "#000000", 1))
    for i in range(26):
        q = i / 25
        torus(hole, 1.5 + q * 1.7, 0.035, mat("disk", glow=("#fff2d0", "#ffb35a", "#ff6a2a", "#a12c14")[min(3, int(q * 4))], power=3.2 * (1 - q) + 0.4), (0.2, 0.22, 0))
    torus(hole, 1.28, 0.05, mat("halo", glow="#ffd9a0", power=4), (math.pi / 2 - 0.3, 0, 0.3))
    tints = [mat("s", glow=c, power=q) for c, q in (("#ffffff", 5), ("#bcd2ff", 4), ("#ffd9b0", 4))]
    for _ in range(900):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=abs(rnd.gauss(0, 0.05)) + 0.018, location=(rnd.uniform(-45, 45), 60, rnd.uniform(-34, 34)))
        bpy.context.object.data.materials.append(rnd.choice(tints))
    l = bpy.data.lights.new("sun", "SUN")
    l.energy, l.angle, l.color = 4.2, 0.01, rgb("#fff1dc")
    _light(l, (0, 0, 0), (0.62, 1, -0.3))
    f = bpy.data.lights.new("fill", "SUN")
    f.energy, f.use_shadow, f.color = 0.22, False, rgb("#ffe6cc")
    _light(f, (0, 0, 0), (0.1, 1, -0.5))
    camera((-0.5, -5.2, 1.0), (0, 6, 0.15), 38)
    return 0.1


def buzzer():
    """어두운 방에서 방금 초록으로 켜진 커다란 버튼."""
    sky("#070a10", 0.4)
    desk = mottle(mat("desk", rough=0.3, metal=0.9, bump=0.12, scale=30), "#1a1e26", "#2b313c", 6)
    steel, black = mat("steel", "#aab2c0", 0.22, 1), mat("black", "#0b0c10", 0.4, coat=0.6)
    box((0, 4, -0.1), (40, 40, 0.2), desk)
    rod((0, 0, 0), (0, 0, 0.3), 1.5, black, 1.36, 96)
    torus((0, 0, 0.3), 1.33, 0.07, steel)
    rod((0, 0, 0.3), (0, 0, 0.46), 1.12, mat("well", glow="#1dff55", power=1.2), 1.12, 96)
    ball((0, 0, 0.42), 1.08, mat("dome", "#1aff5c", 0.12, glass=0.35, coat=1, glow="#08e03c", power=0.28), (1, 1, 0.56))
    for i in range(8):
        a = i / 8 * math.tau + 0.2
        rod((math.cos(a) * 1.43, math.sin(a) * 1.43, 0.16), (math.cos(a) * 1.43, math.sin(a) * 1.43, 0.25), 0.045, steel, verts=6)
    for k in (-1, 1):
        rod((k * 3.0, 1.9, 0), (k * 3.0, 1.9, 0.24), 0.9, black, 0.82, 64)
        torus((k * 3.0, 1.9, 0.24), 0.8, 0.05, steel)
        ball((k * 3.0, 1.9, 0.3), 0.66, mat("off", "#3a0709", 0.12, coat=1), (1, 1, 0.5))
    tube([(0.2, 1.4, 0.1), (0.5, 2.8, 0.08), (-0.6, 4.5, 0.08), (0.8, 7, 0.08)], 0.08, black)
    point((0, 0, 1.9), "#3dff72", 40, 0.5)
    area((-4, -3, 5), (0, 0, 0.5), 1.4, "#ffffff", 260)
    area((4, 5, 4), (0, 0, 0.4), 2, "#7fa8ff", 500)
    fog((24, 24, 7), (0, 5, 3.4), 0.03, "#c8ffd6")
    camera((0.5, -4.5, 2.5), (0, 0.25, 0.42), 36, 2.8, (0, -0.7, 0.7), roll=-3)
    return 0.1, 0.8


def faces():
    """서로 마주 본 두 얼굴. 돌로 깎은 얼굴 위에 AI가 찾은 점이 빛난다.
    얼굴은 실제 사람이 아니라 MediaPipe의 표준 얼굴 모형(Apache-2.0)이고 OBJ 경로를 FACE_OBJ로 받는다."""
    sky("#080a14", 0.5)
    v, f = [], []
    for row in open(os.environ["FACE_OBJ"]):
        w = row.split()
        if row.startswith("v "):
            x, y, z = map(float, w[1:4])
            v.append((x / 7, -z / 7, y / 7))
        elif row.startswith("f "):
            f.append([int(k.split("/")[0]) - 1 for k in w[1:]])
    for x, turn, a, b, c in ((-1.25, 0.95, "#b9b4ab", "#e6e1d6", "#4f8cff"), (1.25, -0.95, "#6b2f22", "#b4563c", "#c8ff4a")):
        me = bpy.data.meshes.new("face")
        me.from_pydata(v, [], f)
        o = bpy.data.objects.new("face", me)
        bpy.context.collection.objects.link(o)
        o.location, o.rotation_euler = (x, 0, 0), (0, 0, turn)
        me.materials.append(mottle(mat("stone", rough=0.42, sss=0.1, coat=0.25, bump=0.25, scale=16), a, b, 5))
        for p in me.polygons:
            p.use_smooth = True
        d = o.modifiers.new("s", "SUBSURF")
        d.levels = d.render_levels = 3
        t = o.modifiers.new("t", "SOLIDIFY")
        t.thickness = 0.06
        bpy.context.view_layer.update()
        dot = mat("dot", glow=c, power=7)
        for i, q in enumerate(v):
            if i % 3 == 0:
                at = o.matrix_world @ (Vector(q) * 1.012 + Vector((0, -0.012, 0)))
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.0145, location=at)
                bpy.context.object.data.materials.append(dot)
    for i, z in enumerate((0.42, 0.02, -0.4)):
        rod((-0.33, -0.62 + i * 0.05, z), (0.33, -0.62 + i * 0.05, z), 0.004, mat("link", glow="#dfe7ff", power=2.5))
    area((-3.5, -3.5, 3), (-1, 0, 0), 1.2, "#dfe8ff", 130)
    area((3.5, -3.5, 3), (1, 0, 0), 1.2, "#ffe0c4", 130)
    area((0, 3.5, 1.5), (0, 0, 0), 2, "#5f7dff", 300)
    fog((14, 14, 8), (0, 2, 0), 0.02, "#b9c6ff")
    camera((0, -5.7, 0.12), (0, 0, -0.06), 50, 4, (-0.9, -0.6, 0))
    return 0.5, 0.5


if __name__ == "__main__":
    name, out = sys.argv[1:3]
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    w = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
    reset(w, w * 3 // 4, samples)
    look = globals()[name]()
    shoot(join(out, name + ".png"), *(look if isinstance(look, tuple) else (look, 0.45)))
