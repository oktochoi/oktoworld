"use client";

import { useEffect, useRef, useState } from "react";
import { src } from "@/features/games/night-shift/film";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Check, Choice } from "@/features/articles/motion/controls";
import { fragment, STAGES, vertex, type StageId } from "./cctv-shader";

const NAMES: Record<StageId, string> = { lens: "렌즈 왜곡", split: "색 번짐", scan: "주사선", block: "뭉개진 색", grain: "센서 잡음", glitch: "전송 간섭", vignette: "어두운 가장자리" };
const ROOMS = [
  { id: "hallway", label: "복도" },
  { id: "parking", label: "주차장" },
  { id: "storage", label: "창고" },
] as const;

/** 3번 글: 깨끗한 그림이 CCTV가 되기까지의 단계를 하나씩 켠다. */
export function CctvProbe() {
  const [on, setOn] = useState<StageId[]>([]);
  const [room, setRoom] = useState<(typeof ROOMS)[number]["id"]>("hallway");
  const [k, setK] = useState(0.35);
  const [amount, setAmount] = useState(1.2);
  const [state, setState] = useState<"wait" | "ready" | "none" | "failed">("wait");
  const canvas = useRef<HTMLCanvasElement>(null);
  const gl = useRef<WebGLRenderingContext | null>(null);
  const at = useRef<Record<string, WebGLUniformLocation | null>>({});
  const time = useRef(0);
  const moving = on.includes("grain") || on.includes("glitch");

  const draw = () => {
    const g = gl.current;
    if (!g || g.isContextLost() || state !== "ready") return;
    g.viewport(0, 0, g.canvas.width, g.canvas.height);
    g.uniform2f(at.current.size, g.canvas.width, g.canvas.height);
    g.uniform1f(at.current.time, time.current);
    g.uniform1f(at.current.k, k);
    g.uniform1f(at.current.amount, amount);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  useEffect(() => {
    const element = canvas.current!;
    const g = element.getContext("webgl", { alpha: false, antialias: false });
    gl.current = g;
    if (!g) {
      queueMicrotask(() => setState("none"));
      return;
    }
    const buffer = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const texture = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, texture);
    for (const [name, value] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, name, value);
    return () => {
      g.deleteBuffer(buffer);
      g.deleteTexture(texture);
      gl.current = null;
    };
  }, []);
  // 단계를 바꾸면 그 단계만 담은 셰이더를 새로 만든다.
  useEffect(() => {
    const g = gl.current;
    if (!g) return;
    const program = g.createProgram()!;
    for (const [kind, text] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment(on)]] as const) {
      const shader = g.createShader(kind)!;
      g.shaderSource(shader, text);
      g.compileShader(shader);
      g.attachShader(program, shader);
      g.deleteShader(shader);
    }
    g.linkProgram(program);
    g.useProgram(program);
    const place = g.getAttribLocation(program, "at");
    g.enableVertexAttribArray(place);
    g.vertexAttribPointer(place, 2, g.FLOAT, false, 0, 0);
    at.current = Object.fromEntries(["size", "time", "k", "amount"].map((n) => [n, g.getUniformLocation(program, n)]));
    return () => g.deleteProgram(program);
  }, [on]);
  useEffect(() => {
    let alive = true;
    const image = new Image();
    image.onload = () => {
      const g = gl.current;
      if (!alive || !g) return;
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, image);
      setState("ready");
    };
    image.onerror = () => alive && setState("failed");
    image.src = src(room, "base");
    return () => {
      alive = false;
    };
  }, [room]);
  useEffect(draw);
  const ref = useLoop(moving && state === "ready", (dt) => {
    time.current = (time.current + dt) % 100;
    draw();
  });
  const toggle = (id: StageId, yes: boolean) => setOn(STAGES.filter((s) => (s === id ? yes : on.includes(s))));
  return (
    <Lab innerRef={ref} title="깨끗한 방을 낡은 카메라로 보기" note="처음에는 아무 처리도 하지 않은 그림입니다. 하나씩 켜 보세요. 잡음과 간섭을 켜야 화면이 움직이기 시작합니다.">
      <div className="relative overflow-hidden rounded-control bg-black">
        <canvas ref={canvas} width={960} height={540} role="img" aria-label={`${ROOMS.find((r) => r.id === room)!.label} 장면. 켠 처리: ${on.map((s) => NAMES[s]).join(", ") || "없음"}`} className="block aspect-video w-full" />
        {state !== "ready" && <p className="absolute inset-0 grid place-items-center text-white">{state === "wait" ? "불러오는 중" : state === "none" ? "이 브라우저에서는 WebGL을 쓸 수 없습니다" : "그림을 불러오지 못했습니다"}</p>}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-4">
        {STAGES.map((id) => (
          <Check key={id} label={NAMES[id]} checked={on.includes(id)} onChange={(yes) => toggle(id, yes)} />
        ))}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <Slider label={`왜곡 k = ${k.toFixed(2)}${k > 0 ? " (볼록)" : k < 0 ? " (오목)" : ""}`} min={-0.3} max={0.6} step={0.01} value={k} onChange={(v) => { setK(v); if (!on.includes("lens")) toggle("lens", true); }} />
        <Slider label={`잡음의 세기 ${amount.toFixed(1)}`} min={0} max={4} step={0.1} value={amount} onChange={(v) => { setAmount(v); if (!on.includes("grain")) toggle("grain", true); }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => setOn(on.length ? [] : [...STAGES])}>{on.length ? "모두 끄기" : "모두 켜기"}</Action>
        <Choice label="장면" options={ROOMS} value={room} onChange={setRoom} />
      </div>
    </Lab>
  );
}
