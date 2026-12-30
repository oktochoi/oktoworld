"""한 방의 정상 모습과 모든 이상현상을 그린다.
python bake.py lobby <폴더> [표본=96] [크기=1] [이름,이름]  이미 있는 그림은 건너뛴다(이름을 주면 다시 그린다)."""
import importlib, json, sys, time
from pathlib import Path
import kit
from bpy_extras.object_utils import world_to_camera_view

name, out = sys.argv[1], Path(sys.argv[2])
samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
scale = float(sys.argv[4]) if len(sys.argv) > 4 else 1
only = sys.argv[5].split(",") if len(sys.argv) > 5 else None
out.mkdir(parents=True, exist_ok=True)
module = importlib.import_module(name)


def paint(key, change=None):
    path = out / f"{name}.{key}.png"
    if (only and key not in only) or (not only and path.exists()):
        return
    module.build()
    if change:
        change()
    scene = kit.bpy.context.scene
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = round(1280 * scale), round(720 * scale)
    t = time.time()
    kit.render(path)
    print("BAKE", key, round(time.time() - t, 1), flush=True)


paint("base")
for key, change in module.VARIANTS.items():
    paint(key, change)
for key, change in getattr(module, "REBUILD", {}).items():
    paint(key, change)

# 게임이 직접 그릴 것(시계 바늘 등)의 화면 위 자리. 0~1, 위에서 아래로.
points = getattr(module, "POINTS", None)
if points:
    module.build()
    scene = kit.bpy.context.scene
    kit.bpy.context.view_layer.update()
    place = {k: [[round(c, 5) for c in (p.x, 1 - p.y)] for p in (world_to_camera_view(scene, scene.camera, kit.Vector(v)) for v in vs)] for k, vs in points.items()}
    (out / f"{name}.points.json").write_text(json.dumps(place))
