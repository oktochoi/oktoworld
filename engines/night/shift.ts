import { alternate,catalogs,kindAt, type Theme } from "./themes.ts";
import { ANOMALIES, CAMERAS, type ActionId, type Anomaly, type CameraId, type Effect, type Kind, type Room, type SoundId, type SpecialId } from "./anomalies.ts";
import { BREACH, CUT, LEVELS, LOCK, PROCESS, RESTORE, SPAM, STARE, type Level, type Rules } from "./levels.ts";
import { makePlan, type Plan } from "./plan.ts";
import { SCENES } from "./scenes.ts";

export interface Active {
  uid: number;
  anomaly: Anomaly;
  /** 처음 나타난 곳. */
  origin: Room;
  camera: Room;
  since: number;
  stage: number;
  stageAt: number;
  /** 근무자가 이 화면을 처음 본 때. */
  seenAt: number | null;
  /** 문 앞까지 온 뒤 남은 시간. */
  breach: number | null;
}
export interface Entry {
  id: string;
  camera: CameraId;
  frame: string | null;
  at: number;
  outcome: "found" | "missed";
  /** 나타난 뒤 막기까지 걸린 시간. */
  took: number;
  seen: boolean;
}
export type EndingId = "normal" | "perfect" | "handover" | "visitor" | "worker" | "truth";
export type Event =
  | { type: "spawn"; camera: Room; sound: SoundId; burst: boolean }
  | { type: "stage"; camera: Room; threat: boolean }
  | { type: "sent"; camera: Room; kind: Kind }
  | { type: "found"; camera: Room; name: string; took: number }
  | { type: "wrong"; camera: Room; near: boolean }
  | { type: "suspended" }
  | { type: "missed"; camera: CameraId; name: string }
  | { type: "alarm"; on: boolean }
  | { type: "knock" }
  | { type: "lock"; useful: boolean }
  | { type: "cut"; useful: boolean }
  | { type: "special"; id: SpecialId; on: boolean }
  | { type: "page"; right: boolean }
  | { type: "hour"; hour: number }
  | { type: "end"; ending: EndingId };

export interface View {
  camera: CameraId;
  /** 정상 모습 위에 차례로 얹을 그림. */
  frames: string[];
  effect: Effect | null;
  effectAge: number;
  /** 화면이 돌아오거나 끊긴 동안. */
  offline: boolean;
}

