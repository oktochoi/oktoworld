import { Bullets, type Kind } from "../../../engines/nemesis/bullets.ts";
import type { World } from "../../../engines/nemesis/world.ts";
import type { ReplayFrame } from "./draw/scene.ts";

const FRAMES = 150;
const MOST = 320;
/** 마지막 5초를 1초에 서른 장씩 담는다. 메모리에만 있고 저장하지 않는다. */
export class Recorder {
  private readonly frames: (ReplayFrame & { count: number })[] = Array.from({ length: FRAMES }, () => ({ x: 0, y: 0, a: 0, hp: 0, fx: 0, fy: 0, fa: 0, clock: 0, dangers: [], shots: new Float32Array(MOST * 5), count: 0 }));
  private at = 0;
  private size = 0;
  readonly bullets = new Bullets();
  clear() {
    this.at = this.size = 0;
  }
  get length() {
    return this.size;
  }
  take(world: World) {
    if (world.tick % 2) return;
    const f = this.frames[this.at];
    const { player: p, foe, bullets: b } = world;
    Object.assign(f, { x: p.x, y: p.y, a: p.aim, hp: p.hp / world.stats.maxHp, fx: foe.x, fy: foe.y, fa: foe.angle, clock: world.clock, dangers: world.dangers.map((d) => ({ ...d, path: d.path })) });
    // 탄환이 아주 많으면 적의 것부터 담는다.
    let n = 0;
    for (const foes of [true, false]) {
      for (let i = 0; i < b.count && n < MOST; i++) {
        if (b.kind[i] >= 10 !== foes) continue;
        f.shots.set([b.x[i], b.y[i], b.vx[i], b.vy[i], b.kind[i]], n * 5);
        n++;
      }
    }
    f.count = n;
    this.at = (this.at + 1) % FRAMES;
    this.size = Math.min(FRAMES, this.size + 1);
  }
  /** 처음부터 i번째 장면. 탄환은 this.bullets에 펼쳐 놓는다. */
  frame(i: number): ReplayFrame {
    const f = this.frames[(this.at - this.size + i + FRAMES * 2) % FRAMES];
    this.bullets.count = 0;
    for (let k = 0; k < f.count; k++) {
      const o = k * 5;
      this.bullets.add(f.shots[o], f.shots[o + 1], f.shots[o + 2], f.shots[o + 3], { kind: f.shots[o + 4] as Kind, damage: 0, r: 1, life: 1 });
    }
    return f;
  }
}
