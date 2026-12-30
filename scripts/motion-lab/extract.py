"""영상을 96x72 RGBA 프레임으로 풀어 experiment.mjs가 읽을 수 있게 한다.

사용: python extract.py <영상 폴더> <출력 폴더>
영상은 저장소에 넣지 않는다. clips.json의 page 주소에서 내려받아 file 이름으로 둔다.
필요: opencv-python, numpy
"""
import json
import pathlib
import sys

import cv2
import numpy as np

source, output = map(pathlib.Path, sys.argv[1:3])
output.mkdir(parents=True, exist_ok=True)
clips = json.loads((pathlib.Path(__file__).parent / "clips.json").read_text())
index = []
for clip in clips:
    video = cv2.VideoCapture(str(source / clip["file"]))
    frames = []
    while True:
        ok, image = video.read()
        if not ok:
            break
        small = cv2.resize(image, (96, 72), interpolation=cv2.INTER_AREA)
        frames.append(cv2.cvtColor(small, cv2.COLOR_BGR2RGBA))
    np.stack(frames).tofile(output / f"{clip['id']}.raw")
    index.append({"id": clip["id"], "fps": video.get(cv2.CAP_PROP_FPS), "frames": len(frames)})
(output / "index.json").write_text(json.dumps(index))
