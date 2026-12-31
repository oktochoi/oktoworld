"""A small mascot pressed against the camera cover for the simultaneous feed fault."""
from fair import *
import sys
for site in ["school","park"]:
    reset()
    camera((0,-3,1),(0,0,1),45)
    setup(exposure=.65)
    if site=="school":doll((0,0,0),scale=2.4)
    else:pong(0,0,.83,.79)
    area((2,2),(-2,-2,3),(0,0,1),72,"#FFE1BA")
    s=bpy.context.scene
    s.render.film_transparent=True
    s.render.image_settings.color_mode="RGBA"
    s.render.resolution_x=s.render.resolution_y=384
    s.cycles.samples=8
    path=Path(sys.argv[1])/(site+".png")
    render(path)
    im=Image.open(path)
    im.crop(im.getbbox()).save(path.with_suffix(".webp"),quality=89)
