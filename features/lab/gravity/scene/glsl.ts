/**
 * 천체 셰이더가 함께 쓰는 GLSL 조각. 이미지 파일 없이 모든 표면을 식으로 만든다.
 * 3차원 노이즈를 구의 표면에서 읽으므로 이음매와 극점의 일그러짐이 없다.
 */

/** Ashima Arts와 Ian McEwan의 3차원 심플렉스 노이즈(MIT). 값은 대략 -1~1. */
export const NOISE = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 10.0) * x, 289.0); }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - 0.5;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = 0.142857142857 * vec3(2.0, 0.5, 1.0) - vec3(0.0, 0.5, 0.0);
  ns = vec3(2.0 / 7.0, 0.5 / 7.0 - 1.0, 1.0 / 7.0);
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = 1.79284291400159 - 0.85373472095314 * vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

/** 노이즈를 두 배씩 촘촘하게, 절반씩 약하게 겹친다. */
float fbm(vec3 p, int octaves) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 7; i++) {
    if (i >= octaves) break;
    sum += amplitude * snoise(p);
    p = p * 2.03 + 17.17;
    amplitude *= 0.5;
  }
  return sum;
}

/** 0에서 꺾어 접은 노이즈. 산맥과 갈라진 틈처럼 가는 선이 생긴다. */
float ridged(vec3 p, int octaves) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 7; i++) {
    if (i >= octaves) break;
    float n = 1.0 - abs(snoise(p));
    sum += amplitude * n * n;
    p = p * 2.07 + 9.31;
    amplitude *= 0.5;
  }
  return sum;
}

vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
`;

/** 별빛과 그림자. 켜진 별은 네 개까지, 가리는 천체는 두 개까지 센다. */
export const LIGHT = /* glsl */ `
uniform vec4 uLights[4];
uniform vec3 uLightColors[4];
uniform int uLightCount;
uniform vec4 uOccluders[2];

float shadowed(vec3 point, vec3 toLight, float reach) {
  float lit = 1.0;
  for (int i = 0; i < 2; i++) {
    vec3 between = uOccluders[i].xyz - point;
    float along = dot(between, toLight);
    if (uOccluders[i].w <= 0.0 || along <= 0.0 || along > reach) continue;
    float miss = length(between - toLight * along);
    lit *= smoothstep(uOccluders[i].w * 0.8, uOccluders[i].w * 1.15, miss);
  }
  return lit;
}

