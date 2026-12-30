"""NIGHT SHIFT의 방을 짓는 부품. 모든 모양과 재질을 코드로 만든다. 단위는 미터, y가 카메라에서 멀어지는 쪽, z가 위다."""
import math, random
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[3]
FONTS = ROOT / "node_modules/pretendard/dist/public/static"
D = math.radians


# ── 장면 ────────────────────────────────────────────────────────────────
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _fonts.clear()
    scene = bpy.context.scene
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    scene.world = world
    return scene


def ambient(color, strength):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength


def camera(loc, look, lens=17.0, roll=0.0):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.sensor_width = 36
    cam.clip_start = 0.05
    ob = add("cam", cam)
    ob.location = loc
    ob.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.rotation_euler.rotate_axis("Z", D(roll))
    bpy.context.scene.camera = ob
    return ob


def add(name, data, parent=None):
    ob = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(ob)
    if parent:
        ob.parent = parent
    return ob


def group(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = add(name, None, parent)
    ob.location = loc
    ob.rotation_euler = [D(a) for a in rot]
    return ob


def everything(ob):
    return [ob, *ob.children_recursive]


def hide(ob, on=True):
    for each in everything(ob):
        each.hide_render = on


# ── 재질 ────────────────────────────────────────────────────────────────
_mats = {}


class Nodes:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.n = self.tree.nodes
        self.bsdf = self.n["Principled BSDF"]
        self.coord = self.new("ShaderNodeTexCoord")

    def new(self, kind, **values):
        node = self.n.new(kind)
        for key, value in values.items():
            if hasattr(node, key):
                setattr(node, key, value)
            else:
                node.inputs[key.replace("_", " ")].default_value = value
        return node

    def link(self, a, b):
        self.tree.links.new(a, b)

    def set(self, **values):
        names = dict(rough="Roughness", metal="Metallic", spec="Specular IOR Level", trans="Transmission Weight", ior="IOR", alpha="Alpha", coat="Coat Weight", coat_rough="Coat Roughness", emit="Emission Strength", sss="Subsurface Weight", sheen="Sheen Weight")
        for key, value in values.items():
            self.bsdf.inputs[names[key]].default_value = value

    def color(self, value, slot="Base Color"):
        self.bsdf.inputs[slot].default_value = (*value, 1)

    def noise(self, scale, detail=6, rough=0.55, space="Object", stretch=(1, 1, 1)):
        mapping = self.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = stretch
        self.link(self.coord.outputs[space], mapping.inputs[0])
        tex = self.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = detail
        tex.inputs["Roughness"].default_value = rough
        self.link(mapping.outputs[0], tex.inputs["Vector"])
        return tex.outputs[0]

    def ramp(self, value, lo, hi, a=0.0, b=1.0):
        node = self.new("ShaderNodeMapRange")
        node.clamp = True
        self.link(value, node.inputs[0])
        for i, v in enumerate((lo, hi, a, b)):
            node.inputs[i + 1].default_value = v
        return node.outputs[0]

    def mix(self, factor, a, b):
        node = self.new("ShaderNodeMix")
        node.data_type = "RGBA"
        if hasattr(factor, "is_output"):
            self.link(factor, node.inputs[0])
        else:
            node.inputs[0].default_value = factor
        for slot, value in ((6, a), (7, b)):
            if hasattr(value, "is_output"):
                self.link(value, node.inputs[slot])
            else:
                node.inputs[slot].default_value = (*value, 1)
        return node.outputs[2]

    def math(self, op, a, b=0.0):
        node = self.new("ShaderNodeMath")
        node.operation = op
        for i, value in enumerate((a, b)):
            if hasattr(value, "is_output"):
                self.link(value, node.inputs[i])
            else:
                node.inputs[i].default_value = value
        return node.outputs[0]

    def crevice(self, distance=0.25):
        """구석에 모인 때."""
        node = self.new("ShaderNodeAmbientOcclusion")
        node.samples = 6
        node.inputs["Distance"].default_value = distance
        return node.outputs["AO"]

    def bump(self, height, strength, distance=0.01):
        node = self.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = strength
        node.inputs["Distance"].default_value = distance
        self.link(height, node.inputs["Height"])
        self.link(node.outputs[0], self.bsdf.inputs["Normal"])


def shade(c, k):
    return tuple(max(0, min(1, v * k)) for v in c)


def rgb(text):
    """#RRGGBB를 선형 색으로."""
    out = []
    for i in (1, 3, 5):
        v = int(text[i : i + 2], 16) / 255
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def cached(make):
    def run(*args, **kw):
        key = (make.__name__, args, tuple(sorted(kw.items())))
        if key not in _mats:
            _mats[key] = make(*args, **kw)
        return _mats[key]

    return run


@cached
def paint(color, rough=0.55, wear=0.35, grain=0.05, metal=0.0, dirt=0.5):
    """칠한 면. 얼룩, 구석의 때, 고르지 않은 윤기."""
    m = Nodes("paint")
    c = rgb(color)
    blot = m.ramp(m.noise(1.7, 8, 0.65), 0.35, 0.72)
    base = m.mix(m.math("MULTIPLY", blot, wear), c, shade(c, 0.55))
    ao = m.ramp(m.crevice(0.3), 0.35, 0.95, dirt, 0)
    m.link(m.mix(ao, base, shade(c, 0.16)), m.bsdf.inputs["Base Color"])
    m.link(m.ramp(m.noise(5, 5), 0.3, 0.7, max(0.05, rough - 0.14), min(1, rough + 0.14)), m.bsdf.inputs["Roughness"])
    m.set(metal=metal)
    if grain:
        m.bump(m.noise(90, 3), grain, 0.004)
    return m.mat


@cached
def wall(top, bottom=None, split=1.15, stripe=None, stain=0.5):
    """허리 높이에서 색이 갈리는 벽. 위에서 흘러내린 물 자국이 있다."""
    m = Nodes("wall")
    geo = m.new("ShaderNodeNewGeometry")
    xyz = m.new("ShaderNodeSeparateXYZ")
    m.link(geo.outputs["Position"], xyz.inputs[0])
    z = xyz.outputs[2]
    a = rgb(top)
    color = m.mix(0, a, a)
    if bottom:
        color = m.mix(m.math("LESS_THAN", z, split), a, rgb(bottom))
        if stripe:
            band = m.math("MULTIPLY", m.math("GREATER_THAN", z, split), m.math("LESS_THAN", z, split + 0.05))
            color = m.mix(band, color, rgb(stripe))
    blot = m.ramp(m.noise(0.9, 9, 0.7), 0.42, 0.75, 0, 0.45)
    drip = m.ramp(m.noise(6, 6, 0.6, stretch=(1, 1, 0.05)), 0.52, 0.78, 0, stain)
    color = m.mix(blot, color, shade(a, 0.45))
    color = m.mix(m.math("MULTIPLY", drip, m.ramp(z, 0.6, 3.0)), color, (0.05, 0.04, 0.025))
    ao = m.ramp(m.crevice(0.5), 0.4, 0.98, 0.7, 0)
    m.link(m.mix(ao, color, shade(a, 0.12)), m.bsdf.inputs["Base Color"])
    m.link(m.ramp(m.noise(3, 5), 0.3, 0.7, 0.42, 0.75), m.bsdf.inputs["Roughness"])
    m.bump(m.noise(140, 4), 0.12, 0.004)
    return m.mat


@cached
def tiles(a, b, size=0.45, rough=0.22, gap=0.006, scuff=0.5, checker=False):
    """바닥 타일. 장마다 색이 조금 다르고 지나다닌 길이 닳아 있다."""
    m = Nodes("tiles")
    geo = m.new("ShaderNodeNewGeometry")
    brick = m.new("ShaderNodeTexBrick")
    brick.offset = 0
    brick.squash = 1
    m.link(geo.outputs["Position"], brick.inputs["Vector"])
    for name, value in dict(Scale=1, Mortar_Size=gap, Mortar_Smooth=0.3, Brick_Width=size, Row_Height=size, Bias=0).items():
        brick.inputs[name.replace("_", " ")].default_value = value
    brick.inputs["Color1"].default_value = (*rgb(a), 1)
    brick.inputs["Color2"].default_value = (*rgb(b), 1)
    brick.inputs["Mortar"].default_value = (*shade(rgb(a), 0.12), 1)
    color = brick.outputs["Color"]
    if checker:
        ch = m.new("ShaderNodeTexChecker")
        m.link(geo.outputs["Position"], ch.inputs["Vector"])
        ch.inputs["Scale"].default_value = 1 / size
        ch.inputs[1].default_value = (*rgb(a), 1)
        ch.inputs[2].default_value = (*rgb(b), 1)
        color = m.mix(brick.outputs["Fac"], ch.outputs[0], shade(rgb(a), 0.15))
    speck = m.ramp(m.noise(260, 2), 0.6, 0.72, 0, 0.35)
    color = m.mix(speck, color, shade(rgb(b), 0.35))
    dirt = m.ramp(m.noise(0.8, 10, 0.7), 0.45, 0.8, 0, scuff)
    color = m.mix(dirt, color, (0.03, 0.026, 0.02))
    ao = m.ramp(m.crevice(0.4), 0.4, 0.95, 0.75, 0)
    m.link(m.mix(ao, color, (0.012, 0.011, 0.01)), m.bsdf.inputs["Base Color"])
    worn = m.ramp(m.noise(2.2, 8, 0.65), 0.32, 0.7, rough * 0.55, rough + 0.32)
    m.link(m.math("ADD", worn, m.math("MULTIPLY", brick.outputs["Fac"], 0.5)), m.bsdf.inputs["Roughness"])
    m.bump(m.math("SUBTRACT", m.math("MULTIPLY", m.noise(14, 4), 0.12), brick.outputs["Fac"]), 0.25, 0.003)
    return m.mat


@cached
def concrete(color="#7C7A74", rough=0.8, crack=0.6, wet=0.0):
    m = Nodes("concrete")
    c = rgb(color)
    geo = m.new("ShaderNodeNewGeometry")
    big = m.ramp(m.noise(0.7, 10, 0.68), 0.36, 0.72)
    color_ = m.mix(big, shade(c, 1.1), shade(c, 0.5))
    vor = m.new("ShaderNodeTexVoronoi")
    vor.feature = "DISTANCE_TO_EDGE"
    warp = m.new("ShaderNodeVectorMath")
    warp.operation = "ADD"
    n = m.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.6
    m.link(geo.outputs["Position"], n.inputs["Vector"])
    m.link(geo.outputs["Position"], warp.inputs[0])
    m.link(n.outputs["Color"], warp.inputs[1])
    m.link(warp.outputs[0], vor.inputs["Vector"])
    vor.inputs["Scale"].default_value = 0.42
    line = m.ramp(vor.outputs["Distance"], 0.0, 0.006, crack, 0)
    color_ = m.mix(line, color_, (0.01, 0.01, 0.01))
    ao = m.ramp(m.crevice(0.5), 0.4, 0.95, 0.7, 0)
    m.link(m.mix(ao, color_, shade(c, 0.1)), m.bsdf.inputs["Base Color"])
    puddle = m.ramp(m.noise(0.55, 4, 0.5), 0.5, 0.6, 0, wet)
    m.link(m.math("SUBTRACT", m.ramp(m.noise(4, 6), 0.3, 0.7, rough - 0.15, rough + 0.1), m.math("MULTIPLY", puddle, rough - 0.05)), m.bsdf.inputs["Roughness"])
    m.bump(m.noise(40, 8, 0.7), 0.25 * (1 - wet * 0.6), 0.008)
    return m.mat


@cached
def metal(color="#A9ADB0", rough=0.32, brushed=True, worn=0.4):
    m = Nodes("metal")
    c = rgb(color)
    m.link(m.mix(m.ramp(m.noise(3, 8), 0.4, 0.75, 0, worn), c, shade(c, 0.35)), m.bsdf.inputs["Base Color"])
    m.set(metal=1)
    grain = m.noise(30, 3, stretch=(1, 1, 0.02) if brushed else (1, 1, 1))
    m.link(m.ramp(grain, 0.3, 0.7, rough - 0.1, rough + 0.16), m.bsdf.inputs["Roughness"])
    m.bump(grain, 0.04, 0.002)
    return m.mat


@cached
def plastic(color, rough=0.4, spec=0.5):
    m = Nodes("plastic")
    m.color(rgb(color))
    m.link(m.ramp(m.noise(8, 5), 0.3, 0.7, max(0.05, rough - 0.1), rough + 0.12), m.bsdf.inputs["Roughness"])
    m.set(spec=spec)
    return m.mat


@cached
def wood(a="#7B5A3A", b="#4A3220", rough=0.42, scale=1.0, axis="x"):
    m = Nodes("wood")
    stretch = (0.12, 1, 1) if axis == "x" else (1, 0.12, 1) if axis == "y" else (1, 1, 0.12)
    grain = m.noise(16 * scale, 9, 0.62, stretch=stretch)
    m.link(m.mix(m.ramp(grain, 0.36, 0.64), rgb(a), rgb(b)), m.bsdf.inputs["Base Color"])
    m.link(m.ramp(grain, 0.3, 0.7, rough - 0.08, rough + 0.14), m.bsdf.inputs["Roughness"])
    m.bump(grain, 0.06, 0.002)
    return m.mat


@cached
def fabric(color, rough=0.95):
    m = Nodes("fabric")
    c = rgb(color)
    m.link(m.mix(m.ramp(m.noise(4, 8), 0.35, 0.7), shade(c, 1.15), shade(c, 0.6)), m.bsdf.inputs["Base Color"])
    m.set(rough=rough, sheen=0.25)
    m.bump(m.noise(320, 2), 0.4, 0.002)
    return m.mat


@cached
def glass(tint="#DDEBE6", rough=0.02, dirty=0.12):
    """얇은 유리. 굴절시키지 않아야 뒤쪽이 어두워지지 않는다."""
    m = Nodes("glass")
    out = m.n["Material Output"]
    clear = m.new("ShaderNodeBsdfTransparent")
    clear.inputs[0].default_value = (*rgb(tint), 1)
    gloss = m.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Roughness"].default_value = rough
    fresnel = m.new("ShaderNodeFresnel")
    fresnel.inputs[0].default_value = 1.5
    mix = m.new("ShaderNodeMixShader")
    m.link(fresnel.outputs[0], mix.inputs[0])
    m.link(clear.outputs[0], mix.inputs[1])
    m.link(gloss.outputs[0], mix.inputs[2])
    dust = m.new("ShaderNodeBsdfDiffuse")
    dust.inputs[0].default_value = (0.35, 0.36, 0.34, 1)
    top = m.new("ShaderNodeMixShader")
    m.link(m.ramp(m.noise(2.4, 8, 0.7), 0.45, 0.8, dirty * 0.2, dirty), top.inputs[0])
    m.link(mix.outputs[0], top.inputs[1])
    m.link(dust.outputs[0], top.inputs[2])
    m.link(top.outputs[0], out.inputs[0])
    return m.mat


@cached
def glow(color, strength):
    m = Nodes("glow")
    m.color((0, 0, 0))
    m.color(rgb(color), "Emission Color")
    m.set(emit=strength)
    return m.mat


@cached
def screen(path, strength=1.4):
    """그림이 나오는 모니터. UV가 0~1인 면에 쓴다."""
    m = Nodes("screen")
    tex = m.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(path))
    m.link(m.coord.outputs["UV"], tex.inputs[0])
    m.color((0.004, 0.004, 0.005))
    m.link(tex.outputs[0], m.bsdf.inputs["Emission Color"])
    m.set(emit=strength, rough=0.18)
    return m.mat


