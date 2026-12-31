export const VERTEX = `
attribute vec2 at;
varying vec2 uv;
void main() { uv = at * 0.5 + 0.5; gl_Position = vec4(at, 0.0, 1.0); }`;

/**
 * 깨끗한 그림을 낡은 CCTV로 바꾼다. 순서가 곧 카메라 속에서 일어나는 순서다.
 * 렌즈(왜곡, 색 번짐) → 센서(밝기, 잡음) → 전송(간섭, 밀림) → 압축(덩어리 색) → 화면(주사선, 가장자리).
 */
export const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D scene;
uniform sampler2D plain;
uniform sampler2D dim;
uniform vec2 size;
uniform float time;
uniform float flicker;   // 형광등 떨림, 0은 켜진 그대로
uniform float hasDim;
uniform float burst;     // 전환과 복구 때의 전파 간섭
uniform float grain;
uniform float lens;
uniform float ghost;
uniform float noisy;     // 잡음 이상현상
uniform float zoom;
uniform float tilt;
uniform float pulse;
uniform float negative;
uniform vec2 turn;       // 좌우, 상하 뒤집기
uniform float dark;
uniform vec2 cover;      // 화면 비율이 16:9가 아닐 때 잘라 내는 몫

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
vec2 bend(vec2 p) {
  p = (p - 0.5) * vec2(size.x / size.y, 1.0);
  float r = dot(p, p);
  // 네 귀퉁이가 화면 밖으로 나가지 않도록 가장 먼 점의 배율로 나눈다.
  float corner = 0.25 * (size.x * size.x / (size.y * size.y) + 1.0);
  p *= (1.0 + lens * r) / (1.0 + lens * corner);
  return p / vec2(size.x / size.y, 1.0) + 0.5;
}
vec3 read(vec2 p) { return texture2D(scene, clamp(p, 0.001, 0.999)).rgb; }

void main() {
  vec2 p = uv;
  float c = cos(tilt), s = sin(tilt);
  vec2 aspect = vec2(size.x / size.y, 1.0);
  p = (mat2(c, -s, s, c) * ((p - 0.5) * aspect)) / aspect / (1.0 + abs(tilt) * 1.7) + 0.5;
  p = (p - 0.5) / zoom + 0.5 + vec2(0.05, 0.04) * (1.0 - 1.0 / zoom);
  p = bend(p);
  p = mix(p, 1.0 - p, turn);
  p = (p - 0.5) * cover + 0.5;

  float strength = max(burst, noisy);
  float line = floor(uv.y * 240.0);
  float tick = floor(time * 24.0);
  // 가로줄이 밀리는 간섭. 굵은 띠와 가는 줄을 섞는다.
  float band = smoothstep(0.55, 1.0, value(vec2(uv.y * 5.0 - time * 2.2, tick * 0.37)));
  p.x += strength * (band * 0.09 * (hash(vec2(line, tick)) - 0.5) + 0.012 * (value(vec2(line * 0.3, time * 9.0)) - 0.5));
  p.y += burst * burst * 0.05 * (hash(vec2(tick, 3.0)) - 0.5);

  float split = 0.0011 + strength * 0.006;
  vec2 out_ = (uv - 0.5) * split;
  vec3 color = vec3(read(p + out_).r, read(p).g, read(p - out_).b);
  if (ghost > 0.0) {
    vec2 d = vec2(0.035 + 0.006 * sin(time * 0.7), -0.012);
    color = mix(color, max(color, read(p + d) * 0.85), ghost);
  }
  if (hasDim < -0.5) color *= 1.0 - flicker * 0.24;
  if (hasDim > 0.5) {
    vec3 on = texture2D(plain, p).rgb + 0.02;
    vec3 off = texture2D(dim, p).rgb + 0.02;
    color *= mix(vec3(1.0), min(off / on, 1.0), flicker);
  }
  color *= 1.0 - pulse * (0.5 - 0.5 * cos(time * 1.9)) * 0.72;
  color = mix(color, 1.0 - color * 1.05, negative);

  // 압축: 색은 밝기보다 성기게 보낸다. 16×12 덩어리의 색을 빌려 온다.
  vec2 cell = vec2(size.x / size.y * 54.0, 54.0);
  vec2 block = (floor(p * cell) + 0.5) / cell;
  vec3 rough = read(block);
  float y = dot(color, vec3(0.299, 0.587, 0.114));
  float ry = dot(rough, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(y) + (rough - ry), 0.3 * (1.0 - negative) * (1.0 - ghost));
  // 어두운 곳은 계단처럼 뭉친다.
  color = mix(color, floor(color * 40.0 + 0.5) / 40.0, 0.45);

  // 센서 잡음은 어두울수록 도드라진다.
  float g = hash(uv * size + fract(time) * 517.0) - 0.5;
  color += g * grain * (0.075 + 0.075 * (1.0 - y)) * (1.0 + strength * 2.0);
  float snow = hash(vec2(floor(uv.x * 420.0), line) + tick * 7.3);
  color = mix(color, vec3(snow * 0.8), clamp(strength * (0.16 + band * 0.7), 0.0, 0.9));

  color *= 0.965 + 0.035 * sin(uv.y * size.y * 1.6);
  vec2 v = uv - 0.5;
  color *= 1.0 - dot(v, v) * 0.62;
  color = mix(color, vec3(dot(color, vec3(0.3, 0.59, 0.11))), 0.16) * vec3(0.98, 1.02, 0.985);
  gl_FragColor = vec4(color * (1.0 - dark), 1.0);
}`;
