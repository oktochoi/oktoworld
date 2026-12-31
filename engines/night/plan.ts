import { createRandom } from "../random.ts";
import { catalogs, type Theme } from "./themes.ts";
import { type Anomaly, type Kind, type Room, type SpecialId } from "./anomalies.ts";
import { LEVELS, type Level } from "./levels.ts";
import { SCENES } from "./scenes.ts";

export interface Entry {
  at: number;
  camera: Room;
  id: string;
}
export interface SpecialEntry {
  at: number;
  id: SpecialId;
}
export interface Plan {
  entries: Entry[];
  specials: SpecialEntry[];
}

/** 그림이 있는 이상현상인지. 화면 효과는 그림이 필요 없다. */
export const drawable = (a: Anomaly) => a.visualEffect !== "patch" || a.progressionStages.every((s) => SCENES[s.camera ?? (a.cameraId as Room)]?.patches[s.frame]);

/**
 * 하룻밤의 사건표. 씨앗과 난이도만으로 정해지고 보는 사람이 무엇을 하든 바뀌지 않는다.
 * 그래서 같은 씨앗을 받은 두 사람은 같은 순서로 같은 일을 겪는다.
 * 실제로 일어나는 때는 화면을 보고 있는지에 따라 조금 늦춰질 수 있다(shift.ts).
 */
export function makePlan(seed: number, level: Level, round = 0, theme:Theme="lab"): Plan {
  const rules = LEVELS[level];
  const random = createRandom((seed ^ Math.imul(round + 1, 0x9e3779b1)) >>> 0);
  for (let i = 0; i < 3; i++) random();
  const cameras = rules.cameras;
  const usable = catalogs[theme].events.filter((a) => (a.cameraId === "any" || cameras.includes(a.cameraId)) && a.progressionStages.every((s) => !s.camera || cameras.includes(s.camera)) && (theme!=="lab" || drawable(a)));
  const entries: Entry[] = [];
  const used = new Map<string, number>();
  const perCamera = new Map<Room, number>(cameras.map((c) => [c, 0]));
  const recentKinds: Kind[] = [];
  let lastThreat = -999;
  let lastEffect = -999;
  let t = round ? 4 : rules.quiet;
  const step = (progress: number) => {
    const hurry = Math.max(0.62, 1 - round * 0.08);
    return (rules.gap[0] + (rules.gap[1] - rules.gap[0]) * progress) * (0.72 + random() * 0.56) * hurry;
  };
  while (t < rules.night - 14) {
    const hour = round ? 6 * (0.35 + (0.65 * t) / rules.night) : (6 * t) / rules.night;
    const options: { a: Anomaly; camera: Room; w: number }[] = [];
    const last = entries[entries.length - 1];
    for (const a of usable) {
      if (hour < a.minimumHour || hour > a.maximumHour) continue;
      // 자정 무렵에는 알아보기 쉬운 것만 나온다.
      if (!round && hour < 0.9 && a.severity > 1) continue;
      if (a.severity === 3 && (t - lastThreat < 130 || t > rules.night - 60)) continue;
      const effect = a.visualEffect !== "patch";
      if (effect && t - lastEffect < 45) continue;
      const times = used.get(a.id) ?? 0;
      if (times && a.cameraId !== "any") continue;
      for (const camera of a.cameraId === "any" ? cameras : [a.cameraId]) {
        // 한 화면에 몰리지 않게 덜 쓴 카메라에 무게를 싣고, 바로 앞과 같은 곳은 피한다.
        if (last?.camera === camera) continue;
        const fair = 1 / (1 + (perCamera.get(camera) ?? 0)) ** 1.6;
        const variety = recentKinds.includes(a.category) ? 0.25 : 1;
        const share = a.cameraId === "any" ? 1 / cameras.length : 1;
        options.push({ a, camera, w: a.spawnWeight * fair * variety * share * (times ? 0.3 / times : 1) });
      }
    }
    if (!options.length) {
      // 쓸 것이 다 떨어지면 처음부터 다시 섞는다.
      if (!used.size) break;
      used.clear();
      continue;
    }
    let pick = random() * options.reduce((sum, o) => sum + o.w, 0);
    const chosen = options.find((o) => (pick -= o.w) <= 0) ?? options[options.length - 1];
    entries.push({ at: Math.round(t * 10) / 10, camera: chosen.camera, id: chosen.a.id });
    used.set(chosen.a.id, (used.get(chosen.a.id) ?? 0) + 1);
    perCamera.set(chosen.camera, (perCamera.get(chosen.camera) ?? 0) + 1);
    recentKinds.push(chosen.a.category);
    if (recentKinds.length > 2) recentKinds.shift();
    if (chosen.a.severity === 3) lastThreat = t;
    if (chosen.a.visualEffect !== "patch") lastEffect = t;
    t += step(t / rules.night);
  }
  const specials: SpecialEntry[] = [];
  if (rules.specials) {
    const at = (lo: number, hi: number) => Math.round(((lo + random() * (hi - lo)) / 6) * rules.night * 10) / 10;
    specials.push({ at: at(1.9, 2.7), id: "cam09" }, { at: at(3.4, 4.1), id: "page" }, { at: at(4.6, 5.2), id: "dolls" });
    // 숨은 이야기의 조각 하나는 어느 밤에나 있어야 한다.
    if (theme==="lab" && cameras.includes("office") && !entries.some((e) => e.id === "office/screens-guard")) {
      const late = entries.filter((e) => e.camera === "office" && e.at > rules.night / 2 && !e.id.startsWith("any/"));
      if (late.length) late[0].id = "office/screens-guard";
      else entries.push({ at: Math.round(rules.night * 0.55 * 10) / 10, camera: "office", id: "office/screens-guard" });
      entries.sort((a, b) => a.at - b.at);
    }
  }
  if(theme!=="lab"){
    // Camera nine is the auxiliary feed. Replace existing slots, never add to the difficulty budget.
    const {stories,events}=catalogs[theme]
    const eligible=stories.filter(a=>a.progressionStages.every(s=>s.camera==="unknown" || cameras.includes(s.camera!)))
    const rare=theme==="school"?stories[1]:stories[2]
    const common=eligible.filter(a=>a!==rare)
    const story=eligible.includes(rare)&&random()<.16?rare:common[Math.floor(random()*common.length)]
    const ninth=events.filter(a=>a.cameraId==="unknown")
    function replace(at:number,a:Anomaly,exact=false){
      const slot=entries.filter(e=>!e.id.endsWith("/visitor")).sort((x,y)=>Math.abs(x.at-at)-Math.abs(y.at-at))[0]
      if(slot){slot.id=a.id;slot.camera=a.cameraId as Room;if(exact)slot.at=at}
    }
    if(story){
      const when=story===rare?(theme==="school"?197/360:.69):.61
      replace(rules.night*when,story,true)
    }
    replace(rules.night*.86,ninth[Math.floor(random()*ninth.length)])
    entries.sort((a,b)=>a.at-b.at)
  }
  return { entries, specials };
}
