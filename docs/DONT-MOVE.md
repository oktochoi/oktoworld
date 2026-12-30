# 절대 움직이지 마! 개발 기록

`/games/dont-move`와 글 네 편의 구조, 정한 값, 잰 값, 아직 모르는 것을 적는다.

## 구조

| 자리 | 하는 일 |
|---|---|
| `engines/vision/motion.ts` | 흑백, 블러, 노출 보정, 차이, 문턱값, 외톨이 제거, 비율. 카메라를 모르는 순수 계산 |
| `engines/vision/motion-profile.ts`, `robust.ts` | 사람마다 다른 기준과 의심 쌓기 |
| `engines/vision/motion-calibration.ts` | 자리 잡기 0.9초 → 가만히 3초 → 움직이기 2.5초 |
| `engines/vision/motion-sensor.ts` | 가림, 이탈, 흔들림을 '멈춤'으로 읽지 않기 |
| `engines/vision/motion-camera.ts` | 카메라 → 96×72 → 분석. 새 장면이 올 때만 돈다 |
| `engines/vision/pose*.ts` | 자세 모델(Worker). 볼 영역과 미션 자세에만 쓴다 |
| `engines/vision/block-metrics.ts` | MediaPipe가 Google로 보내는 사용 통계 차단 |
| `engines/vision/optical-flow.ts` | 글의 실험과 비교용. 게임 판정에는 쓰지 않는다 |
| `features/games/dont-move/controller.ts` | 규칙과 상태 전환. 화면과 시계를 모른다 |
| `features/games/dont-move/scene.ts` 등 | 3D 복도, 로봇, 소리, HUD, 결과 카드 |
| `features/articles/motion` | 글 네 편의 실험과 그림 |
| `scripts/motion-lab` | 판정 실험. 글 1·3편의 표를 다시 만든다 |

## 판정

`D = |I(t) - g·I(t-100ms)|`, `D > 12`인 픽셀 가운데 이웃 9칸 중 4칸 이상이 함께 움직인 것만 센다. 몸이 있는 영역에서의 비율 `r`을 기준 `max(0.015, 중앙값 + 6·1.4826·MAD)`와 비교하고, 넘는 동안 의심을 쌓아 1이 되면 들킨다. 기준은 난이도와 상관없이 같다.

## 실험 다시 하기

1. `scripts/motion-lab/clips.json`의 `page` 주소에서 영상 네 편을 받아 한 폴더에 `file` 이름으로 둔다. 저장소에는 영상을 넣지 않는다(CC BY-SA 4.0).
2. `python scripts/motion-lab/extract.py <영상 폴더> <출력 폴더>`
3. `node scripts/motion-lab/experiment.mjs <출력 폴더>`

## 목표와 잰 값

Apple M4, 자동 조작한 Chrome 159. 카메라는 녹화한 영상을 초당 30장으로 튼 것이다.

| 항목 | 목표 | 잰 값 |
|---|---|---|
| 화면, 1440px | 초당 60장 | 59.9장, 99번째 백분위수 간격 20.0ms, 최대 22ms(28초) |
| 화면, 390px과 CPU 4배 감속 | 초당 30장 이상 | 60.0장. GPU는 노트북 것이라 휴대폰의 값이 아니다 |
| 움직임 분석 | 초당 30번 | 28.5~28.7번, 한 번에 1.4ms |
| 50ms를 넘는 작업 | 0번 | 0번 |
| 판정(영상 4편, 242장) | 정한 값 없음 | 정밀도 88.6%, 재현율 96.4%, F1 92.3% |

같은 실험에서 고정 기준 2%의 F1은 94.0%로 조금 더 높다. 개인별 기준의 장점은 이 표본에서 입증되지 않았다.

화면 간격은 `requestAnimationFrame`이 넘겨주는 시각이 아니라 `performance.now()`로 잰다. 앞의 것은 늦게 불린 사실을 숨긴다. 메인 스레드를 21ms씩 20번 막았을 때 앞의 방법은 늦은 장 0, 뒤의 방법은 20을 셌다.

## 아직 확인하지 않은 것

- 실제 카메라 앞에서 사람이 직접 하는 플레이, 실제 휴대폰, Safari와 Firefox
- 어두운 방, 역광, 흔들리는 배경에서의 정확도
- 미션 19종 가운데 영상으로 확인한 것은 두 손 들기뿐이다. 손 흔들기, 팔 X자, 피하기, 숙이기, 쉿 같은 새 자세는 단위 테스트만 했다
- 단추 모드의 연타와 단추 암호는 단위 테스트만 했고 화면에서 끝까지 해 보지 않았다
- 몇 시간 켜 두었을 때의 메모리와 발열
- 난이도의 균형. 가상 참가자로만 맞추었다
