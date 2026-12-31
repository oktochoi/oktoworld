import type { Random } from "../random.ts";
import { hear, spread, type SoundEvent } from "./hearing.ts";
import { DOORS, H, HIDES, ROOMS, W, centerOf, facility, pick, roomAt } from "./map.ts";
import { route, sees, type Shut } from "./nav.ts";

export type Mood = "IDLE" | "PATROL" | "LISTEN" | "SUSPICIOUS" | "INVESTIGATE" | "SEARCH" | "CHASE" | "LOST_TARGET" | "RETURN" | "ATTACK";
export const MOOD_NAME: Record<Mood, string> = { IDLE: "멈춰 있음", PATROL: "돌아다니는 중", LISTEN: "귀를 기울임", SUSPICIOUS: "의심하는 중", INVESTIGATE: "소리 난 곳으로", SEARCH: "뒤지는 중", CHASE: "달려오는 중", LOST_TARGET: "소리를 놓침", RETURN: "돌아가는 중", ATTACK: "붙잡음" };
/** 걸음의 빠르기(칸/초). 달리는 사람은 3.6이다. */
export const PACE: Record<Mood, number> = { IDLE: 0, PATROL: 1.15, LISTEN: 0, SUSPICIOUS: 1.5, INVESTIGATE: 1.95, SEARCH: 1.45, CHASE: 3.25, LOST_TARGET: 0, RETURN: 1.3, ATTACK: 0 };
export interface Skill {
  /** 이만큼은 귀에 닿아야 알아챈다. */
  ear: number;
  pace: number;
  /** 소리를 놓치고도 뒤지는 자리의 수. */
  stubborn: number;
}
/** 괴물이 아는 세상. 플레이어의 자리는 들어 있지 않다. */
export interface World {
  time: number;
  shut: Shut;
  /** 괴물이 지날 수 있는 문인가. */
  pass(door: number): boolean;
  push(door: number): void;
}
/** 더듬어 알 수 있는 거리 안의 사람. 이보다 멀면 null을 넘긴다. */
export interface Nearby {
  x: number;
  y: number;
  /** 움직이거나 소리를 내고 있는가. */
  stirring: boolean;
  hidden: boolean;
}
export const FEEL = 1.7;
export const REACH = 0.8;

export class Creature {
  x: number;
  y: number;
  /** 몸이 향한 쪽. 북쪽이 0, 동쪽으로 커진다. */
  yaw = 0;
  speed = 0;
  mood: Mood = "IDLE";
  since = 0;
  /** 0~100. 귀가 얼마나 벌어졌는지로도 보인다. */
  alert = 0;
  /** 마지막으로 들은 자리와 때. 플레이어가 지금 어디 있는지와는 다를 수 있다. */
  heard: { x: number; y: number; at: number; level: number } | null = null;
  /** 귀가 향한 쪽. */
  ear = 0;
  deaf = 0;
  chases = 0;
  path: number[] = [];
  /** 방마다 마지막으로 뒤진 때. */
  readonly memory = new Float64Array(ROOMS.length).fill(-1e3);
  private goal: [number, number] | null = null;
  private plan: [number, number][] = [];
  private stuck = 0;
  private dwell = 0;
  /** 바로 앞의 무언가를 살피는 남은 시간. 화면은 이 값으로 얼굴을 들이민다. */
  sniff = 0;
  private sniffed = -1e3;
  private readonly random: Random;
  skill: Skill;