@cached
def printed(path, rough=0.6, tint=(1, 1, 1)):
    m = Nodes("printed")
    tex = m.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(path))
    m.link(m.coord.outputs["UV"], tex.inputs[0])
    m.link(m.mix(m.ramp(m.noise(3, 6), 0.4, 0.8, 0, 0.35), tex.outputs[0], (0.12, 0.1, 0.07)), m.bsdf.inputs["Base Color"])
    m.set(rough=rough)
    return m.mat


# ── 모양 ────────────────────────────────────────────────────────────────
def mesh(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=35):
    data = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(data)
    bm.free()
    for poly in data.polygons:
        poly.use_smooth = True
    data.set_sharp_from_angle(angle=D(smooth))
    if mat:
        data.materials.append(mat)
    ob = add(name, data, parent)
    ob.location = loc
    ob.rotation_euler = [D(a) for a in rot]
    return ob


def box(size, loc, mat, bevel=0.006, rot=(0, 0, 0), parent=None, name="box", seg=2):
    """loc은 가운데."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.5, affect="EDGES")
    return mesh(name, bm, mat, loc, rot, parent)


def cyl(r, h, loc, mat, r2=None, rot=(0, 0, 0), parent=None, name="cyl", seg=40, bevel=0.004):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel:
        rims = [e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)]
        bmesh.ops.bevel(bm, geom=rims, offset=min(bevel, r * 0.4, h * 0.4), segments=2, profile=0.5, affect="EDGES")
    return mesh(name, bm, mat, loc, rot, parent)


def ball(r, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, name="ball", seg=32):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return mesh(name, bm, mat, loc, rot, parent, smooth=180)


def lathe(profile, loc, mat, rot=(0, 0, 0), parent=None, name="lathe", seg=48, smooth=40):
    """(반지름, 높이)를 돌려 만든 그릇과 받침."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((math.cos(i / seg * math.tau) * r, math.sin(i / seg * math.tau) * r, z)) for i in range(seg)] if r > 1e-5 else [bm.verts.new((0, 0, z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            verts = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            verts = list(dict.fromkeys(verts))
            if len(verts) > 2:
                bm.faces.new(verts)
    return mesh(name, bm, mat, loc, rot, parent, smooth)


