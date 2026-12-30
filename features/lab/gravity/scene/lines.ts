import * as THREE from "three";

/**
 * 굵기가 있는 선분 여러 개를 한 번에 그린다. WebGL의 선은 늘 1화소라서
 * 선분마다 얇은 사각형을 하나씩 놓고 정점 셰이더에서 화면 방향으로 넓힌다.
 */
const VERTEX = /* glsl */ `
attribute vec4 ends;
attribute vec4 paint;
uniform vec2 uViewport;
uniform float uWidth;
uniform float uClock;
uniform float uLife;
varying vec4 vColor;
varying float vSide;
void main() {
  vec4 a = projectionMatrix * viewMatrix * vec4(ends.xy, 0.0, 1.0);
  vec4 b = projectionMatrix * viewMatrix * vec4(ends.zw, 0.0, 1.0);
  float age = uLife > 0.0 ? (uClock - paint.w) / uLife : 1.0 - paint.w;
  if (age > 1.0 || age < 0.0 || a.w < 0.1 || b.w < 0.1) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 along = (b.xy / b.w - a.xy / a.w) * uViewport;
  float len = length(along);
  along = len > 1e-4 ? along / len : vec2(1.0, 0.0);
  vec4 at = position.x < 0.5 ? a : b;
  float fade = 1.0 - age;
  float width = uWidth * (0.35 + 0.65 * fade);
  at.xy += vec2(-along.y, along.x) * position.y * (width + 1.0) / uViewport * at.w;
  gl_Position = at;
  vColor = vec4(paint.rgb, fade * fade);
  vSide = position.y * (width + 1.0) / width;
}
`;
const FRAGMENT = /* glsl */ `
precision highp float;
varying vec4 vColor;
varying float vSide;
uniform float uPower;
void main() {
  float a = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
  gl_FragColor = vec4(vColor.rgb * uPower, vColor.a * a);
}
`;

function createSegments(capacity: number, width: number, power: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const ends = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const paint = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("ends", ends);
  geometry.setAttribute("paint", paint);
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uViewport: { value: new THREE.Vector2(1, 1) },
      uWidth: { value: width },
      uClock: { value: 0 },
      uLife: { value: 0 },
      uPower: { value: power },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    ends,
    paint,
    uniforms: material.uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * 천체가 지나온 길. 원형 버퍼에 선분을 써 넣기만 하고, 흐려지는 것은 셰이더가
 * 태어난 시각으로 계산한다. 매 프레임 새로 생긴 선분만 GPU에 올린다.
 */
export function createTrails(scene: THREE.Scene, capacity: number) {
  const segments = createSegments(capacity, 2.4, 0.8);
  segments.mesh.renderOrder = -4;
  scene.add(segments.mesh);
  let head = 0;
  let filled = 0;
  let from = 0;
  let added = 0;

  return {
    get visible() {
      return segments.mesh.visible;
    },
    set visible(value: boolean) {
      segments.mesh.visible = value;
    },
    add(x0: number, y0: number, x1: number, y1: number, color: THREE.Color, birth: number) {
      segments.ends.setXYZW(head, x0, y0, x1, y1);
      segments.paint.setXYZW(head, color.r, color.g, color.b, birth);
      head = (head + 1) % capacity;
      filled = Math.min(capacity, filled + 1);
      added++;
    },
    update(clock: number, life: number, viewport: THREE.Vector2, pixel: number) {
      segments.uniforms.uClock.value = clock;
      segments.uniforms.uLife.value = life;
      segments.uniforms.uViewport.value.copy(viewport);
      segments.uniforms.uWidth.value = 2.2 * pixel;
      segments.mesh.geometry.instanceCount = filled;
      if (!added) return;
      for (const attribute of [segments.ends, segments.paint]) {
        attribute.clearUpdateRanges();
        if (added >= capacity) attribute.addUpdateRange(0, capacity * 4);
        else if (from + added <= capacity) attribute.addUpdateRange(from * 4, added * 4);
        else {
          attribute.addUpdateRange(from * 4, (capacity - from) * 4);
          attribute.addUpdateRange(0, ((from + added) % capacity) * 4);
        }
        attribute.needsUpdate = true;
      }
      from = head;
      added = 0;
    },
    clear() {
      head = filled = from = added = 0;
    },
    dispose() {
      scene.remove(segments.mesh);
      segments.dispose();
    },
  };
}

/** 조준하는 동안 보이는 화살표와 예상 경로. */
export function createAim(scene: THREE.Scene, maxPoints: number) {
  const segments = createSegments(maxPoints + 8, 2.6, 1.15);
  segments.mesh.renderOrder = 6;
  segments.mesh.material.depthTest = false;
  segments.mesh.visible = false;
  scene.add(segments.mesh);
  const PATH = new THREE.Color(0.72, 0.8, 1);
  const DANGER = new THREE.Color(1, 0.42, 0.3);
  const ARROW = new THREE.Color(1, 0.72, 0.42);

  return {
    hide() {
      segments.mesh.visible = false;
    },
    show(
      start: { x: number; y: number },
      tip: { x: number; y: number } | null,
      path: { points: Float32Array; count: number; hit: { x: number; y: number } | null },
      dash: number,
      viewport: THREE.Vector2,
      pixel: number,
    ) {
      let n = 0;
      const line = (x0: number, y0: number, x1: number, y1: number, color: THREE.Color, alpha: number) => {
        segments.ends.setXYZW(n, x0, y0, x1, y1);
        segments.paint.setXYZW(n, color.r, color.g, color.b, alpha);
        n++;
      };
      const { points, count, hit } = path;
      const color = hit ? DANGER : PATH;
      // 길이를 재며 나아가다 dash만큼마다 켜고 끈다.
      let run = 0;
      for (let i = 1; i < count; i++) {
        const [x0, y0, x1, y1] = points.subarray(i * 2 - 2, i * 2 + 2);
        run += Math.hypot(x1 - x0, y1 - y0);
        if (Math.floor(run / dash) % 2 === 0) line(x0, y0, x1, y1, color, 1 - 0.65 * (i / count));
      }
      if (hit) {
        const s = dash * 1.1;
        line(hit.x - s, hit.y - s, hit.x + s, hit.y + s, DANGER, 1);
        line(hit.x - s, hit.y + s, hit.x + s, hit.y - s, DANGER, 1);
      }
      if (tip) {
        const angle = Math.atan2(tip.y - start.y, tip.x - start.x);
        const length = Math.hypot(tip.x - start.x, tip.y - start.y);
        const barb = Math.min(length * 0.3, dash * 2.4);
        line(start.x, start.y, tip.x, tip.y, ARROW, 1);
        for (const side of [2.6, -2.6]) {
          line(tip.x, tip.y, tip.x + Math.cos(angle + side) * barb, tip.y + Math.sin(angle + side) * barb, ARROW, 1);
        }
      }
      segments.ends.needsUpdate = segments.paint.needsUpdate = true;
      segments.mesh.geometry.instanceCount = n;
      segments.uniforms.uViewport.value.copy(viewport);
      segments.uniforms.uWidth.value = 2.4 * pixel;
      segments.mesh.visible = true;
    },
    dispose() {
      scene.remove(segments.mesh);
      segments.dispose();
    },
  };
}