  constructor(random: Random, x: number, y: number, skill: Skill) {
    this.random = random;
    this.x = x;
    this.y = y;
    this.skill = skill;
  }
  turn(mood: Mood) {
    if (mood === this.mood) return;
    if (mood === "CHASE") this.chases++;
    this.mood = mood;
    this.since = 0;
  }
  private head(x: number, y: number, w: World) {
    this.path = route(this.x, this.y, x, y, w.pass, w.shut) ?? [];
    this.path.shift();
    this.goal = this.path.length ? [x, y] : null;
    return !!this.goal;
  }
  /** 소리 하나를 듣는다. 귀에 닿은 크기를 돌려준다. */
  listen(e: SoundEvent, w: World): number {
    if (this.mood === "ATTACK") return 0;
    const { level, via } = hear(e, this.x, this.y, w.shut);
    const sharp = this.mood === "LOST_TARGET" || this.mood === "LISTEN" ? 8 : this.alert > 40 ? 4 : 0;
    if (level < this.skill.ear - sharp + (this.deaf > 0 ? 55 : 0)) return level;
    this.ear = Math.atan2((via?.[0] ?? e.x) - this.x, -((via?.[1] ?? e.y) - this.y));
    // 난 자리의 크기와 귀에 닿은 크기를 반씩 본다. 멀리서 난 비명도 비명이다.
    const force = (e.intensity + level) / 2;
    this.alert = Math.max(this.alert, Math.min(100, force));
    const busy = this.heard && w.time - this.heard.at < 1.6 && this.heard.level > force + 14;
    if (busy) return level;
    // 멀고 작은 소리일수록 자리를 어림잡는다.
    const blur = Math.max(0, (70 - level) / 70) * Math.min(4, Math.hypot(e.x - this.x, e.y - this.y) * 0.25);
    const angle = this.random() * Math.PI * 2;
    this.heard = { x: e.x + Math.cos(angle) * blur, y: e.y + Math.sin(angle) * blur, at: w.time, level: force };
    const { mood } = this;
    if (force >= 64 || (mood === "CHASE" && force >= 24)) this.follow("CHASE", w);
    else if (force >= 38 || mood === "LOST_TARGET" || mood === "SEARCH" || mood === "SUSPICIOUS") this.follow(mood === "CHASE" ? "CHASE" : "INVESTIGATE", w);
    else if (mood === "PATROL" || mood === "IDLE" || mood === "RETURN") {
      this.turn("LISTEN");
      this.path = [];
    }
    return level;
  }
  private follow(mood: Mood, w: World) {
    this.turn(mood);
    const { x, y } = this.heard!;
    if (!this.head(x, y, w)) this.turn("LISTEN");
  }
  /** 둘레의 자리를 골라 뒤진다. 최근에 뒤진 방은 미룬다. */
  private searchPlan(w: World) {
    const [cx, cy] = this.heard ? [this.heard.x, this.heard.y] : [this.x, this.y];
    const list: { at: [number, number]; score: number }[] = [];
    for (let i = 0; i < 60; i++) {
      const cell = Math.floor(this.random() * W * H);
      if (facility.wall[cell] || facility.blocked[cell]) continue;
      const at = centerOf(cell);
      const d = Math.hypot(at[0] - cx, at[1] - cy);
      if (d > 9 || d < 1.5) continue;
      const room = facility.room[cell];
      list.push({ at, score: d * 0.5 + Math.max(0, 40 - (w.time - this.memory[room])) * 0.2 + this.random() * 4 });
    }
    // 가까운 사물함 앞에서도 귀를 기울인다.
    for (const h of HIDES) {
      const d = Math.hypot(h.x - cx, h.y - cy);
      if (d < 6) list.push({ at: [h.x + Math.sin(h.face) * 0.95, h.y - Math.cos(h.face) * 0.95], score: d * 0.4 + this.random() * 5 });
    }
    this.plan = list.sort((a, b) => a.score - b.score).slice(0, this.skill.stubborn).map((s) => s.at);
  }
  /** 그 자리를 지나지 않는 길을 고른다. */
  private leave(from: Nearby, w: World) {
    for (let i = 0; i < 10; i++) {
      this.patrol(w);
      const near = this.path.slice(0, 5).some((c) => Math.hypot(centerOf(c)[0] - from.x, centerOf(c)[1] - from.y) < 0.95);
      if (!near && this.path.length) return;
    }
  }
  private patrol(w: World) {
    // 오래 안 간 방일수록 잘 뽑힌다. 플레이어가 어디 있는지는 보지 않는다.
    const open = ROOMS.map((r, i) => ({ r, i, weight: Math.min(120, w.time - this.memory[i]) + 5 })).filter(({ r }) => r.id !== "lift" && r !== roomAt(this.x, this.y));
    for (let turn = 0; turn < 12; turn++) {
      let at = this.random() * open.reduce((s, o) => s + o.weight, 0);
      const { r } = open.find((o) => (at -= o.weight) <= 0) ?? open[0];
      if (this.head(r.x + 0.5 + Math.floor(this.random() * r.w), r.y + 0.5 + Math.floor(this.random() * r.h), w)) return;
    }
  }

