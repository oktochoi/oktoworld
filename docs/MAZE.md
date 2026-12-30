# MAZE 개발 기록

`/games/maze`와 글 다섯 편의 구조, 정한 값, 잰 값, 아직 모르는 것을 적는다.

## 구조

| 자리 | 하는 일 |
|---|---|
| `engines/maze/maze.ts`, `generate.ts` | 칸마다 네 비트로 적는 미로, 만드는 방법 다섯 가지와 고리 뚫기, 땅 뿌리기 |
| `engines/maze/search.ts`, `heap.ts` | BFS, DFS, 데이크스트라, A*, Greedy, 양방향, 무작위. 한 걸음씩 나아가 화면과 벤치마크가 같은 코드를 쓴다 |
| `engines/maze/world.ts` | 얼음, 열쇠와 문, 포털, 일방통행, 여닫이 문. 노드는 (칸, 열쇠, 박자)다 |
| `engines/maze/analyze.ts` | 연결 검사와 난이도 어림 |
| `features/games/maze/` | 대결, AI끼리 경주, 쫓기는 미로, 오늘의 미로, 편집기. 규칙은 화면(React)을 모른다 |
| `features/articles/maze/` | 글의 체험과 그림. 서버에서 그리는 그림은 엔진을 실제로 돌려 만든다 |
| `scripts/maze-lab/` | 글의 표를 다시 만드는 실험과 원본(`results/`의 JSON과 CSV) |

## 정한 값

- 상대는 판이 시작된 뒤 속도를 바꾸지 않는다. 걷는 속도는 어느 단계에서도 사람보다 느리다. 난이도는 생각하는 속도, 미로의 크기와 방법으로 정한다.
- 화면의 탐색은 보여 주려고 늦춘 것이다. 결과 화면의 계산 시간은 늦추지 않은 탐색을 여러 번 묶어 재고 나눈 값이다.
- 최단이라는 말은 `guaranteesOptimal`이 참일 때만 쓴다. 포털이 있으면 A*의 어림을 `worldHeuristic`으로 바꾼다.
- 오늘의 미로는 UTC 날짜가 씨앗이라 한국 시각 아침 9시에 바뀐다.

## 실험 다시 하기

- `node --no-warnings scripts/maze-lab/thousand.mjs`: 미로 1,000개 × 방법 10가지
- `node --no-warnings scripts/maze-lab/experiments.mjs [scale ends heuristics ties weights makers uniform terrain states queue]`

씨앗이 정해져 있어 시간 말고는 언제나 같다. `features/articles/maze/data.ts`는 `thousand`의 결과에서 옮긴 값이라 실험을 바꾸면 함께 고친다.

## 잰 값

Apple M4, 자동 조작한 Chrome.

| 항목 | 목표 | 잰 값 |
|---|---|---|
| 대결 35×35, 경주 101×101 네 판 | 60fps | 한 장면 가운데 값 16.7ms, 스크립트 1~2ms |
| 여덟 번 들고 나기 | 루프가 남지 않음 | 나간 뒤 애니메이션 요청 0회. 힙은 7.2MB에서 8.1MB로 늘었다 |
| 홈에서 받는 탐색 엔진 | 0 | 0 |

## 기대와 달랐던 것

- A*는 1,000개 중 997개에서 BFS보다 덜 보았지만 시간은 684개에서 더 걸렸다. 절반쯤보다 덜 볼 때만 이긴다.
- 미로에서는 DFS가 BFS보다 대기열을 길게 쓴다(최대 평균 107 대 45).
- 크러스컬도 모든 미로를 같은 확률로 뽑지 않는다. 다섯 방법 중 윌슨만 고르다.

## 확인하지 않은 것

- 실제 휴대폰, Safari, Firefox. 터치는 Chrome의 터치 흉내로 끝까지 한 판을 이겼다.
- 느린 기기의 성능. CPU를 네 배 늦추는 설정의 효과가 의심스러워 결과로 쓰지 않았다.
- 난이도 점수와 사람이 실제로 걸린 시간의 관계. 모양에서 뽑은 어림일 뿐이다.
- 화면 낭독기로 끝까지 하기.
