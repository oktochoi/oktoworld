"use client";

import { useEffect, useRef, useState } from "react";
import { NOISE } from "@/features/lab/gravity/scene/glsl";
import { Slider } from "../face-match/slider";
import { Choice } from "../motion/controls";
import { Lab } from "./plot";

const STAGES = [
  { id: "0", label: "노이즈" },
  { id: "1", label: "색" },
  { id: "2", label: "낮과 밤" },
  { id: "3", label: "울퉁불퉁" },
  { id: "4", label: "바다와 구름" },
  { id: "5", label: "대기" },
] as const;
const NOTES = [
  "구의 표면에서 읽은 노이즈 값 그대로입니다. 어두운 곳이 낮고 밝은 곳이 높습니다.",
  "높이에 따라 바다, 숲, 산, 눈의 색을 골랐습니다.",
  "법선과 빛의 방향을 내적해 밝기를 정했습니다.",
  "이웃한 높이를 두 번 더 읽어 법선을 기울였습니다. 정점은 하나도 움직이지 않았습니다.",
  "바다에만 반짝임을 넣고, 다른 노이즈로 구름을 덮었습니다.",
  "가장자리로 갈수록 푸른빛을 더했습니다.",
];

const VERTEX = `attribute vec2 at; varying vec2 vAt; void main() { vAt = at; gl_Position = vec4(at, 0.0, 1.0); }`;
/** three.js 없이 네모 한 장에 그린 구. 게임의 지구형 행성을 단계별로 줄인 것이다. */
const FRAGMENT = `
precision highp float;
varying vec2 vAt;
uniform vec2 uAspect;
uniform float uTime;
uniform float uScale;
uniform float uWarp;
uniform int uOctaves;
uniform int uStage;
${NOISE}
float land(vec3 p) {
  vec3 q = p * uScale + 3.7;
  vec3 w = vec3(snoise(q), snoise(q + 7.1), snoise(q + 13.7));
  return fbm(q + w * uWarp, uOctaves);
}
float relief(vec3 p) { return max(land(p) - 0.02, 0.0); }
mat3 spin(float a) { return mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a)); }
void main() {
  vec2 uv = vAt * uAspect * 1.22;
  float r2 = dot(uv, uv);
  vec3 sun = normalize(vec3(-0.65, 0.35, 0.62));
  vec3 color = vec3(0.002, 0.004, 0.012);
  if (r2 < 1.0) {
    vec3 n = vec3(uv, sqrt(1.0 - r2));
    mat3 turn = spin(uTime * 0.12);
    vec3 p = turn * n;
    float h = land(p) - 0.02;
    if (uStage == 0) {
      color = vec3(h * 0.9 + 0.5);
      color *= color;
    } else {
      vec3 sea = mix(vec3(0.01, 0.05, 0.2), vec3(0.03, 0.3, 0.42), smoothstep(-0.25, 0.0, h));
      vec3 ground = mix(vec3(0.05, 0.17, 0.05), vec3(0.42, 0.34, 0.16), smoothstep(0.0, 0.25, h));
      ground = mix(ground, vec3(0.9), smoothstep(0.3, 0.45, h));
      float isLand = smoothstep(0.0, 0.015, h);
      vec3 albedo = mix(sea, ground, isLand);
      vec3 normal = n;
      if (uStage >= 3) {
        vec3 t = normalize(cross(p, vec3(0.13, 0.98, 0.11)));
        vec3 b = cross(p, t);
        float e = 0.008;
        vec3 slope = (t * (relief(p + t * e) - relief(p)) + b * (relief(p + b * e) - relief(p))) / e;
        normal = normalize(n - transpose3(turn) * slope * 0.14);
      }
      float cover = 0.0;
      if (uStage >= 4) {
        vec3 c = spin(uTime * 0.03) * p * vec3(2.2, 3.6, 2.2);
        cover = smoothstep(0.05, 0.5, fbm(c + 0.5 * vec3(snoise(c), snoise(c + 4.0), snoise(c - 4.0)), 5) + 0.06);
        albedo = mix(albedo, vec3(0.95), cover);
        normal = normalize(mix(normal, n, cover));
      }
      float light = uStage >= 2 ? max(dot(normal, sun), 0.0) * smoothstep(-0.05, 0.15, dot(n, sun)) * 1.5 + 0.02 : 1.0;
      color = albedo * light;
      if (uStage >= 4) {
        vec3 halfway = normalize(sun + vec3(0.0, 0.0, 1.0));
        color += pow(max(dot(n, halfway), 0.0), 70.0) * (1.0 - isLand) * (1.0 - cover) * 0.8;
      }
      if (uStage >= 5) {
        float day = smoothstep(-0.25, 0.5, dot(n, sun));
        color = mix(color, vec3(0.3, 0.58, 1.0) * day, pow(1.0 - n.z, 2.6) * 0.9);
      }
    }
  } else if (uStage >= 5) {
    float outside = sqrt(r2) - 1.0;
    color += vec3(0.3, 0.58, 1.0) * exp(-outside * 24.0) * smoothstep(-0.5, 0.7, dot(normalize(vec3(uv, 0.0)), sun)) * 0.8;
  }
  gl_FragColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
}`.replace("float land(vec3 p)", "mat3 transpose3(mat3 m) { return mat3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]); }\nfloat land(vec3 p)");

