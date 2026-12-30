/** 글의 체험과 시간 재기에 쓰는 셰이더. 단계마다 컴파일할 때 켜고 끌 수 있게 나눈 것 말고는 게임의 식과 같다. */
export const STAGES = ["lens", "split", "scan", "block", "grain", "glitch", "vignette"] as const;
export type StageId = (typeof STAGES)[number];

export const vertex = `
attribute vec2 at;
varying vec2 uv;
void main() { uv = at * 0.5 + 0.5; gl_Position = vec4(at, 0.0, 1.0); }`;

export const fragment = (on: readonly StageId[]) => `
precision highp float;
${on.map((s) => `#define ${s.toUpperCase()}`).join("\n")}
varying vec2 uv;
uniform sampler2D scene;
uniform vec2 size;
uniform float time;
uniform float k;
uniform float amount;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float value(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 read(vec2 p) { return texture2D(scene, clamp(p, 0.001, 0.999)).rgb; }

void main() {
  vec2 p = uv;
#ifdef LENS
  vec2 aspect = vec2(size.x / size.y, 1.0);
  vec2 q = (p - 0.5) * aspect;
  float corner = 0.25 * (aspect.x * aspect.x + 1.0);
  float most = k < 0.0 ? 1.0 : 1.0 + k * corner;
  p = q * (1.0 + k * dot(q, q)) / most / aspect + 0.5;
#endif
  float line = floor(uv.y * 240.0);
  float tick = floor(time * 24.0);
  float band = 0.0;
#ifdef GLITCH
  band = smoothstep(0.55, 1.0, value(vec2(uv.y * 5.0 - time * 2.2, tick * 0.37)));
  p.x += 0.5 * (band * 0.09 * (hash(vec2(line, tick)) - 0.5) + 0.012 * (value(vec2(line * 0.3, time * 9.0)) - 0.5));
#endif
  vec3 color = read(p);
#ifdef SPLIT
  vec2 d = (uv - 0.5) * 0.006;
  color = vec3(read(p + d).r, color.g, read(p - d).b);
#endif
#ifdef BLOCK
  vec2 cell = vec2(size.x / size.y * 54.0, 54.0);
  vec3 rough = read((floor(p * cell) + 0.5) / cell);
  vec3 luma = vec3(0.299, 0.587, 0.114);
  color = mix(color, vec3(dot(color, luma)) + (rough - dot(rough, luma)), 0.7);
  color = mix(color, floor(color * 40.0 + 0.5) / 40.0, 0.6);
#endif
#ifdef GRAIN
  float y = dot(color, vec3(0.299, 0.587, 0.114));
  float g = hash(uv * size + fract(time) * 517.0) - 0.5;
  color += g * amount * (0.075 + 0.075 * (1.0 - y));
#endif
#ifdef GLITCH
  float snow = hash(vec2(floor(uv.x * 420.0), line) + tick * 7.3);
  color = mix(color, vec3(snow * 0.8), 0.5 * (0.16 + band * 0.7));
#endif
#ifdef SCAN
  color *= 0.93 + 0.07 * sin(uv.y * size.y * 1.6);
#endif
#ifdef VIGNETTE
  vec2 v = uv - 0.5;
  color *= 1.0 - dot(v, v) * 0.9;
#endif
  gl_FragColor = vec4(color, 1.0);
}`;