def tube(points, r, mat, parent=None, name="tube", loc=(0, 0, 0), cyclic=False, bend=True, seg=6):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = r
    curve.bevel_resolution = seg
    curve.use_fill_caps = True
    if bend:
        spline = curve.splines.new("BEZIER")
        spline.bezier_points.add(len(points) - 1)
        for p, co in zip(spline.bezier_points, points):
            p.co = co
            p.handle_left_type = p.handle_right_type = "AUTO"
        spline.resolution_u = 10
    else:
        spline = curve.splines.new("POLY")
        spline.points.add(len(points) - 1)
        for p, co in zip(spline.points, points):
            p.co = (*co, 1)
    spline.use_cyclic_u = cyclic
    curve.materials.append(mat)
    ob = add(name, curve, parent)
    ob.location = loc
    return ob


def card(w, h, loc, mat, rot=(90, 0, 0), parent=None, name="card"):
    """UV가 있는 얇은 면. rot=(90,0,0)이면 카메라 쪽(-y)을 본다."""
    data = bpy.data.meshes.new(name)
    data.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = data.uv_layers.new()
    for loop, co in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = co
    data.materials.append(mat)
    ob = add(name, data, parent)
    ob.location = loc
    ob.rotation_euler = [D(a) for a in rot]
    return ob


