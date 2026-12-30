# EVOLUTION 개발 기록

`/lab/evolution`과 글 다섯 편의 구조, 정한 값, 잰 값, 아직 모르는 것을 적는다.

## 구조

| 자리 | 하는 일 |
|---|---|
| `engines/evolution/creature.ts`, `presets.ts` | 관절, 뼈, 근육으로 된 몸과 검사, 준비된 몸 일곱 가지 |
| `engines/evolution/genome.ts`, `ga.ts` | 근육마다 진폭·빠르기·위상. 선택, 교배, 돌연변이, 다양성 |
| `engines/evolution/physics.ts` | 한 마리의 물리(XPBD). 난수도 삼각함수도 표준이 정한 네 연산만 써서 기기마다 같다 |
| `engines/evolution/evolution.ts` | 씨앗과 설정(plan)으로 세대를 넘긴다. 같은 plan은 같은 결과를 낸다 |
| `features/lab/evolution/worker.ts`, `client.ts` | 채점과 번식은 Worker에서. 화면은 유전자만 받아 같은 계산을 다시 한다 |
| `features/lab/evolution/session.ts` | 재생, 카메라, 대결, 챌린지를 묶는다. 화면(React)을 모른다 |
| `features/lab/evolution/editor-model.ts`, `editor.tsx` | 생명체 만들기 |
| `features/lab/evolution/experiment-file.ts`, `library.ts`, `share.ts` | 저장 형식과 검증, 이 브라우저의 저장함, 그림과 영상 |
| `features/articles/evolution/` | 글 다섯 편의 직접 해 보는 도구와 그림. `data.ts`는 `emit.mjs`가 만든다 |
| `scripts/evolution-lab/` | 글의 표를 다시 만드는 실험과 원본 결과 |

## 정한 값

간격 1/480초 고정, 한 세대 12초(대결 15초), 40마리, 엘리트 2, 토너먼트 3, 교배 80%, 돌연변이 12%에 세기 0.15. 근육은 진폭 0~30%, 0.3~1.8Hz, 힘 110N까지, 감쇠 35N·s/m. 계산이 깨졌거나 뼈가 20% 넘게 늘어난 개체는 자손을 남기지 못한다. 배속은 간격이 아니라 계산 횟수를 늘린다.

물리엔진은 직접 만들었다. 네발이 40마리를 12초 달리게 하는 데 75ms(뼈 오차 1.4%)였고, Matter.js 1/120초는 285ms(4.1%), Rapier 1/120초는 757ms(1.3%)였다. 두 엔진은 비교에만 썼고 설치하지 않았다.

## 실험 다시 하기

- `node --no-warnings scripts/evolution-lab/experiments.mjs [이름 …]`: 원본이 `results/<이름>.json`에 남는다
- `node --no-warnings scripts/evolution-lab/report.mjs`: 평균, 표준편차, 같은 씨앗끼리의 차이
- `node --no-warnings scripts/evolution-lab/emit.mjs`: 글의 그림에 쓰는 `data.ts`를 다시 만든다

## 목표와 잰 값

Apple M4, 자동 조작한 Chrome, 5배속.

| 항목 | 목표 | 잰 값 |
|---|---|---|
| 10 / 50 / 100 / 200마리 | 60fps | 모두 120fps, 20ms를 넘긴 장면 180개 중 0개 |
| 메인 스레드 사용 | - | 18 / 21 / 28 / 43% |
| 100세대 건너뛰기 | - | 1.8 / 8.9 / 17.4 / 34.0초 |
| 10배속으로 56초 | 힙이 늘지 않음 | 7.2~7.3MB |
| 여덟 번 들고 나기 | Worker가 남지 않음 | 0개. 힙은 7.5MB에서 8.3MB로 늘었다 |

글의 체험은 `features/articles/probes.tsx`에서 하나씩 나누어 받는다. 나누기 전에는 상세 화면을 미리 받는 홈까지 모든 글의 체험이 따라와 스크립트가 657KB였고, 나눈 뒤 528KB다(압축 전).

## 기대와 달랐던 것

- 적응형 돌연변이는 고정 비율보다 낫지 않았다(차이 −0.06 ± 0.32m).
- 돌연변이 12%와 25%, 세기 0.15와 0.3의 차이는 씨앗 20개로 갈라지지 않는다.
- 1등은 게임의 계산 간격에 맞춰져 있다. 간격을 반으로 줄이면 21마리 중 18마리의 기록이 줄고, 거미·콩콩이·굴렁이·두발이는 크게 흔들린다.
- 손으로 맞춘 물결(1.8Hz, −72도)은 11.0m로 진화한 애벌레의 평균 6.5m보다 멀리 간다.

## 확인하지 않은 것

- 실제 휴대폰, Safari, Firefox. 기기 사이의 재현성은 연산의 표준으로 보장한 것이고 다른 기기에서 대조하지 않았다.
- 화면 낭독기로 끝까지 써 보기. 자동 검사와 키보드 조작만 확인했다.
- 챌린지는 관절 네 개 과제만 화면에서 끝까지 깼다. 나머지는 규칙과 목표값을 따로 돌려 확인했다.