  step(dt: number, w: World, near: Nearby | null) {
    this.since += dt;
    this.deaf = Math.max(0, this.deaf - dt);
    this.alert = Math.max(this.mood === "PATROL" || this.mood === "IDLE" ? 0 : 12, this.alert - dt * (this.mood === "CHASE" ? 2 : 6));
    const room = facility.room[Math.floor(this.y) * W + Math.floor(this.x)];
    if (room >= 0) this.memory[room] = w.time;
    if (near && !near.hidden && this.mood !== "ATTACK" && this.deaf <= 0) {
      const d = Math.hypot(near.x - this.x, near.y - this.y);
      if (sees(this.x, this.y, near.x, near.y, w.shut)) {
        if ((this.mood === "CHASE" && d < REACH) || (near.stirring && d < REACH + 0.45)) {
          this.turn("ATTACK");
          this.path = [];
        } else if (near.stirring && this.mood !== "CHASE") {
          // 바로 옆의 움직임은 바람으로 느낀다.
          this.heard = { x: near.x, y: near.y, at: w.time, level: 70 };
          this.alert = Math.max(this.alert, 75);
          this.follow("CHASE", w);
        } else if (near.stirring) {
          this.heard = { x: near.x, y: near.y, at: w.time, level: 70 };
          this.head(near.x, near.y, w);
        } else if (d < 1.4 && this.mood !== "CHASE" && this.sniff <= 0) {
          // 숨을 죽인 사람 앞. 잠깐 살피고 다른 길로 돌아선다. 이때 움직이면 잡힌다.
          if (w.time - this.sniffed > 7) {
            this.sniff = 2.2;
            this.path = [];
            this.turn("LISTEN");
            this.alert = Math.max(this.alert, 42);
          }
          this.sniffed = w.time;
          this.ear = Math.atan2(near.x - this.x, -(near.y - this.y));
        }
      }
    }
    if (this.sniff > 0) {
      this.sniff -= dt;
      this.face(this.ear, dt * 3);
      if (this.sniff <= 0 && this.mood === "LISTEN") {
        this.heard = null;
        this.turn("RETURN");
        if (near) this.leave(near, w);
      }
      if (this.mood === "LISTEN") {
        this.speed *= 0.85;
        return;
      }
    }
    const { since } = this;
    const arrived = !this.path.length;
    switch (this.mood) {
      case "IDLE":
        if (since > 1.2 + this.dwell) {
          this.turn("PATROL");
          this.patrol(w);
        }
        break;
      case "PATROL":
      case "RETURN":
        if (arrived) {
          this.dwell = this.random() * 2.5;
          this.turn("IDLE");
        }
        break;
      case "LISTEN":
        if (since > 2.6) {
          if (this.alert > 14 && this.heard && this.random() < 0.65) {
            this.turn("SUSPICIOUS");
            if (!this.head(this.heard.x, this.heard.y, w)) this.turn("RETURN");
          } else this.turn("RETURN");
        }
        break;
      case "SUSPICIOUS":
      case "INVESTIGATE":
        if (arrived) this.turn("LOST_TARGET");
        break;
      case "CHASE":
        if (arrived) this.turn("LOST_TARGET");
        break;
      case "LOST_TARGET":
        if (since > 2.4) {
          this.turn("SEARCH");
          this.searchPlan(w);
        }
        break;
      case "SEARCH":
        if (arrived) {
          this.dwell -= dt;
          if (this.dwell <= 0) {
            const next = this.plan.shift();
            if (!next) this.turn("RETURN");
            else if (this.head(next[0], next[1], w)) this.dwell = 1.3 + this.random();
          }
        }
        break;
    }
    if ((this.mood === "RETURN" || this.mood === "PATROL") && !this.path.length && since > 0.1 && this.mood === "RETURN") this.patrol(w);
    this.walk(dt, w);
  }
  private walk(dt: number, w: World) {
    const goal = PACE[this.mood] * this.skill.pace;
    const next = this.path[0];
    if (next === undefined || !goal) {
      this.speed += (0 - this.speed) * Math.min(1, dt * 7);
      if (this.heard && (this.mood === "LISTEN" || this.mood === "LOST_TARGET")) this.face(this.ear, dt * 2.5);
      return;
    }
    const gate = facility.door[next];
    if (gate >= 0 && w.shut(gate)) {
      w.push(gate);
      this.speed *= 0.86;
      if ((this.stuck += dt) > 3) {
        this.path = [];
        this.stuck = 0;
      }
      return;
    }
    this.stuck = 0;
    const [tx, ty] = centerOf(next);
    const d = Math.hypot(tx - this.x, ty - this.y);
    const bearing = Math.atan2(tx - this.x, -(ty - this.y));
    const off = Math.abs(Math.atan2(Math.sin(bearing - this.yaw), Math.cos(bearing - this.yaw)));
    this.speed += (goal * (off > 1 ? 0.45 : 1) - this.speed) * Math.min(1, dt * 4);
    this.face(bearing, dt * (this.mood === "CHASE" ? 7 : 4));
    this.ear += Math.atan2(Math.sin(this.yaw - this.ear), Math.cos(this.yaw - this.ear)) * Math.min(1, dt * 1.5);
    const step = Math.min(d, this.speed * dt);
    if (d > 1e-6) {
      this.x += ((tx - this.x) / d) * step;
      this.y += ((ty - this.y) / d) * step;
    }
    if (d - step < 0.12) this.path.shift();
  }
  private face(to: number, k: number) {
    this.yaw += Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * Math.min(1, k);
  }
}
export { spread, DOORS, pick };
