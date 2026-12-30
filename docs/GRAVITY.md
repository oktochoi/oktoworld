# GRAVITY 개발 기록

`/lab/gravity`와 글 네 편의 구조, 정한 값, 잰 값, 아직 모르는 것을 적는다.

## 구조

| 자리 | 하는 일 |
|---|---|
| `engines/gravity/world.ts`, `forces.ts` | 천체를 TypedArray로 늘어놓고 모든 쌍의 힘을 한 번씩 더한다 |
| `engines/gravity/integrators.ts` | Velocity Verlet. 나머지 네 방법은 글의 비교와 테스트용 |
| `engines/gravity/simulation.ts` | 고정 간격 시계, 하위 단계, 계산 예산 |
| `engines/gravity/collisions.ts` | 지나온 길로 충돌을 찾고 질량과 운동량을 지키며 합친다 |
| `engines/gravity/predict.ts` | 우주를 복사해 앞으로 돌려 보는 점선 |
| `engines/gravity/barnes-hut.ts` | **게임은 쓰지 않는다.** 글 3편의 비교 실험용 |
| `features/lab/gravity/session.ts` | 조작, 카메라, 챌린지, 실행 취소를 묶는다. 화면(React)을 모른다 |
| `features/lab/gravity/scene/` | 셰이더, 블랙홀, 궤적, 중력장, 충돌 효과. Three.js는 여기서만 불러온다 |
| `features/lab/gravity/universe-file.ts`, `library.ts` | 저장 형식과 검증, 이 브라우저의 저장함 |
| `features/articles/gravity/` | 글 네 편의 직접 해 보는 도구와 그림 |
| `scripts/gravity-lab/` | 글의 표를 다시 만드는 실험 |

## 단위와 정한 값

거리 100 = 1AU, 질량 1000 = 태양 하나, 12초 = 1년. 그래서 `G = 4π²·AU³/(M·YEAR²) ≈ 274.16`이다. 간격은 1/120초로 고정하고, 급한 쌍이 있으면 최대 16조각으로 나눈다. 빠르게 보기는 간격이 아니라 단계 수를 늘린다. 한 화면에 9ms를 넘기면 남은 시간을 버리고 느려졌다고 알린다. softening은 0.5다.

천체의 크기는 실제 비율보다 훨씬 크고 모두 한 평면에서 움직인다. 상대성이론은 구현하지 않았다. 블랙홀 둘레의 휘어진 빛은 그림이고 움직임은 뉴턴 중력이다.

## 실험 다시 하기

- `node scripts/gravity-lab/bench.mjs`: 힘 계산 시간, theta별 오차, 메모리 배치
- `node scripts/gravity-lab/integrators.mjs`: 다섯 적분 방법
- `node scripts/gravity-lab/chaos.mjs`: 삼체, softening, 고정·가변 간격

## 목표와 잰 값

Apple M4, 자동 조작한 Chrome 159, 배율 2, 6~12초씩.

| 항목 | 목표 | 잰 값 |
|---|---|---|
| 1440×900, 태양계 | 60fps | 60.1fps, 99번째 백분위수 17.8ms |
| 1440×900, 300개 / 500개 | 60fps | 60.2fps, 19.0ms / 19.1ms |
| 1440×900, 1,000개 | 60fps | 60.2fps, 19.4ms. 재는 동안 충돌로 911개까지 줄었다 |
| 390×844, CPU 4배 감속, 500개 | 30fps 이상 | 60.2fps. GPU는 노트북 것이라 휴대폰의 값이 아니다 |
| 힘 계산 한 번, 1,000개 | - | 직접 합 0.87ms, Barnes-Hut 1.58ms(θ 0.5), 0.63ms(θ 1) |
| 준비된 우주를 40번 바꾼 뒤 GPU 자원 | 늘지 않음 | geometry 10, texture 14, program 21로 그대로 |

1,000개에서 16배속은 힘 계산만 약 28ms라 화면 한 장에 들어가지 않는다. 이때는 시간이 느려진다.

## 확인하지 않은 것

- 실제 휴대폰, Safari, Firefox. 손가락 두 개로 확대하기는 Chrome의 터치 흉내로만 확인했다.
- 챌린지는 위성 띄우기만 화면에서 끝까지 깼다. 나머지는 규칙 테스트로 확인했다.
- 세 별의 갈라짐은 4년까지만 간격을 바꿔도 같은 값이 나오는지 확인했다.