_fonts = {}


def text(body, size, loc, mat, rot=(90, 0, 0), parent=None, weight="Bold", align="CENTER", depth=0.002, name="text"):
    if weight not in _fonts:
        _fonts[weight] = bpy.data.fonts.load(str(FONTS / f"Pretendard-{weight}.otf"))
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.font = _fonts[weight]
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.extrude = depth
    curve.materials.append(mat)
    ob = add(name, curve, parent)
    ob.location = loc
    ob.rotation_euler = [D(a) for a in rot]
    return ob


def cut(ob, size, loc):
    """벽에 네모난 구멍을 낸다."""
    tool = box(size, loc, None, 0, name="cut")
    tool.hide_render = True
    tool.display_type = "BOUNDS"
    mod = ob.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = tool
    mod.solver = "EXACT"
    return ob


# ── 빛 ──────────────────────────────────────────────────────────────────
def area(size, loc, look, watt, color="#FFFFFF", spread=170, name="area", parent=None):
    lamp = bpy.data.lights.new(name, "AREA")
    lamp.shape = "RECTANGLE"
    lamp.size, lamp.size_y = size
    lamp.energy = watt
    lamp.color = rgb(color)
    lamp.spread = D(spread)
    ob = add(name, lamp, parent)
    ob.location = loc
    ob.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    return ob