/** 노이즈에서 행성까지 한 단계씩 켜 본다. */
export function ShaderProbe() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<(typeof STAGES)[number]["id"]>("0");
  const [octaves, setOctaves] = useState(5);
  const [scale, setScale] = useState(13);
  const [warp, setWarp] = useState(4);
  const [failed, setFailed] = useState(false);
  const values = useRef({ stage: 0, octaves, scale, warp });
  useEffect(() => {
    values.current = { stage: Number(stage), octaves, scale, warp };
  }, [stage, octaves, scale, warp]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) {
      setFailed(true);
      return;
    }
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, "at");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = { aspect: u("uAspect"), time: u("uTime"), scale: u("uScale"), warp: u("uWarp"), octaves: u("uOctaves"), stage: u("uStage") };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frame = 0;
    const draw = (now: number) => {
      const ratio = Math.min(1.5, devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      const short = Math.min(width, height);
      gl.uniform2f(uniforms.aspect, width / short, height / short);
      gl.uniform1f(uniforms.time, still ? 2 : now / 1000);
      gl.uniform1f(uniforms.scale, values.current.scale / 10);
      gl.uniform1f(uniforms.warp, values.current.warp / 10);
      gl.uniform1i(uniforms.octaves, values.current.octaves);
      gl.uniform1i(uniforms.stage, values.current.stage);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <Lab title="노이즈가 행성이 되기까지" note="단계를 차례로 눌러 보세요. 그림 파일은 하나도 쓰지 않습니다.">
      {failed ? (
        <p>이 브라우저에서 WebGL을 열지 못했습니다.</p>
      ) : (
        <canvas ref={canvasRef} role="img" aria-label={NOTES[Number(stage)]} className="block h-72 w-full rounded-control bg-[#03050B] sm:h-96" />
      )}
      <p role="status" className="mt-3 leading-normal">
        {NOTES[Number(stage)]}
      </p>
      <div className="mt-3 space-y-2">
        <Choice label="단계" options={STAGES} value={stage} onChange={setStage} />
        <Slider label={`겹치는 횟수(옥타브) ${octaves}`} value={octaves} min={1} max={7} onChange={setOctaves} />
        <Slider label={`무늬의 촘촘함 ${(scale / 10).toFixed(1)}`} value={scale} min={4} max={40} onChange={setScale} />
        <Slider label={`비틀기 ${(warp / 10).toFixed(1)}`} value={warp} min={0} max={15} onChange={setWarp} />
      </div>
    </Lab>
  );
}
