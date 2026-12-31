import { SPAWN, ceaseAt, fireAt, type Attack } from "@/engines/laser/attacks";
import { J, handOf, headOf, torsoOf, type Body, type Joint } from "@/engines/laser/body";
import { matched, similarity, type Limb } from "@/engines/laser/match";
import { C, fade, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const ARMS: readonly (readonly [Limb, Joint, Joint])[] = [["upperL", "shoulderL", "elbowL"], ["foreL", "elbowL", "wristL"], ["upperR", "shoulderR", "elbowR"], ["foreR", "elbowR", "wristR"]];

/**
 * 따라 할 자세만 따로 보여 주는 창. 플레이어와 겹치지 않는 오른쪽에 둔다.
 * 맞은 팔은 초록으로 바뀌어 어디를 더 고쳐야 하는지 보인다.
 */
export function drawGuide(c: Ctx, v: View, a: Attack, me: Body | null, now: number, passed: boolean) {
  const small = v.w < 520;
  const w = small ? 128 : Math.min(250, Math.max(176, v.w * 0.2));
  const h = w * (small ? 1.16 : 1.12);
  const x = v.w - w - (small ? 8 : 16);
  const y = small ? 66 : 84;
  const goal = a.goal!.body;
  const score = me ? similarity(me, goal).score : 0;
  const right = me ? matched(me, goal) : new Set<Limb>();
  const line = passed ? C.safe : C.special;
  c.save();
  c.globalAlpha = Math.min(1, (now - a.born) / SPAWN, (ceaseAt(a) - now) / 0.12);
  c.beginPath();
  c.roundRect(x, y, w, h, 12);
  c.fillStyle = "rgba(12,16,32,.93)";
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 3;
  c.stroke();
  // 제목과 남은 시간
  c.textBaseline = "middle";
  c.textAlign = "left";
  c.font = `800 ${small ? 14 : 16}px ${FONT}`;
  c.fillStyle = passed ? C.safe : C.white;
  c.fillText(passed ? "좋아요!" : "따라 하세요", x + 11, y + (small ? 16 : 20));
  if (!passed) {
    const left = Math.max(0, fireAt(a) - now);
    c.textAlign = "right";
    c.fillStyle = left < 0.8 ? "#FF8CA0" : C.warn;
    c.fillText(left.toFixed(1), x + w - 11, y + (small ? 16 : 20));
  }

  // 그림. 팔을 위로 뻗은 자세까지 한 크기로 들어간다.
  const foot = small ? 25 : 32;
  const top = y + (small ? 30 : 38);
  const room = y + h - foot - top;
  const k = Math.min(room / 3, w / 3.3);
  const [ox, oy] = [x + w / 2, top + 1.95 * k];
  const px = (j: number): [number, number] => [ox + goal.p[j * 2] * k, oy + goal.p[j * 2 + 1] * k];
  const tint = (limb: Limb) => (right.has(limb) ? C.safe : C.white);
  c.save();
  c.beginPath();
  c.rect(x + 3, top - 4, w - 6, room + 4);
  c.clip();
  c.lineCap = c.lineJoin = "round";
  const t = torsoOf(goal, new Float64Array(8));
  c.beginPath();
  for (let i = 0; i < 8; i += 2) c.lineTo(ox + t[i] * k, oy + t[i + 1] * k);
  c.closePath();
  c.fillStyle = c.strokeStyle = "#5D6C93";
  c.lineWidth = 0.2 * k;
  c.fill();
  c.stroke();
  for (const [limb, from, to] of ARMS) {
    if (goal.c[J[from]] < 0.05 || goal.c[J[to]] < 0.05) continue;
    c.strokeStyle = tint(limb);
    c.lineWidth = 0.23 * k;
    c.beginPath();
    c.moveTo(...px(J[from]));
    c.lineTo(...px(J[to]));
    c.stroke();
  }
  for (const s of ["L", "R"] as const) {
    const at = handOf(goal, s);
    if (!at) continue;
    c.fillStyle = tint(`fore${s}`);
    c.beginPath();
    c.arc(ox + at[0] * k, oy + at[1] * k, 0.19 * k, 0, TAU);
    c.fill();
  }
  const [hx, hy] = headOf(goal);
  c.fillStyle = tint("neck");
  c.strokeStyle = "#0C1020";
  c.lineWidth = 0.07 * k;
  c.beginPath();
  c.arc(ox + hx * k, oy + hy * k, 0.34 * k, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();

  // 닮은 정도와 통과하는 자리
  const [bx, by, bw] = [x + 11, y + h - foot / 2 - 4, w - 22];
  c.beginPath();
  c.roundRect(bx, by, bw, 8, 4);
  c.fillStyle = fade(C.white, 0.18);
  c.fill();
  c.beginPath();
  c.roundRect(bx, by, Math.max(8, bw * score), 8, 4);
  c.fillStyle = score >= a.pass! ? C.safe : C.warn;
  c.fill();
  c.fillStyle = C.white;
  c.fillRect(bx + bw * a.pass! - 1.5, by - 4, 3, 16);
  c.restore();
}