def point(loc, watt, color="#FFFFFF", r=0.04, name="point", parent=None):
    lamp = bpy.data.lights.new(name, "POINT")
    lamp.energy = watt
    lamp.color = rgb(color)
    lamp.shadow_soft_size = r
    ob = add(name, lamp, parent)
    ob.location = loc
    ob.visible_camera = ob.visible_glossy = False
    return ob


def spot(loc, look, watt, color="#FFFFFF", angle=60, blend=0.5, r=0.05, name="spot"):
    lamp = bpy.data.lights.new(name, "SPOT")
    lamp.energy = watt
    lamp.color = rgb(color)
    lamp.spot_size = D(angle)
    lamp.spot_blend = blend
    lamp.shadow_soft_size = r
    ob = add(name, lamp)
    ob.location = loc
    ob.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    return ob


def tube_light(loc, length=1.2, watt=22, color="#E9FFF2", axis="y", on=True, name="tube"):
    """천장에 달린 형광등. 갓, 관, 빛을 한 묶음으로."""
    g = group(name, loc, (0, 0, 90 if axis == "x" else 0))
    white = paint("#C9CBC6", 0.4, 0.3)
    box((0.2, length + 0.08, 0.06), (0, 0, 0.0), white, 0.008, parent=g)
    for x in (-0.05, 0.05):
        cyl(0.014, length, (x, 0, -0.045), glow(color, 9.0 if on else 0.0) if on else plastic("#B9BDB8", 0.2), rot=(90, 0, 0), parent=g, bevel=0)
        for y in (-length / 2, length / 2):
            box((0.03, 0.02, 0.045), (x, y, -0.04), white, 0.004, parent=g)
    if on:
        lamp = area((0.16, length), (0, 0, -0.075), (0, 0, -1), watt, color, parent=g, name="lamp")
        lamp.rotation_euler = (0, 0, 0)
    return g


