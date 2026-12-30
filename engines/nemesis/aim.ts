/**
 * 지금 쏘아 움직이는 상대를 맞힐 때까지 걸리는 시간. 맞힐 수 없으면 -1.
 * 상대의 자리 r와 빠르기 v가 그대로라고 보고 |r + v·t| = s·t를 푼다.
 */
export function intercept(rx: number, ry: number, vx: number, vy: number, speed: number) {
  const a = vx * vx + vy * vy - speed * speed;
  const b = rx * vx + ry * vy;
  const c = rx * rx + ry * ry;
  if (c === 0) return 0;
  // 상대와 탄환의 빠르기가 거의 같으면 이차항이 사라진 일차방정식이다.
  if (Math.abs(a) < 1e-6 * speed * speed) return b < 0 ? -c / (2 * b) : -1;
  const d = b * b - a * c;
  if (d < 0) return -1;
  const root = Math.sqrt(d);
  // 비슷한 두 수를 빼지 않도록 부호를 맞춘 q로 두 근을 낸다.
  const q = -(b + (b < 0 ? -root : root));
  const t1 = q / a;
  const t2 = q === 0 ? -1 : c / q;
  const [low, high] = t1 < t2 ? [t1, t2] : [t2, t1];
  return low > 0 ? low : high > 0 ? high : -1;
}
