"""표지 장면을 짓는 데 쓰는 작은 도구. bpy(Blender 5.3)로 돌린다."""
import math
import random

import bpy
from mathutils import Vector


def reset(w=1200, h=900, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 8
    s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    return s


def sky(color, power=1.0):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*rgb(color), 1)
    bg.inputs[1].default_value = power


def rgb(h):
    if not isinstance(h, str):
        return h
    v = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


def mat(name, color="#808080", rough=0.5, metal=0.0, glow=None, power=0.0, sss=0.0, glass=0.0, coat=0.0, bump=0.0, scale=8.0, alpha=1.0, ior=1.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["IOR"].default_value = ior
    b.inputs["Transmission Weight"].default_value = glass
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Alpha"].default_value = alpha
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.4, 0.14, 0.08)
        b.inputs["Subsurface Scale"].default_value = 0.3
    if glow:
        b.inputs["Emission Color"].default_value = (*rgb(glow), 1)
        b.inputs["Emission Strength"].default_value = power
    if bump:
        noise = n.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 8
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.08
        co = n.new("ShaderNodeTexCoord")
        m.node_tree.links.new(co.outputs["Object"], noise.inputs["Vector"])
        m.node_tree.links.new(noise.outputs["Fac"], bp.inputs["Height"])
        m.node_tree.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def mottle(m, a, b, scale=4, lo=0.4, hi=0.62):
    """두 색이 얼룩지게 섞는다."""
    t = m.node_tree
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 6
    ramp = t.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = lo, hi
    ramp.color_ramp.elements[0].color = (*rgb(a), 1)
    ramp.color_ramp.elements[1].color = (*rgb(b), 1)
    co = t.nodes.new("ShaderNodeTexCoord")
    t.links.new(co.outputs["Object"], noise.inputs["Vector"])
    t.links.new(noise.outputs["Fac"], ramp.inputs[0])
    t.links.new(ramp.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def put(m, smooth=True, bevel=0.0):
    o = bpy.context.object
    o.data.materials.append(m)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width, mod.segments = bevel, 3
    if smooth and hasattr(o.data, "polygons"):
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def box(at, size, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    bpy.context.object.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return put(m, False, bevel)


def ball(at, r, m, scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=at, rotation=rot)
    bpy.context.object.scale = scale
    return put(m)


def rod(a, b, r, m, r2=None, verts=24):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2, rotation=d.to_track_quat("Z", "Y").to_euler())
    return put(m)


def torus(at, big, small, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=big, minor_radius=small, location=at, rotation=rot, major_segments=128, minor_segments=20)
    return put(m)


def tube(points, r, m, taper=None, smooth=True):
    """점을 잇는 둥근 줄기. taper는 점마다의 굵기 비율이다."""
    c = bpy.data.curves.new("t", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = "3D", r, 8, 12, True
    s = c.splines.new("NURBS" if smooth else "POLY")
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
        s.points[i].radius = taper[i] if taper else 1
    if smooth:
        s.use_endpoint_u, s.order_u = True, min(4, len(points))
    o = bpy.data.objects.new("t", c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def blob(parts, m, res=0.05):
    """메타볼. parts는 (자리, 반지름)이다."""
    # 이름이 같은 메타볼은 한 덩어리로 붙고 재질도 하나만 쓰므로 이름을 따로 준다.
    name = "blob" + "abcdefghijklmnopqrstuvwxyz"[len(bpy.data.metaballs)] + "x"
    d = bpy.data.metaballs.new(name)
    d.resolution = d.render_resolution = res
    d.threshold = 0.4
    for at, r in parts:
        e = d.elements.new()
        e.co, e.radius = at, r
    o = bpy.data.objects.new(name, d)
    bpy.context.collection.objects.link(o)
    d.materials.append(m)
    return o


def area(at, to, size, color, power, size_y=None):
    l = bpy.data.lights.new("a", "AREA")
    l.size, l.color, l.energy = size, rgb(color), power
    if size_y:
        l.shape, l.size_y = "RECTANGLE", size_y
    return _light(l, at, to)


def spot(at, to, color, power, angle=40, blend=0.5, size=0.1):
    l = bpy.data.lights.new("s", "SPOT")
    l.spot_size, l.spot_blend, l.color, l.energy, l.shadow_soft_size = math.radians(angle), blend, rgb(color), power, size
    return _light(l, at, to)


def point(at, color, power, size=0.1):
    l = bpy.data.lights.new("p", "POINT")
    l.color, l.energy, l.shadow_soft_size = rgb(color), power, size
    return _light(l, at, (0, 0, 0))


def _light(l, at, to):
    o = bpy.data.objects.new("l", l)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.visible_glossy = l.type != "POINT"
    d = Vector(to) - Vector(at)
    if d.length:
        o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o


def fog(size, at, density, color="#ffffff", aniso=0.4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.scale = size
    m = bpy.data.materials.new("fog")
    m.use_nodes = True
    n = m.node_tree
    n.nodes.remove(n.nodes["Principled BSDF"])
    v = n.nodes.new("ShaderNodeVolumeScatter")
    v.inputs["Density"].default_value = density
    v.inputs["Color"].default_value = (*rgb(color), 1)
    v.inputs["Anisotropy"].default_value = aniso
    n.links.new(v.outputs[0], n.nodes["Material Output"].inputs["Volume"])
    o.data.materials.append(m)
    return o


def camera(at, to, lens=35, fstop=None, focus=None, roll=0):
    c = bpy.data.cameras.new("c")
    c.lens = lens
    o = bpy.data.objects.new("c", c)
    bpy.context.collection.objects.link(o)
    o.location = at
    q = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y")
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis("Z", math.radians(roll))
    if fstop:
        c.dof.use_dof = True
        c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or to) - Vector(at)).length
    bpy.context.scene.camera = o
    return o


def shoot(path, exposure=0.0, bloom=0.0):
    """그린 뒤 밝은 곳의 빛을 둘레로 번지게 한다. 렌즈를 지난 사진처럼 보인다."""
    s = bpy.context.scene
    s.view_settings.exposure = exposure
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    if not bloom:
        return
    import numpy as np
    from PIL import Image, ImageFilter

    img = Image.open(path).convert("RGB")
    a = np.asarray(img, float) / 255
    peak = a.max(axis=2, keepdims=True)
    hot = Image.fromarray((a * np.clip((peak - 0.6) / 0.4, 0, 1) * 255).astype("uint8"))
    for r, k in ((0.006, 0.55), (0.022, 0.5), (0.07, 0.45)):
        g = np.asarray(hot.filter(ImageFilter.GaussianBlur(img.width * r)), float) / 255
        a = 1 - (1 - a) * (1 - np.clip(g * k * bloom, 0, 1))
    Image.fromarray((a * 255).round().astype("uint8")).save(path)


def plain():
    """빛이 세도 색이 하얗게 바래지 않는 색 변환."""
    v = bpy.context.scene.view_settings
    v.view_transform, v.look = "Standard", "None"


def person(at, m, height=1.8, turn=0.0, lean=0.0, arms=((-0.3, 0.1), (0.3, 0.1)), step=0.25, hat=None, cloak=None):
    """옷을 입은 사람의 실루엣. 메타볼이라 이음매가 없다. arms는 손의 (옆, 위) 자리다."""
    k = height / 1.8
    p = []
    def line(a, b, ra, rb, n=9):
        for i in range(n):
            t = i / (n - 1)
            p.append(([a[j] + (b[j] - a[j]) * t for j in range(3)], ra + (rb - ra) * t))
    hip, neck = (0, 0, 0.95), (lean, 0, 1.47)
    line(hip, neck, 0.2, 0.19)
    for s in (-1, 1):
        line((s * 0.1, 0, 0.95), (s * 0.12 , s * step * 0.5, 0.5), 0.15, 0.12)
        line((s * 0.12, s * step * 0.5, 0.5), (s * 0.13, s * step, 0.06), 0.12, 0.085)
        line((s * 0.13, s * step, 0.05), (s * 0.15, s * step - 0.17, 0.04), 0.085, 0.07, 4)
        hx, hz = arms[0 if s < 0 else 1]
        sh = (lean + s * 0.2, 0, 1.42)
        hand = (lean + hx * 2 if abs(hx) > 0.31 else hx + s * 0.02, -0.18, 0.85 + hz)
        el = [(sh[j] + hand[j]) / 2 for j in range(3)]
        el[0] += s * 0.09
        line(sh, el, 0.115, 0.095)
        line(el, hand, 0.095, 0.07)
        p.append((hand, 0.085))
    line((lean, 0, 1.5), (lean * 1.15, -0.01, 1.62), 0.1, 0.1, 4)
    for dz, r in ((1.68, 0.155), (1.74, 0.16)):
        p.append(((lean * 1.2, -0.02, dz), r))
    o = blob([([c * k for c in a], r * k) for a, r in p], m, 0.028)
    o.location = at
    o.rotation_euler = (0, 0, turn)
    group = [o]
    if cloak:
        c = rod((at[0], at[1], at[2] + 0.42 * k), (at[0] + lean * 0.3 * k, at[1], at[2] + 1.12 * k), 0.31 * k, cloak, 0.19 * k, 40)
        c.scale[1] = 0.8
        group.append(c)
    if hat:
        x, z = at[0] + lean * 1.2 * k * math.cos(turn), at[2] + 1.79 * k
        y = at[1] + lean * 1.2 * k * math.sin(turn)
        group += [rod((x, y, z), (x, y, z + 0.018 * k), 0.24 * k, hat), rod((x, y, z), (x, y, z + 0.15 * k), 0.135 * k, hat, 0.115 * k)]
    return group


def dust(n, lo, hi, m, r=(0.004, 0.012), seed=1):
    rnd = random.Random(seed)
    for _ in range(n):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rnd.uniform(*r), location=[rnd.uniform(lo[i], hi[i]) for i in range(3)])
        bpy.context.object.data.materials.append(m)