def gloom(w, d, h, watt=1.6, color="#6F8FB8"):
    """불이 다 꺼져도 물건의 윤곽은 남긴다. 카메라가 어둠에 맞춰 밝기를 올린 셈이다."""
    lamp = area((w * 0.9, d * 0.9), (0, d / 2, h - 0.05), (0, d / 2, 0), watt * w * d / 3, color, name="gloom")
    lamp.visible_glossy = False
    return lamp


# ── 방 ──────────────────────────────────────────────────────────────────
def room(w, d, h, floor, walls, ceiling, sides="blrf", thick=0.2):
    """x는 -w/2~w/2, y는 0~d. 벽을 따로 돌려준다."""
    out = {"floor": box((w + 1, d + 1, thick), (0, d / 2, -thick / 2), floor, 0, name="floor")}
    if ceiling:
        out["ceiling"] = box((w + 1, d + 1, thick), (0, d / 2, h + thick / 2), ceiling, 0, name="ceiling")
    if "b" in sides:
        out["back"] = box((w + 2 * thick, thick, h), (0, d + thick / 2, h / 2), walls, 0, name="back")
    if "f" in sides:
        out["front"] = box((w + 2 * thick, thick, h), (0, -thick / 2, h / 2), walls, 0, name="front")
    if "l" in sides:
        out["left"] = box((thick, d, h), (-w / 2 - thick / 2, d / 2, h / 2), walls, 0, name="left")
    if "r" in sides:
        out["right"] = box((thick, d, h), (w / 2 + thick / 2, d / 2, h / 2), walls, 0, name="right")
    return out


