"""한 방만 빠르게 그려 본다. python draft.py lobby [표본] [크기] [나올 파일] [이상현상]"""
import importlib, sys, time
import kit
name, samples, scale, out = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
module = importlib.import_module(name)
t = time.time()
module.build()
if len(sys.argv) > 5:
    module.VARIANTS[sys.argv[5]]()
scene = kit.bpy.context.scene
scene.cycles.samples = samples
scene.render.resolution_x, scene.render.resolution_y = round(1280 * scale), round(720 * scale)
print("build", round(time.time() - t, 1))
t = time.time()
kit.render(out)
print("render", round(time.time() - t, 1))
