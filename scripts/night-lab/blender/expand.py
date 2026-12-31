"""python expand.py OUTPUT SAMPLES SCALE room:base,event,... [room:...]"""
import sys,time,importlib
from pathlib import Path
import kit
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
for job in sys.argv[4:]:
    name,keys=job.split(':')
    build=getattr(importlib.import_module('campus' if name=='classroom' else 'fair' if name=='carousel' else 'school_rooms' if name.startswith('s_') else 'park_rooms'),name)
    for key in keys.split(','):
        path=out/f'{name}.{key}.png'
        if path.exists():continue
        t=time.time()
        build(key)
        s=kit.bpy.context.scene
        s.cycles.samples=int(sys.argv[2])
        s.cycles.max_bounces=5
        s.cycles.diffuse_bounces=2
        s.render.resolution_x,s.render.resolution_y=round(1280*float(sys.argv[3])),round(720*float(sys.argv[3]))
        kit.render(path)
        print("BAKE",name,key,round(time.time()-t,2),flush=True)