const overlaps = (a: readonly number[], b: readonly number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** 하룻밤의 근무. 화면과 소리를 모르며 시간과 신고만 안다. */
export class Shift {
  readonly rules: Rules;
  readonly level: Level;
  readonly seed: number;
  readonly theme: Theme;
  elapsed = 0;
  viewing: CameraId;
  active: Active[] = [];
  history: Entry[] = [];
  events: Event[] = [];
  wrong = 0;
  right = 0;
  /** 다음 신고까지. */
  wait = 0;
  suspended = 0;
  sending: { camera: Room; kind: Kind; left: number } | null = null;
  restoring = new Map<Room, number>();
  /** 경보가 울리는 동안 남은 시간. */
  alarm: number | null = null;
  lock = { hold: 0, wait: 0 };
  cut = { hold: 0, wait: 0 };
  cam09: { since: number; watched: number } | null = null;
  dolls: { since: number } | null = null;
  page: { since: number } | null = null;
  clues = { screens: false, cam09: false, page: false };
  ending: EndingId | null = null;
  /** 카메라마다 본 시간. */
  watched: Partial<Record<CameraId, number>> = {};
  private plan: Plan;
  private base = 0;
  private round = 0;
  private late: { id: string; camera: Room; tries: number; at: number }[] = [];
  private uid = 0;
  private wrongs: number[] = [];
  private strain = 0;
  private hourNow = 0;

  constructor(options: { seed: number; level: Level; theme?:Theme }) {
    this.theme=options.theme??"lab";
    this.seed = options.seed;
    this.level = options.level;
    this.rules = LEVELS[options.level];
    this.viewing = this.rules.cameras[0];
    this.plan = makePlan(options.seed, options.level,0,this.theme);
  }
  /** 0~6. 무한 근무에서는 여섯 시가 되지 않고 다시 자정으로 돌아간다. */
  get hour() {
    return (6 * (this.elapsed - this.base)) / this.rules.night;
  }
  get cycle() {
    return this.round;
  }
  get cameras(): readonly CameraId[] {
    return this.cam09 || this.theme!=="lab" ? [...this.rules.cameras, "unknown"] : this.rules.cameras;
  }
  get load() {
    return this.active.length;
  }
  get canReport() {
    return !this.ending && !this.sending && this.wait <= 0 && this.suspended <= 0 && this.cut.hold <= 0 && (this.viewing !== "unknown" || (this.theme!=="lab" && !this.cam09));
  }

  /** 개발 화면에서 실제 신고 처리와 전환을 반복 확인한다. */
  inspect(camera:CameraId,id:string){
    if(process.env.NODE_ENV!=="development")return
    this.plan={entries:[],specials:[]}
    this.late=[];this.active=[];this.restoring.clear();this.sending=null
    this.wait=this.suspended=0
    this.cam09=null
    if(camera==="unknown"&&this.theme==="lab")this.startSpecial("cam09")
    if(id)this.start({id,camera,tries:6})
    this.look(camera)
  }
  look(camera: CameraId) {
    if (this.cameras.includes(camera)) this.viewing = camera;
  }
  report(kind: Kind) {
    if (!this.canReport) return false;
    const camera = this.viewing as Room;
    this.sending = { camera, kind, left: PROCESS };
    this.events.push({ type: "sent", camera, kind });
    return true;
  }
  /** 비상 절차 1: 경비실 문을 잠근다. */
  lockDoor() {
    if (this.ending || this.lock.wait > 0) return false;
    this.lock = { hold: LOCK.hold, wait: LOCK.wait };
    const at = this.active.find((a) => a.breach !== null);
    this.events.push({ type: "lock", useful: Boolean(at) });
    if (at) this.close(at);
    return true;
  }
  /** 비상 절차 2: 모든 회선을 끊었다 잇는다. */
  cutLines() {
    if (this.ending || this.cut.wait > 0) return false;
    this.cut = { hold: CUT.hold, wait: CUT.wait };
    const useful = Boolean(this.cam09 || this.dolls);
    if (this.cam09) {
      if (this.cam09.watched >= STARE.notice) this.clues.cam09 = true;
      this.endSpecial("cam09", "found", this.cam09.since);
      this.cam09 = null;
      if (this.viewing === "unknown") this.viewing = this.rules.cameras[0];
    }
    if (this.dolls) {
      this.endSpecial("dolls", "found", this.dolls.since);
      this.dolls = null;
    }
    this.events.push({ type: "cut", useful });
    if (!useful) this.blunder();
    return true;
  }
  /** 지침서에서 적은 적 없는 줄을 짚는다. */
  flagPage(line: "extra" | "other") {
    if (this.ending) return false;
    const right = line === "extra" && this.page !== null;
    if (right && this.page) {
      this.endSpecial("page", "found", this.page.since);
      this.page = null;
      this.clues.page = true;
    } else this.blunder();
    this.events.push({ type: "page", right });
    return right;
  }

  step(dt: number) {
    if (this.ending) return;
    this.elapsed += dt;
    const { rules } = this;
    const now = this.elapsed - this.base;
    const down = (v: number) => Math.max(0, v - dt);
    this.wait = down(this.wait);
    this.suspended = down(this.suspended);
    this.lock = { hold: down(this.lock.hold), wait: down(this.lock.wait) };
    this.cut = { hold: down(this.cut.hold), wait: down(this.cut.wait) };
    this.watched[this.viewing] = (this.watched[this.viewing] ?? 0) + dt;
    for (const [camera, left] of this.restoring) if (left <= dt) this.restoring.delete(camera);
      else this.restoring.set(camera, left - dt);

    while (this.plan.entries.length && this.plan.entries[0].at <= now) {
      const next = this.plan.entries.shift()!;
      this.late.push({ id: next.id, camera: next.camera, tries: 0, at: this.elapsed });
    }
    this.late = this.late.filter((entry) => {
      if (entry.at > this.elapsed) return true;
      if (this.start(entry)) return false;
      entry.tries++;
      entry.at = this.elapsed + 2;
      return entry.tries < 24;
    });
    while (this.plan.specials.length && this.plan.specials[0].at <= now) this.startSpecial(this.plan.specials.shift()!.id);

    for (const a of [...this.active]) this.advance(a, dt);
    if (this.sending) {
      this.sending.left -= dt;
      if (this.sending.left <= 0) this.judge();
    }
    this.special(dt);
    this.count(dt);
    if (this.ending) return;

    const hour = Math.floor(this.hour);
    if (hour !== this.hourNow) {
      this.hourNow = hour;
      this.events.push({ type: "hour", hour });
    }
    if (now >= rules.night) {
      if (this.level === "endless") {
        this.round++;
        this.base = this.elapsed;
        this.hourNow = 0;
        this.plan = makePlan(this.seed, this.level, this.round,this.theme);
      } else this.finish();
    }
  }

  private stageHere(a:Active,camera:CameraId){
    if(a.anomaly.id==="school/lobby/0317"){
      return a.anomaly.progressionStages.findIndex(s=>s.camera===camera)
    }
    return a.camera===camera?a.stage:-1
  }
  view(camera: CameraId = this.viewing): View {
    if (camera === "unknown" && (this.theme==="lab" || this.cam09)) {
      const seen = this.cam09?.watched ?? 0;
      return { camera, frames: seen > STARE.closer ? ["closer"] : seen > STARE.someone ? ["someone"] : [], effect: null, effectAge: 0, offline: this.cut.hold > 0 };
    }
    const here = this.active.filter((a) => this.stageHere(a,camera)>=0);
    const effect = here.find((a) => a.anomaly.visualEffect !== "patch");
    const frames = here.flatMap(a=>{
      const frame=a.anomaly.progressionStages[this.stageHere(a,camera)]?.frame
      if(!frame)return []
      const alt=this.theme==="lab"?null:alternate(this.theme,camera,frame)
      const period=frame==="tempo"?.31:frame==="ball"?.48:1.55
      return [alt&&Math.floor((this.elapsed-a.stageAt)/period)%2?alt:frame]
    });
    if (this.dolls) frames.push("doll");
    return { camera, frames, effect: (effect?.anomaly.visualEffect as Effect) ?? null, effectAge: effect ? this.elapsed - effect.since : 0, offline: this.cut.hold > 0 || this.restoring.has(camera) };
  }
  /** 이 카메라의 지금 신고 거리. 시험과 도움말에서 쓴다. */
  answers(camera: CameraId): Kind[] {
    return this.active.filter((a) => this.stageHere(a,camera)>=0 && a.breach === null).map((a) => kindAt(a.anomaly,this.stageHere(a,camera)));
  }

  // ── 안쪽 ──
  private box(a: Anomaly, stage: number, camera: Room) {
    const frame = a.progressionStages[stage]?.frame;
    return frame ? SCENES[camera]?.patches[frame]?.box : undefined;
  }
  /** 같은 자리에 겹치거나 함께 있으면 알아볼 수 없는 것은 미룬다. */
  private clashes(a: Anomaly, camera: Room) {
    for (const other of this.active) {
      if (other.anomaly.id === a.id) return true;
      if (a.severity === 3 && other.anomaly.severity === 3) return true;
      const places = new Set([camera, ...a.progressionStages.map((s) => s.camera ?? camera)]);
      const theirs = new Set([other.camera, ...other.anomaly.progressionStages.map((s) => s.camera ?? other.origin)]);
      const meet = [...places].filter((p) => theirs.has(p));
      if (!meet.length) continue;
      if(this.theme!=="lab" && a.visualEffect==="patch" && other.anomaly.visualEffect==="patch")return true;
      // 화면 효과는 한 번에 하나. 조각 그림과는 함께 있을 수 있다.
      const effects = Number(a.visualEffect !== "patch") + Number(other.anomaly.visualEffect !== "patch");
      if (effects === 2) return true;
      if (effects === 1) continue;
      if (a.incompatibleEvents.includes(other.anomaly.id) || other.anomaly.incompatibleEvents.includes(a.id)) return true;
      if (a.affectedObjects.some((o) => other.anomaly.affectedObjects.includes(o))) return true;
      for (let i = 0; i < a.progressionStages.length; i++)
        for (let k = other.stage; k < other.anomaly.progressionStages.length; k++) {
          const p = a.progressionStages[i].camera ?? camera;
          if (p !== (other.anomaly.progressionStages[k].camera ?? other.origin)) continue;
          const mine = this.box(a, i, p);
          const its = this.box(other.anomaly, k, p);
          if (!mine || !its || overlaps(mine, its)) return true;
        }
    }
    return this.active.filter((x) => x.camera === camera).length >= 2;
  }
  private start(entry: { id: string; camera: Room; tries: number }) {
    const a = catalogs[this.theme].byId.get(entry.id);
    if (!a) return true;
    if(this.cam09 && a.progressionStages.some(s=>(s.camera??entry.camera)==="unknown"))return false;
    if (this.clashes(a, entry.camera) || this.restoring.has(entry.camera)) return false;
    // 눈앞에서 바뀌면 누구나 안다. 다른 곳을 볼 때까지 기다리되 오래는 못 버틴다.
    const forced = this.viewing === entry.camera && a.triggerConditions.unwatched;
    if (forced && entry.tries < 5) return false;
    this.active.push({ uid: ++this.uid, anomaly: a, origin: entry.camera, camera: entry.camera, since: this.elapsed, stage: 0, stageAt: this.elapsed, seenAt: null, breach: null });
    this.events.push({ type: "spawn", camera: entry.camera, sound: a.soundEffect, burst: forced });
    if (forced) this.restoring.set(entry.camera, 0.35);
    this.act(a.onActivate, entry.camera);
    return true;
  }
  /** 자료에 적힌 이름을 실제 동작으로 바꾸는 유일한 곳. */
  private act(id: ActionId, camera: Room) {
    const table: Record<ActionId, () => void> = {
      none: () => {},
      burst: () => void this.restoring.set(camera, RESTORE),
      strain: () => void this.strain++,
      breach: () => this.end("visitor"),
    };
    table[id]();
  }
  private advance(a: Active, dt: number) {
    if (this.stageHere(a,this.viewing)>=0 && a.seenAt === null && this.cut.hold <= 0) a.seenAt = this.elapsed;
    const stages = a.anomaly.progressionStages;
    const next = stages[a.stage + 1];
    const busy = !!this.sending&&this.stageHere(a,this.sending.camera)>=0;
    if (next && !busy && a.anomaly.id!=="school/lobby/0317" && this.elapsed - a.stageAt >= next.after) {
      a.stage++;
      a.stageAt = this.elapsed;
      if (next.camera) a.camera = next.camera;
      if (a.camera !== a.origin && a.camera !== this.viewing) a.seenAt ??= null;
      this.restoring.set(a.camera, a.camera === this.viewing && a.anomaly.severity === 3 ? 0.5 : 0.01);
      const threat = a.anomaly.severity === 3;
      this.events.push({ type: "stage", camera: a.camera, threat });
      if (threat && a.stage === stages.length - 1) {
        a.breach = BREACH;
        this.events.push({ type: "knock" });
      }
    }
    if (a.breach !== null) {
      const before = a.breach;
      a.breach -= dt;
      if (Math.floor(before / 6) !== Math.floor(a.breach / 6) && a.breach > 0) this.events.push({ type: "knock" });
      if (a.breach <= 0) {
        this.act(a.anomaly.onExpire, a.camera);
      }
      return;
    }
    // 처리 중인 것은 시간이 다 되어도 결과를 기다린다.
    if (!busy && this.elapsed - a.since >= a.anomaly.duration * this.rules.patience) {
      this.note(a, "missed");
      this.active = this.active.filter((x) => x !== a);
      this.events.push({ type: "missed", camera: a.camera, name: a.anomaly.name });
      this.act(a.anomaly.onExpire, a.camera);
    }
  }
  private note(a: Active, outcome: Entry["outcome"]) {
    this.history.push({ id: a.anomaly.id, camera: a.camera, frame: a.anomaly.progressionStages[a.stage]?.frame ?? null, at: a.since, outcome, took: this.elapsed - a.since, seen: a.seenAt !== null });
  }
  private close(a: Active) {
    this.note(a, "found");
    this.right++;
    this.active = this.active.filter((x) => x !== a);
    if (a.anomaly.id === "office/screens-guard" || (this.theme!=="lab"&&a.camera==="unknown")) this.clues.screens = true;
    this.restoring.set(a.camera, RESTORE);
    this.act(a.anomaly.onResolve, a.camera);
    this.events.push({ type: "found", camera: a.camera, name: a.anomaly.name, took: this.elapsed - a.since });
  }
  private judge() {
    const { camera, kind } = this.sending!;
    this.sending = null;
    // 문 앞까지 온 사람은 신고로 막을 수 없다.
    const here = this.active.filter((a) => this.stageHere(a,camera)>=0 && a.breach === null);
    const hit = here.find((a) => kindAt(a.anomaly,this.stageHere(a,camera)) === kind) ?? here.find((a) => (!a.anomaly.progressionStages[a.stage]?.kind && a.anomaly.also.includes(kind)) || (a.anomaly.progressionStages[a.stage]?.kind==="intruder" && (kind==="extra"||kind==="mirror")));
    if (hit) {
      hit.stage=this.stageHere(hit,camera)
      hit.camera=camera
      this.close(hit);
      return;
    }
    this.events.push({ type: "wrong", camera, near: here.length > 0 });
    this.blunder();
  }
  private blunder() {
    this.wrong++;
    this.wait = this.rules.penalty;
    this.wrongs = [...this.wrongs.filter((t) => this.elapsed - t < SPAM.window), this.elapsed];
    if (this.wrongs.length >= SPAM.count) {
      this.suspended = SPAM.hold;
      this.wrongs = [];
      this.events.push({ type: "suspended" });
    }
  }
  private startSpecial(id: SpecialId) {
    if (id === "cam09") { this.cam09 = { since: this.elapsed, watched: 0 }; if(this.theme!=="lab" && this.viewing==="unknown")this.viewing=this.rules.cameras[0]; }
    else if (id === "dolls") this.dolls = { since: this.elapsed };
    else this.page = { since: this.elapsed };
    this.events.push({ type: "special", id, on: true });
  }
  private endSpecial(id: SpecialId, outcome: Entry["outcome"], since: number) {
    this.history.push({ id: `special/${id}`, camera: id === "cam09" ? "unknown" : "lobby", frame: id === "dolls" ? "doll" : null, at: since, outcome, took: this.elapsed - since, seen: true });
    if (outcome === "found") this.right++;
    else {
      this.strain++;
      this.events.push({ type: "missed", camera: "unknown", name: id === "cam09" ? "CAM 09" : id === "dolls" ? "모든 화면의 인형" : "바뀐 지침" });
    }
    this.events.push({ type: "special", id, on: false });
  }
  private special(dt: number) {
    if (this.cam09) {
      if (this.viewing === "unknown" && this.cut.hold <= 0) this.cam09.watched += dt;
      if (this.cam09.watched >= STARE.end) {
        this.endSpecial("cam09", "missed", this.cam09.since);
        this.end("worker");
      } else if (this.elapsed - this.cam09.since > 55) {
        this.endSpecial("cam09", "missed", this.cam09.since);
        this.cam09 = null;
        if (this.viewing === "unknown") this.viewing = this.rules.cameras[0];
      }
    }
    if (this.dolls && this.elapsed - this.dolls.since > 50) {
      this.endSpecial("dolls", "missed", this.dolls.since);
      this.dolls = null;
    }
  }
  private count(dt: number) {
    if (this.active.length >= this.rules.most) {
      if (this.alarm === null) {
        this.alarm = this.rules.grace;
        this.events.push({ type: "alarm", on: true });
      }
      this.alarm -= dt;
      if (this.alarm <= 0) this.end("handover");
    } else if (this.alarm !== null) {
      this.alarm = null;
      this.events.push({ type: "alarm", on: false });
    }
  }
  private finish() {
    // 퇴근할 때까지 남아 있던 것도 놓친 것이다.
    this.leave();
    if (this.page) this.endSpecial("page", "missed", this.page.since);
    if (this.cam09) this.endSpecial("cam09", "missed", this.cam09.since);
    if (this.dolls) this.endSpecial("dolls", "missed", this.dolls.since);
    const missed = this.history.filter((h) => h.outcome === "missed").length;
    const { screens, cam09, page } = this.clues;
    this.end(screens && cam09 && page ? "truth" : missed === 0 && this.wrong <= 1 ? "perfect" : "normal");
  }
  private leave() {
    for (const a of this.active) this.note(a, "missed");
    this.active = [];
  }
  private end(ending: EndingId) {
    if (this.ending) return;
    this.leave();
    this.ending = ending;
    this.events.push({ type: "end", ending });
  }
}

export interface Report {
  found: number;
  missed: number;
  wrong: number;
  /** 신고한 것 가운데 맞은 비율. 신고가 없으면 null. */
  accuracy: number | null;
  /** 화면을 처음 본 뒤가 아니라 일이 생긴 뒤부터 잰다. */
  average: number | null;
  score: number;
  grade: "S" | "A" | "B" | "C" | "D";
  /** 가장 오래 본 카메라. */
  favorite: CameraId | null;
  elapsed: number;
}
export function report(shift: Shift): Report {
  const found = shift.history.filter((h) => h.outcome === "found");
  const missed = shift.history.length - found.length;
  const accuracy = shift.right + shift.wrong ? shift.right / (shift.right + shift.wrong) : null;
  const average = found.length ? found.reduce((sum, h) => sum + h.took, 0) / found.length : null;
  const raw = found.reduce((sum, h) => sum + 100 * (catalogs[shift.theme].byId.get(h.id)?.severity ?? 2) + Math.max(0, 60 - h.took), 0) - shift.wrong * 60 - missed * 40;
  const survived = shift.ending === "normal" || shift.ending === "perfect" || shift.ending === "truth";
  const rate = shift.history.length ? found.length / shift.history.length : 0;
  const grade = !survived && shift.level !== "endless" ? "D" : rate >= 0.97 && shift.wrong <= 1 ? "S" : rate >= 0.88 && shift.wrong <= 4 ? "A" : rate >= 0.72 ? "B" : "C";
  const favorite = (Object.entries(shift.watched) as [CameraId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { found: found.length, missed, wrong: shift.wrong, accuracy, average, score: Math.max(0, Math.round((raw + (survived ? 300 : 0)) * shift.rules.bonus)), grade, favorite, elapsed: shift.elapsed };
}
export const label = (camera: CameraId) => `CAM ${String(CAMERAS[camera].no).padStart(2, "0")}`;
export { ANOMALIES };
