/**
 * 카메라 없이 할 때 단추를 움직임으로 바꾼다. 누르면 몸이 풀리듯 서서히 빨라지고,
 * 떼어도 몸이 멈추기까지 잠깐 걸린다. 그래서 경고를 보자마자 떼야 한다.
 */
export function createKeyMotion() {
  let effort = 0;
  return {
    update(dt: number, held: boolean) {
      const speed = held ? 300 : 150;
      effort += ((held ? 1 : 0) - effort) * (1 - Math.exp(-dt / speed));
      return { effort, level: effort * 6 };
    },
  };
}
