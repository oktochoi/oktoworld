import * as THREE from "three";
import { BILLBOARD_VERTEX, NOISE } from "./glsl";

/**
 * 블랙홀. 화면의 점마다 빛 한 줄기를 거꾸로 쏘아 휘는 길을 따라간다.
 * 회전하지 않는 블랙홀(슈바르츠실트) 둘레에서 빛이 그리는 곡선은
 * d²x/dλ² = -1.5·h²·x/r⁵ (사건의 지평선 반지름 = 1)을 풀면 나온다.
 * 걸음 수가 적은 근사이고, 뒤의 다른 천체는 휘지 않고 배경 하늘과 원반만 휜다.
 * 천체의 움직임은 이 식과 상관없이 뉴턴의 중력으로 계산한다.
 */
export const LENS_REACH = 13;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vWorld;
uniform float uTime;
uniform float uSeed;
uniform float uHue;
uniform float uRadius;
uniform vec3 uCenter;
uniform int uSteps;
uniform samplerCube uSky;
uniform mat3 uSkyTurn;
uniform float uSkyPower;
${NOISE}

const float INNER = 2.6;
const float OUTER = 8.0;

/** 원반의 결. 안쪽이 빨리 돌아 무늬가 끝없이 감기므로 두 벌을 번갈아 흐리게 바꿔 쓴다. */
float streaks(float r, float angle, float t) {
  float speed = 2.4 / pow(r, 1.5);
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    float phase = fract(t * 0.06 + float(i) * 0.5);
    float a = angle - speed * (phase - 0.5) * 16.0;
    float n = snoise(vec3(cos(a) * r * 0.55, sin(a) * r * 0.55, r * 1.9 + uSeed * 10.0 + float(i) * 7.0));
    n += 0.5 * snoise(vec3(cos(a) * r * 1.5, sin(a) * r * 1.5, r * 4.5 + float(i) * 3.0));
    sum += (n * 0.4 + 0.5) * (1.0 - abs(phase * 2.0 - 1.0));
  }
  return sum;
}

vec4 disk(vec3 hit, vec3 ray) {
  float r = length(hit.xy);
  if (r < INNER || r > OUTER) return vec4(0.0);
  float t = (r - INNER) / (OUTER - INNER);
  float s = streaks(r, atan(hit.y, hit.x), uTime);
  float density = smoothstep(0.0, 0.07, t) * pow(1.0 - t, 1.4) * (0.15 + 1.1 * s);
  vec3 inner = mix(vec3(1.0, 0.62, 0.3), vec3(0.75, 0.86, 1.0), uHue * 0.5 + 0.5);
  vec3 outer = mix(vec3(0.7, 0.09, 0.02), vec3(1.0, 0.46, 0.16), uHue * 0.5 + 0.5);
  vec3 color = mix(inner, outer, smoothstep(0.0, 0.65, t));
  // 다가오는 쪽은 밝고 멀어지는 쪽은 어둡다. 궤도 속력은 뉴턴 값으로 어림한다.
  vec3 orbit = vec3(-hit.y, hit.x, 0.0) / r;
  float beta = 0.7 / sqrt(r);
  float beaming = pow(1.0 / (1.0 + beta * dot(orbit, ray)), 3.0);
  return vec4(color * (0.55 + 1.15 * pow(1.0 - t, 3.0)) * beaming, clamp(density, 0.0, 1.0));
}

void main() {
  vec3 ray = normalize(vWorld - cameraPosition);
  vec3 pos = (cameraPosition - uCenter) / uRadius;
  float reach = float(${LENS_REACH});
  // 빈 공간은 건너뛰고 휘기 시작하는 구의 표면에서 출발한다.
  float b = dot(pos, ray);
  float c = dot(pos, pos) - reach * reach;
  float d = b * b - c;
  if (d <= 0.0) discard;
  if (c > 0.0) pos += ray * (-b - sqrt(d));
  vec3 vel = ray;
  vec3 h = cross(pos, vel);
  float h2 = dot(h, h);
  vec3 color = vec3(0.0);
  float through = 1.0;
  bool fell = false;
  for (int i = 0; i < 120; i++) {
    if (i >= uSteps) break;
    float r = length(pos);
    if (r < 1.0) { fell = true; break; }
    if (r > reach * 1.01) break;
    float dt = clamp(r * 0.16, 0.05, 1.4) * 60.0 / float(uSteps);
    vec3 pull = -1.5 * h2 * pos / pow(r, 5.0);
    vec3 half_ = vel + pull * dt * 0.5;
    vec3 next = pos + half_ * dt;
    float r2 = length(next);
    vel = half_ - 1.5 * h2 * next / pow(max(r2, 0.5), 5.0) * dt * 0.5;
    if (pos.z * next.z < 0.0) {
      vec3 hit = mix(pos, next, pos.z / (pos.z - next.z));
      vec4 glow = disk(hit, normalize(vel));
      color += glow.rgb * glow.a * through;
      through *= 1.0 - glow.a * 0.82;
    }
    pos = next;
  }
  if (!fell) color += textureCube(uSky, uSkyTurn * normalize(vel)).rgb * uSkyPower * through;
  float edge = smoothstep(1.0, 0.72, length(vUv));
  gl_FragColor = vec4(color, edge);
}
`;

export function createBlackHoleMaterial(sky: {
  map: THREE.CubeTexture;
  turn: { value: THREE.Matrix3 };
  power: { value: number };
}) {
  return new THREE.ShaderMaterial({
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uHue: { value: 0 },
      uRadius: { value: 1 },
      uSize: { value: 1 },
      uCenter: { value: new THREE.Vector3() },
      uSteps: { value: 90 },
      uSky: { value: sky.map },
      uSkyTurn: sky.turn,
      uSkyPower: sky.power,
    },
  });
}