def skirting(w, d, mat, h=0.1):
    for x in (-w / 2 + 0.008, w / 2 - 0.008):
        box((0.016, d, h), (x, d / 2, h / 2), mat, 0.004)
    box((w, 0.016, h), (0, d - 0.008, h / 2), mat, 0.004)


def ceiling_grid(w, d, h, panel, bar, size=0.6, skip=(), missing=()):
    """매다는 천장. missing은 빠진 칸."""
    n, m = round(w / size), round(d / size)
    ox = -n * size / 2
    for i in range(n + 1):
        box((0.024, m * size, 0.012), (ox + i * size, m * size / 2, h), bar, 0.002)
    for j in range(m + 1):
        box((n * size, 0.024, 0.012), (0, j * size, h), bar, 0.002)
    rng = random.Random(5)
    for i in range(n):
        for j in range(m):
            if (i, j) in skip or (i, j) in missing:
                continue
            tilt = rng.uniform(-0.25, 0.25)
            box((size - 0.02, size - 0.02, 0.012), (ox + (i + 0.5) * size, (j + 0.5) * size, h + 0.012), panel, 0.002, rot=(tilt, tilt, 0))
    return lambda i, j: (ox + (i + 0.5) * size, (j + 0.5) * size, h)


def panel_light(loc, watt=30, color="#EAF6FF", size=0.56, on=True, name="panel"):
    g = group(name, loc)
    box((size + 0.03, size + 0.03, 0.02), (0, 0, 0.016), paint("#D0D2CE", 0.4), 0.003, parent=g)
    box((size, size, 0.008), (0, 0, 0.002), glow(color, 3.2) if on else plastic("#A9ADA9", 0.35), 0.001, parent=g)
    if on:
        lamp = area((size, size), (0, 0, -0.012), (0, 0, -1), watt, color, parent=g, name="lamp")
        lamp.rotation_euler = (0, 0, 0)
    return g


# ── 그리기 ──────────────────────────────────────────────────────────────
def setup(samples=128, scale=1.0, look="AgX - Medium High Contrast", exposure=0.0, haze=0.0, haze_color=(0.8, 0.9, 1.0)):
    scene = bpy.context.scene
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "GPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.seed = 7
    c.max_bounces = 8
    c.diffuse_bounces = 4
    c.glossy_bounces = 4
    c.transparent_max_bounces = 12
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    c.blur_glossy = 1
    r = scene.render
    r.resolution_x, r.resolution_y = round(1280 * scale), round(720 * scale)
    r.resolution_percentage = 100
    r.image_settings.file_format = "PNG"
    r.use_persistent_data = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = look
    scene.view_settings.exposure = exposure
    if haze:
        tree = scene.world.node_tree
        node = tree.nodes.new("ShaderNodeVolumeScatter")
        node.inputs["Density"].default_value = haze
        node.inputs["Color"].default_value = (*haze_color, 1)
        node.inputs["Anisotropy"].default_value = 0.35
        tree.links.new(node.outputs[0], tree.nodes["World Output"].inputs["Volume"])
        c.volume_bounces = 0


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
