"""렌더링한 장면과 게임 속 장면을 앱이 쓰는 표지(1200x900 JPG)로 맞춘다.
python covers.py <장면 폴더> <게임 화면 폴더>

게임 화면 폴더에는 1200x900으로 찍은 dont-blink.png(복도에 귀신이 선 순간)와
dont-move.png(오르빗이 붉게 눈뜬 순간)가 있어야 한다. 나머지 둘은 저장소의 게임 그림을 쓴다.
"""
import sys
from os.path import dirname, join

from PIL import Image, ImageEnhance

root = join(dirname(__file__), "..", "..")
out, games = join(root, "components", "artwork", "covers"), join(root, "public", "games")
scenes, shots = sys.argv[1:3]

# 장면 이름 -> 표지 이름
RENDERED = {
    "maze": "maze", "nemesis": "nemesis", "inkhero": "inkhero", "museum": "timethief", "xray": "airport",
    "laser": "laserescape", "echo": "echo", "stars": "constellation", "walkers": "walker", "planet": "gravity",
    "buzzer": "buzzer", "faces": "faces",
}


def save(image, name, crop=None, light=1.0):
    """crop은 (왼쪽, 위, 너비) 비율이고 높이는 4:3에 맞춘다."""
    image = image.convert("RGB")
    if crop:
        x, y, w = crop[0] * image.width, crop[1] * image.height, crop[2] * image.width
        image = image.crop((round(x), round(y), round(x + w), round(y + w * 3 / 4)))
    image = image.resize((1200, 900), Image.LANCZOS)
    if light != 1:
        image = ImageEnhance.Brightness(image).enhance(light)
    image.save(join(out, name + ".jpg"), quality=84, optimize=True, progressive=True)


for scene, name in RENDERED.items():
    save(Image.open(join(scenes, scene + ".png")), name)

save(Image.open(join(shots, "dont-blink.png")), "corridor", (0.19, 0.14, 0.62), 1.35)
save(Image.open(join(shots, "dont-move.png")), "sentinel", (0.12, 0.03, 0.76))
save(Image.open(join(games, "dont-scream.webp")), "dontscream", (0.25, 0.0, 0.6))

hall = join(games, "night-shift", "expansion", "s_hall")
view = Image.open(join(hall, "base.webp")).convert("RGB")
near = Image.open(join(hall, "near.webp")).convert("RGBA")
view.paste(near, (round(0.4109 * view.width), round(0.5431 * view.height)), near)
save(view, "monitors", (0.27, 0.18, 0.61), 1.25)