/** 빛의 방향. 별은 천체와 같은 평면에 있지만 보는 쪽이 조금 더 밝도록 살짝 들어 올린다. */
vec3 lightAt(int i, vec3 point, out float reach) {
  vec3 to = uLights[i].xyz - point;
  reach = length(to);
  to.z += reach * 0.32;
  return normalize(to);
}
`;

export const BODY_VERTEX = /* glsl */ `
varying vec3 vObject;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vObject = normalize(position);
  vNormal = normalize(mat3(modelMatrix) * position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const BODY_HEAD = /* glsl */ `
precision highp float;
varying vec3 vObject;
varying vec3 vNormal;
varying vec3 vWorld;
uniform float uSeed;
uniform float uHue;
uniform float uTime;
uniform float uRadius;
uniform int uDetail;
uniform float uFine;
uniform mat3 uSpin;
${NOISE}
${LIGHT}
`;

/**
 * 표면의 색과 높이를 받아 빛을 칠한다. 높이가 조금 다른 이웃 두 곳을 더 읽어
 * 기울기를 구하고 법선을 꺾는다. 정점을 움직이지 않아도 울퉁불퉁해 보인다.
 */
const SOLID_MAIN = /* glsl */ `
void main() {
  vec3 p = normalize(vObject);
  vec3 view = normalize(cameraPosition - vWorld);
  Surface s = surface(p);
  vec3 n = normalize(vNormal);
  if (s.bump > 0.0) {
    vec3 t = normalize(cross(p, abs(p.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)));
    vec3 b = cross(p, t);
    // 화면의 한 화소보다 가는 굴곡은 자글거리기만 하므로 재는 간격을 화소에 맞춘다.
    float e = max(0.006, uFine);
    float hx = relief(normalize(p + t * e)) - s.height;
    float hy = relief(normalize(p + b * e)) - s.height;
    vec3 slope = (t * hx + b * hy) / e;
    n = normalize(n - uSpin * slope * s.bump);
  }
  vec3 smoothN = normalize(vNormal);
  vec3 color = s.albedo * vec3(0.02, 0.026, 0.044);
  float day = 0.0;
  vec3 dayColor = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= uLightCount) break;
    float reach;
    vec3 l = lightAt(i, vWorld, reach);
    float shade = shadowed(vWorld, l, reach) * extraShade(p, l);
    float facing = dot(smoothN, l);
    float lambert = max(dot(n, l), 0.0) * smoothstep(-0.06, 0.16, facing) * shade;
    vec3 light = uLightColors[i] * uLights[i].w;
    vec3 halfway = normalize(l + view);
    float gloss = pow(max(dot(n, halfway), 0.0), mix(12.0, 90.0, s.gloss)) * s.gloss * smoothstep(0.0, 0.15, facing);
    color += light * (s.albedo * lambert + gloss * shade * vec3(1.0, 0.95, 0.88) * 0.9);
    float glow = smoothstep(-0.28, 0.45, facing) * uLights[i].w * shade;
    day += glow;
    dayColor += uLightColors[i] * glow;
  }
  // 가장자리로 갈수록 두꺼워지는 공기.
  float rim = pow(1.0 - max(dot(smoothN, view), 0.0), 2.6);
  color = mix(color, s.air * dayColor, rim * s.airAmount * clamp(day, 0.0, 1.0));
  color += s.air * rim * s.airAmount * 0.02;
  gl_FragColor = vec4(color, 1.0);
}
`;

const SURFACE = /* glsl */ `
struct Surface {
  vec3 albedo;
  float height;
  float bump;
  float gloss;
  vec3 air;
  float airAmount;
};
`;

/** 분화구. 공간을 칸으로 나눠 칸마다 하나씩 두고, 가운데는 파고 둘레는 올린다. */
const CRATERS = /* glsl */ `
float craters(vec3 p, float scale, float chance) {
  p *= scale;
  vec3 cell = floor(p);
  float height = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 at = cell + vec3(float(x), float(y), float(z));
    vec3 h = hash3(at + uSeed * 91.0);
    if (h.x > chance) continue;
    float size = 0.25 + 0.45 * h.y;
    float d = length(p - at - 0.5 - (h - 0.5) * 0.5) / size;
    if (d > 1.4) continue;
    float bowl = smoothstep(0.0, 0.85, d) - 1.0;
    float edge = exp(-pow((d - 0.95) * 6.0, 2.0)) * 0.55;
    height += (d < 1.0 ? bowl * 0.8 : 0.0) + edge;
  }
  return height;
}
`;

export const ROCKY = /* glsl */ `
${BODY_HEAD}
${SURFACE}
${CRATERS}
float base(vec3 p) {
  vec3 q = p + uSeed * 37.0;
  return fbm(q * 1.7 + 0.35 * snoise(q * 1.1), uDetail);
}
float relief(vec3 p) {
  // 공기가 없어 풍화되지 않은 잿빛 행성일수록 분화구가 또렷하다.
  float scars = 0.75 + 0.5 * uHue;
  float h = base(p) * (0.7 - 0.2 * uHue);
  h += craters(p, 2.2, 0.42) * 0.3 * scars;
  if (uDetail > 3) h += craters(p + 3.7, 5.4, 0.5) * 0.11 * scars;
  return h;
}
float extraShade(vec3 p, vec3 l) { return 1.0; }
Surface surface(vec3 p) {
  Surface s;
  s.height = relief(p);
  float tone = base(p * 1.3 + 5.0);
  float strata = sin((s.height + tone * 0.4) * 22.0) * 0.5 + 0.5;
  // -1은 산화철의 붉은색, 0은 모래색, 1은 달 같은 잿빛.
  vec3 warm = mix(vec3(0.24, 0.07, 0.035), vec3(0.78, 0.36, 0.17), smoothstep(-0.5, 0.45, tone));
  vec3 sand = mix(vec3(0.3, 0.2, 0.12), vec3(0.86, 0.68, 0.42), smoothstep(-0.5, 0.45, tone));
  vec3 grey = mix(vec3(0.1, 0.1, 0.115), vec3(0.6, 0.58, 0.56), smoothstep(-0.45, 0.5, tone));
  s.albedo = uHue < 0.0 ? mix(sand, warm, -uHue) : mix(sand, grey, uHue);
  s.albedo *= 0.72 + 0.28 * strata;
  s.albedo *= 0.75 + 0.6 * clamp(s.height + 0.4, 0.0, 1.0);
  float cap = smoothstep(0.86, 0.93, abs(p.y) + tone * 0.06) * step(uHue, 0.2);
  s.albedo = mix(s.albedo, vec3(0.86, 0.88, 0.92), cap * 0.85);
  s.bump = 0.12;
  s.gloss = 0.0;
  s.air = mix(vec3(0.95, 0.6, 0.38), vec3(0.6, 0.62, 0.7), clamp(uHue, 0.0, 1.0));
  s.airAmount = 0.5 * (1.0 - clamp(uHue, 0.0, 1.0));
  return s;
}
${SOLID_MAIN}
`;

export const EARTH = /* glsl */ `
${BODY_HEAD}
${SURFACE}
float land(vec3 p) {
  vec3 q = p * 1.25 + uSeed * 41.0;
  vec3 warp = vec3(snoise(q * 0.9), snoise(q * 0.9 + 7.1), snoise(q * 0.9 + 13.7));
  return fbm(q + warp * 0.45, uDetail);
}
/** 바다는 평평하고 땅만 솟는다. */
float sea() { return mix(-0.24, 0.3, uHue * 0.5 + 0.5); }
float relief(vec3 p) {
  float h = land(p) - sea();
  return h < 0.0 ? 0.0 : h + ridged(p * 5.0 + uSeed, 3) * h * 0.5;
}
float clouds(vec3 p) {
  float a = uTime * 0.016;
  vec3 q = vec3(p.x * cos(a) - p.z * sin(a), p.y * 1.7, p.x * sin(a) + p.z * cos(a));
  vec3 swirl = vec3(snoise(q * 1.6 + uSeed * 9.0), snoise(q * 1.6 + 5.0), snoise(q * 1.6 - 9.0));
  float c = fbm(q * 2.1 + swirl * 0.55 + uSeed * 23.0, uDetail);
  return smoothstep(0.02, 0.48, c + 0.08);
}
float extraShade(vec3 p, vec3 l) { return 1.0; }
Surface surface(vec3 p) {
  Surface s;
  float raw = land(p) - sea();
  s.height = relief(p);
  float latitude = abs(p.y);
  float moist = fbm(p * 2.2 + uSeed * 11.0, 3);
  vec3 deep = vec3(0.006, 0.03, 0.12);
  vec3 shallow = vec3(0.02, 0.24, 0.34);
  vec3 water = mix(deep, shallow, smoothstep(-0.2, 0.0, raw));
  vec3 forest = vec3(0.035, 0.13, 0.03);
  vec3 plain = vec3(0.2, 0.24, 0.07);
  vec3 desert = vec3(0.55, 0.37, 0.18);
  float dry = smoothstep(-0.15, 0.3, moist - uHue * 0.35) * smoothstep(0.75, 0.25, latitude);
  vec3 ground = mix(mix(forest, plain, smoothstep(0.0, 0.18, raw)), desert, dry);
  ground = mix(ground, vec3(0.28, 0.22, 0.18), smoothstep(0.2, 0.42, raw));
  ground = mix(ground, vec3(0.9), smoothstep(0.42, 0.6, raw + latitude * 0.2));
  float isLand = smoothstep(0.0, 0.012, raw);
  s.albedo = mix(water, ground, isLand);
  float ice = smoothstep(0.78, 0.86, latitude + moist * 0.12);
  s.albedo = mix(s.albedo, vec3(0.82, 0.9, 0.96), ice);
  s.gloss = (1.0 - isLand) * (1.0 - ice) * 0.75;
  float cover = clouds(p);
  s.albedo = mix(s.albedo * (1.0 - 0.35 * cover), vec3(0.92, 0.95, 1.0), cover * 0.94);
  s.gloss *= 1.0 - cover;
  s.bump = 0.09 * (1.0 - cover) * isLand;
  s.air = vec3(0.3, 0.58, 1.0);
  s.airAmount = 0.85;
  return s;
}
${SOLID_MAIN}
`;

export const ICE = /* glsl */ `
${BODY_HEAD}
${SURFACE}
/** 0을 지나는 자리만 남겨 길게 갈라진 금을 만든다. */
float crack(vec3 p, float width) {
  vec3 q = p + 0.25 * vec3(snoise(p * 1.3), snoise(p * 1.3 + 4.0), snoise(p * 1.3 + 8.0));
  return 1.0 - smoothstep(0.0, width, abs(snoise(q)));
}
float cracks(vec3 p) {
  vec3 q = p * 1.5 + uSeed * 29.0;
  float c = crack(q, 0.05);
  c = max(c, crack(q * 1.7 + 11.0, 0.045) * 0.7);
  if (uDetail > 4) c = max(c, crack(q * 3.1 + 23.0, 0.06) * 0.35);
  return c;
}
float relief(vec3 p) {
  return fbm(p * 2.6 + uSeed * 13.0, uDetail) * 0.4 - cracks(p) * 0.16;
}
float extraShade(vec3 p, vec3 l) { return 1.0; }
Surface surface(vec3 p) {
  Surface s;
  s.height = relief(p);
  float tone = fbm(p * 1.8 + uSeed * 19.0, uDetail) * 0.5 + 0.5;
  float line = cracks(p);
  vec3 blue = mix(vec3(0.1, 0.34, 0.6), vec3(0.62, 0.86, 0.97), tone);
  vec3 white = mix(vec3(0.5, 0.6, 0.7), vec3(0.95, 0.96, 0.95), tone);
  s.albedo = mix(blue, white, uHue * 0.5 + 0.5);
  vec3 stain = mix(vec3(0.02, 0.14, 0.34), vec3(0.42, 0.2, 0.12), uHue * 0.5 + 0.5);
  s.albedo = mix(s.albedo, stain, line * 0.8);
  s.bump = 0.07;
  s.gloss = 0.5 * (1.0 - line);
  s.air = vec3(0.6, 0.85, 1.0);
  s.airAmount = 0.45;
  return s;
}
${SOLID_MAIN}
`;

/** 고리의 짙기. 안쪽 반지름 1.35, 바깥 2.35. 셰이더 두 곳에서 같은 식을 쓴다. */
const RING = /* glsl */ `
float ringDensity(float r) {
  float t = (r - 1.35) / 1.0;
  if (t < 0.0 || t > 1.0) return 0.0;
  float bands = 0.55 + 0.25 * sin(t * 47.0 + uSeed * 20.0) * sin(t * 19.0) + 0.2 * sin(t * 131.0);
  float gap = smoothstep(0.015, 0.035, abs(t - 0.62));
  return clamp(bands, 0.08, 1.0) * gap * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.94, t);
}
`;

export const GAS = /* glsl */ `
${BODY_HEAD}
${SURFACE}
${RING}
uniform float uRing;
float relief(vec3 p) { return 0.0; }
float extraShade(vec3 p, vec3 l) {
  if (uRing < 0.5) return 1.0;
  // 별 쪽으로 가는 빛줄기가 고리 평면을 지나는 자리의 짙기만큼 어두워진다.
  vec3 local = l * uSpin;
  float t = -p.y / local.y;
  if (t <= 0.0) return 1.0;
  return 1.0 - 0.72 * ringDensity(length(p + local * t));
}
/** 위도마다 색 하나. 위도를 노이즈로 흔들어 띠의 경계를 풀어 준다. */
vec3 band(float y) {
  float a = snoise(vec3(y * 3.1, uSeed * 50.0, 0.0));
  float b = snoise(vec3(y * 8.5, uSeed * 80.0, 3.0));
  float t = clamp(0.5 + a * 0.42 + b * 0.26, 0.0, 1.0);
  vec3 dark; vec3 mid; vec3 light;
  if (uHue < 0.0) {
    dark = mix(vec3(0.42, 0.3, 0.17), vec3(0.34, 0.12, 0.05), -uHue);
    mid = mix(vec3(0.76, 0.62, 0.4), vec3(0.76, 0.42, 0.2), -uHue);
    light = mix(vec3(0.95, 0.88, 0.7), vec3(0.97, 0.86, 0.68), -uHue);
  } else {
    dark = mix(vec3(0.42, 0.3, 0.17), vec3(0.02, 0.1, 0.4), min(uHue * 1.4, 1.0));
    mid = mix(vec3(0.76, 0.62, 0.4), vec3(0.1, 0.36, 0.7), min(uHue * 1.4, 1.0));
    light = mix(vec3(0.95, 0.88, 0.7), vec3(0.56, 0.84, 0.92), min(uHue * 1.4, 1.0));
  }
  return t < 0.5 ? mix(dark, mid, t * 2.0) : mix(mid, light, t * 2.0 - 1.0);
}
Surface surface(vec3 p) {
  Surface s;
  s.height = 0.0;
  // 큰 소용돌이 하나. 안으로 들어갈수록 표면을 더 많이 돌려 읽는다.
  float lat = (fract(uSeed * 7.3) - 0.5) * 0.7;
  float lon = uSeed * 40.0;
  vec3 eye = normalize(vec3(cos(lon), lat, sin(lon)));
  vec3 off = p - eye;
  float storm = exp(-dot(off * vec3(1.0, 1.9, 1.0), off * vec3(1.0, 1.9, 1.0)) * 16.0);
  float turn = storm * 5.0;
  vec3 q = p * cos(turn) + cross(eye, p) * sin(turn) + eye * dot(eye, p) * (1.0 - cos(turn));
  // 적도와 고위도가 서로 다른 빠르기로 흐른다.
  float flow = uTime * 0.02 * (1.0 + 0.8 * cos(p.y * 9.0));
  vec3 r = vec3(q.x * cos(flow) - q.z * sin(flow), q.y, q.x * sin(flow) + q.z * cos(flow));
  vec3 stretched = r * vec3(2.2, 7.0, 2.2) + uSeed * 31.0;
  vec3 warp = vec3(fbm(stretched, uDetail - 1), 0.0, fbm(stretched + 5.2, uDetail - 1));
  float turbulence = fbm(stretched * 1.3 + warp * 1.5, uDetail);
  s.albedo = band(q.y + turbulence * 0.085);
  s.albedo *= 0.88 + 0.32 * turbulence;
  vec3 spot = uHue < 0.3 ? vec3(0.72, 0.26, 0.12) : vec3(0.75, 0.9, 0.98);
  s.albedo = mix(s.albedo, spot * (0.8 + 0.5 * turbulence), smoothstep(0.35, 0.9, storm) * 0.75);
  s.albedo = max(s.albedo, 0.0);
  s.bump = 0.0;
  s.gloss = 0.0;
  s.air = mix(vec3(0.95, 0.75, 0.5), vec3(0.45, 0.72, 1.0), clamp(uHue + 0.4, 0.0, 1.0));
  s.airAmount = 0.6;
  return s;
}
${SOLID_MAIN}
`;

export const RING_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying float vRadius;
void main() {
  vRadius = length(position.xy);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const RING_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying float vRadius;
uniform float uSeed;
uniform float uHue;
uniform vec4 uPlanet;
${LIGHT}
${RING}
void main() {
  float density = ringDensity(vRadius);
  if (density < 0.01) discard;
  vec3 tint = mix(vec3(0.86, 0.74, 0.56), vec3(0.66, 0.78, 0.88), clamp(uHue, 0.0, 1.0));
  vec3 color = tint * 0.02;
  for (int i = 0; i < 4; i++) {
    if (i >= uLightCount) break;
    float reach;
    vec3 l = lightAt(i, vWorld, reach);
    // 행성의 그림자가 고리 위로 드리운다.
    vec3 between = uPlanet.xyz - vWorld;
    float along = dot(between, l);
    float miss = length(between - l * along);
    float lit = along > 0.0 ? smoothstep(uPlanet.w * 0.92, uPlanet.w * 1.06, miss) : 1.0;
    color += tint * uLightColors[i] * uLights[i].w * lit * 0.62;
  }
  gl_FragColor = vec4(color, density * 0.9);
}
`;

/** 별의 표면. 끓어오르는 쌀알 무늬와 흑점, 가장자리로 갈수록 어두워지는 원반. */
export const STAR = /* glsl */ `
precision highp float;
varying vec3 vObject;
varying vec3 vNormal;
varying vec3 vWorld;
uniform float uSeed;
uniform float uTime;
uniform int uDetail;
uniform vec3 uColor;
uniform float uPower;
${NOISE}
void main() {
  vec3 p = normalize(vObject);
  vec3 view = normalize(cameraPosition - vWorld);
  float facing = max(dot(normalize(vNormal), view), 0.0);
  vec3 q = p * 3.0 + uSeed * 20.0;
  vec3 warp = vec3(snoise(q + uTime * 0.05), snoise(q + 9.0 - uTime * 0.04), snoise(q + 21.0));
  float plasma = fbm(q * 1.4 + warp * 0.55 + uTime * 0.03, uDetail);
  float grain = ridged(p * 9.0 + warp * 0.8 + uTime * 0.08, 3);
  float spots = smoothstep(0.55, 0.75, snoise(p * 2.1 + uSeed * 33.0 + uTime * 0.012));
  float heat = 0.72 + plasma * 0.55 + (grain - 0.5) * 0.5 - spots * 0.55;
  float limb = 0.35 + 0.65 * pow(facing, 0.55);
  vec3 hot = mix(uColor, vec3(1.0), 0.22);
  vec3 cool = uColor * uColor * 0.32;
  vec3 color = mix(cool, hot, clamp(heat * heat * 1.25, 0.0, 1.25)) * limb;
  float edge = pow(1.0 - facing, 3.0);
  color += uColor * edge * 0.9;
  gl_FragColor = vec4(color * uPower, 1.0);
}
`;

/** 화면을 향해 서 있는 판. 코로나와 블랙홀에 쓴다. */
export const BILLBOARD_VERTEX = /* glsl */ `
uniform float uSize;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = position.xy;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 center = modelMatrix[3].xyz;
  vWorld = center + (right * position.x + up * position.y) * uSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

/** 코로나. 별의 가장자리에서 뻗어 나가는 빛의 결을 노이즈로 만든다. */
export const CORONA = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uSeed;
uniform float uTime;
uniform float uSize;
uniform float uRadius;
uniform vec3 uColor;
uniform float uPower;
uniform vec3 uBeam;
${NOISE}
void main() {
  float r = length(vUv) * uSize / uRadius;
  float reach = uSize / uRadius;
  float fade = smoothstep(reach, reach * 0.35, r);
  vec2 dir = vUv / max(length(vUv), 1e-4);
  float rays = snoise(vec3(dir * 2.2, uTime * 0.05 + uSeed * 10.0)) * 0.5
    + snoise(vec3(dir * 5.5, r * 0.35 - uTime * 0.09 + uSeed)) * 0.3
    + snoise(vec3(dir * 13.0, r * 0.5 - uTime * 0.12)) * 0.16;
  float outside = max(r - 0.96, 0.0);
  float glow = exp(-outside * 2.6) * 0.85 + 0.16 / (1.0 + outside * outside * 1.4);
  glow *= 0.85 + rays * smoothstep(0.0, 0.7, outside) * 0.9;
  vec3 color = uColor * max(glow, 0.0);
  if (uBeam.z > 0.0) {
    // 펄서의 빛줄기. 자기축을 따라 양쪽으로 뻗는다.
    float along = abs(dot(vUv, uBeam.xy)) * reach;
    float across = abs(vUv.x * uBeam.y - vUv.y * uBeam.x) * reach;
    float width = 0.35 + along * 0.1;
    float beam = exp(-(across * across) / (width * width)) * exp(-along * 0.13) * uBeam.z;
    color += mix(uColor, vec3(1.0), 0.35) * beam * 0.85;
  }
  float alpha = fade * smoothstep(0.8, 1.0, r);
  gl_FragColor = vec4(color * alpha * uPower, 1.0);
}
`;

/** 공기층. 행성보다 조금 큰 구의 뒷면을 그려 둘레에만 빛이 번지게 한다. */
export const AIR = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vWorld;
uniform vec3 uAir;
${LIGHT}
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vNormal);
  float edge = clamp(-dot(n, view), 0.0, 1.0);
  float density = pow(smoothstep(0.0, 0.52, edge), 2.4);
  vec3 color = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= uLightCount) break;
    float reach;
    vec3 l = lightAt(i, vWorld, reach);
    float facing = dot(n, l);
    float day = smoothstep(-0.35, 0.5, facing);
    vec3 dusk = mix(vec3(1.0, 0.42, 0.18), uAir, smoothstep(-0.15, 0.35, facing));
    color += dusk * day * uLightColors[i] * uLights[i].w;
  }
  gl_FragColor = vec4(color * density * 0.9, 1.0);
}
`;

export const ROCK_VERTEX = /* glsl */ `
attribute vec3 tint;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vTint;
varying vec3 vObject;
void main() {
  mat4 model = modelMatrix * instanceMatrix;
  vObject = position;
  vTint = tint;
  vNormal = normalize(mat3(model) * normal);
  vec4 world = model * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const ROCK_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vTint;
varying vec3 vObject;
uniform vec4 uLights[4];
uniform vec3 uLightColors[4];
uniform int uLightCount;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  n = normalize(mix(normalize(vNormal), n, 0.45));
  vec3 color = vTint * 0.03;
  for (int i = 0; i < 4; i++) {
    if (i >= uLightCount) break;
    vec3 to = uLights[i].xyz - vWorld;
    to.z += length(to) * 0.32;
    color += vTint * uLightColors[i] * uLights[i].w * max(dot(n, normalize(to)), 0.0);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;
