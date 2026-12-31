import { ANOMALIES, BY_ID, CAMERAS, CODEX, make, type Anomaly, type CameraId, type Kind, type Stage } from "./anomalies.ts";
import { SCENES, type Scene } from "./scenes.ts";
import { EXPANSION } from "./expansion-scenes.ts";
import { school } from "./school.ts";
import { park } from "./park.ts";

export type Theme = "lab" | "school" | "park";
export interface Location {
 folder:string; name:string; en:string; events:[string,Kind,string,string][];
}
export const themes = {
  lab:{name:"해무연구소",about:"자정부터 여섯 시까지, 화면에서 달라진 것을 찾아 신고하세요.",cover:"hallway"},
 school:{name:"자명고등학교",about:"문 닫은 학교에서 종이 울리고 출석을 다시 부릅니다.",cover:"lobby"},
 park:{name:"퐁이랜드",about:"문을 닫은 놀이공원에 입장객이 계속 늘어납니다.",cover:"hallway"}
} as const;
export const slots=Object.keys(CAMERAS) as CameraId[];
export const isTheme=(s:unknown):s is Theme=>s==="lab"||s==="school"||s==="park";
export function location(theme:Theme,slot:CameraId){
 return theme==="lab"?{...CAMERAS[slot],folder:slot}:(theme==="school"?school:park)[CAMERAS[slot].no-1];
}
export function scene(theme:Theme,slot:CameraId):Scene{
 return theme==="lab"?SCENES[slot]:EXPANSION[location(theme,slot).folder];
}
export function folder(theme:Theme,slot:CameraId){
 return theme==="lab"?slot:"expansion/"+location(theme,slot).folder;
}
export function specialFrame(theme:Theme,key:string){
 if(theme==="lab")return key
 if(key==="someone")return theme==="school"?"air":"crowd"
 if(key==="closer")return theme==="school"?"dj":"gather"
 if(key==="visitor-4")return theme==="school"?"shade":"party"
 return key
}

function build(theme:"school"|"park",rooms:Location[]){
 const out:Anomaly[]=[]
 function event(index:number, key:string,kind:Kind,name:string,note:string, stages?:Stage[]){
 const slot=slots[index]
 const a=make(slot,key,kind,name,note,{
   severity:kind==="intruder"||stages?2:1,
   soundEffect:kind==="door"?"door":kind==="intruder"?"steps":kind==="move"?"drag":kind==="light"?"hum-off":kind==="mirror"?"glass":"none",
   also:kind==="mirror"?["intruder"]:kind==="intruder"?["extra","mirror"]:kind==="door"?["move"]:kind==="move"?["extra"]:kind==="space"?["extra","gone"]:[],
   stages,
 })
 a.id=theme+"/"+slot+"/"+key
 out.push(a)
 return a
 }
 rooms.forEach((room,i)=>room.events.forEach(([key,kind,name,note])=>{
 const sequence=room.folder==="s_hall"?({locker:["ajar","locker"],dark:["dim","dark"],near:["student","near"]} as Record<string,string[]>)[key]:undefined
 event(i,key,kind,name,note,sequence?.map((frame,n)=>({frame,after:n?10:0})))
 }))
 const chain=(key:string,name:string,steps:[number,string,Kind][])=>{
 const stages=steps.map(([n,frame,kind],i)=>({camera:slots[n-1],frame,kind,after:i?18:0}))
 const a=event(steps[0][0]-1,key,steps[0][2],name,[...new Set(steps.map(([n])=>rooms[n-1].name))].join(", "),stages)
 a.triggerConditions.unwatched=false
 return a
 }
 const stories=theme==="school"?[
 chain("absent","결석한 학생",[[1,"missing","gone"],[2,"bag","intruder"],[3,"sit","intruder"],[9,"air","light"]]),
 chain("0317","새벽 3시 17분",[[1,"late","text"],[6,"time","move"],[8,"time","move"],[9,"signal","light"]]),
 chain("lesson","마지막 수업",[[6,"chairs","move"],[7,"lights","light"],[1,"class","intruder"]])
 ]:[
 chain("lost","퐁이가 사라졌다",[[6,"gone","gone"],[4,"pong","extra"],[2,"pong","intruder"],[1,"close","intruder"]]),
 chain("guest","입장객 1명",[[1,"count","text"],[3,"rider","intruder"],[8,"candles","light"],[9,"move","move"]]),
 chain("parade","심야 퍼레이드",[[2,"bulbs","light"],[3,"spin","move"],[9,"crowd","intruder"],[9,"move","move"]])
 ]
 // 문 잠금은 첫 장면 신고를 놓친 경우에만 필요하다.
 const visitor=theme==="school"?chain("visitor","닫힌 학교의 방문자",[[2,"student","intruder"],[2,"near","intruder"],[1,"student","intruder"]]):chain("visitor","마지막 손님",[[1,"seller","intruder"],[1,"stand","move"],[1,"close","intruder"]])
 visitor.severity=3;visitor.onExpire="breach";visitor.duration=999;visitor.minimumHour=1.3
 const common=ANOMALIES.filter(a=>a.cameraId==="any")
 const all=[...out,...common]
 return {stories,events:all.filter(a=>!stories.includes(a)),byId:new Map(all.map(a=>[a.id,a])),codex:[...all.map(a=>a.id),...CODEX.filter(id=>id.startsWith("special/"))]}
}
export const catalogs={lab:{events:ANOMALIES,stories:[] as Anomaly[],byId:BY_ID,codex:CODEX},school:build("school",school),park:build("park",park)}
export const alternate=(theme:Theme,room:CameraId,key:string)=>{
 const folderName=location(theme,room).folder
 return ["s_gym/ball","s_music/tempo","carousel/spin","p_wheel/spin","p_wheel/swing","p_square/move"].includes(folderName+"/"+key)?key+"2":null
}
export const kindAt=(a:Anomaly,index:number)=>a.progressionStages[index]?.kind??a.category;

