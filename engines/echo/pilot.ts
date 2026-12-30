import { HIT, MOVE, seconds } from "./rules.ts";
import type { Input, World } from "./world.ts";

/**
 * 자동 조종. 시작 화면의 시범과 난이도 시험에 쓴다.
 * 분신의 기록은 들여다보지 않고, 사람처럼 지금 자리와 속도로만 앞을 짐작한다.
 */
export function createPilot({ care = 1, delay = 0 }: { care?: number; /** 반응이 늦는 걸음 수. */ delay?: number } = {}) {
  const input: Input = { x: 0, y: 0, dash: false };
  let wait = 0;
  return (world: World): Input => {
    input.dash = false;
    if (wait-- > 0) return input;
    wait = delay;
    let best = -Infinity;
    const target = world.gems.reduce<{ x: number; y: number; far: number } | null>((near, gem) => {
      const far = Math.sqrt((gem.x - world.x) ** 2 + (gem.y - world.y) ** 2) * (gem.kind === "gem" ? 1 : 0.6);
      return !near || far < near.far ? { x: gem.x, y: gem.y, far } : near;
    }, null);
    let danger = 0;
    for (let k = 0; k <= 16; k++) {
      const angle = (k / 16) * Math.PI * 2;
      const dx = k === 16 ? 0 : Math.cos(angle);
      const dy = k === 16 ? 0 : Math.sin(angle);
      let score = target ? ((target.x - world.x) * dx + (target.y - world.y) * dy) / (target.far + 40) : 0;
      let risk = 0;
      for (const ahead of [6, 14, 24, 36]) {
        const reach = (MOVE.speed * ahead) / 60;
        const x = world.x + dx * reach;
        const y = world.y + dy * reach;
        const edge = world.inset + 30;
        if (x < edge || y < edge || x > world.width - edge || y > world.height - edge) risk += 0.25;
        for (const echo of world.echoes) {
          const ex = echo.x + (echo.x - echo.px) * ahead;
          const ey = echo.y + (echo.y - echo.py) * ahead;
          const gap = Math.sqrt((x - ex) ** 2 + (y - ey) ** 2) - HIT * 2;
          if (gap < 60) risk += (60 - gap) / 30 / (1 + ahead / 12);
        }
        for (const zone of world.zones) if ((x - zone.x) ** 2 + (y - zone.y) ** 2 < (zone.r + 26) ** 2 && zone.warn < seconds(1.2)) risk += 2;
        for (const pillar of world.pillars) if ((x - pillar.x) ** 2 + (y - pillar.y) ** 2 < 62 ** 2) risk += 0.4;
      }
      score -= risk * care;
      // 방금 고른 쪽을 조금 더 좋아해 떨지 않는다.
      score += (dx * input.x + dy * input.y) * 0.12;
      if (score > best) {
        best = score;
        danger = risk;
        input.x = dx;
        input.y = dy;
      }
    }
    input.dash = danger > 1.6 && world.dashWait === 0;
    return input;
  };
}
