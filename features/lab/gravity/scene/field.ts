import * as THREE from "three";
import type { World } from "@/engines/gravity/world";

const LINES = 72;
const POINTS = 144;
const MAX_WELLS = 24;

/**
 * 중력장 그림. 격자의 각 점을 그 자리의 퍼텐셜만큼 아래로 내린다.
 * 별과 행성의 질량은 수천 배 차이가 나서 그대로 그리면 행성의 우물이 보이지 않는다.
 * 질량을 0.45제곱으로 눌러 그리므로 깊이의 비율은 실제와 다르다.
 */
export function createField(scene: THREE.Scene) {
  const vertices: number[] = [];
  const at = (i: number, n: number) => (i / n) * 2 - 1;
  for (let i = 0; i <= LINES; i++) {
    for (let j = 0; j < POINTS; j++) {
      vertices.push(at(i, LINES), at(j, POINTS), 0, at(i, LINES), at(j + 1, POINTS), 0);
      vertices.push(at(j, POINTS), at(i, LINES), 0, at(j + 1, POINTS), at(i, LINES), 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  const wells = Array.from({ length: MAX_WELLS }, () => new THREE.Vector4());
  const uniforms = {
    uWells: { value: wells },
    uCount: { value: 0 },
    uCenter: { value: new THREE.Vector2() },
    uSize: { value: 1 },
    uDepth: { value: 1 },
    uOpacity: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform vec4 uWells[${MAX_WELLS}]; uniform int uCount; uniform vec2 uCenter; uniform float uSize; uniform float uDepth;
      varying float vPull; varying float vEdge;
      void main() {
        vec2 p = uCenter + position.xy * uSize;
        float sum = 0.0;
        for (int i = 0; i < ${MAX_WELLS}; i++) {
          if (i >= uCount) break;
          sum += uWells[i].z / sqrt(dot(p - uWells[i].xy, p - uWells[i].xy) + uWells[i].w);
        }
        vPull = 1.0 - exp(-sum * 1.6);
        vEdge = 1.0 - smoothstep(0.55, 1.0, max(abs(position.x), abs(position.y)));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, -uDepth * (0.05 + vPull), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying float vPull; varying float vEdge; uniform float uOpacity;
      void main() {
        vec3 color = mix(vec3(0.12, 0.2, 0.46), vec3(0.62, 0.42, 1.0), smoothstep(0.05, 0.7, vPull));
        color = mix(color, vec3(1.0, 0.72, 0.42), smoothstep(0.7, 1.0, vPull));
        gl_FragColor = vec4(color, vEdge * uOpacity * (0.32 + 0.6 * vPull));
      }`,
  });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;
  mesh.visible = false;
  scene.add(mesh);

  return {
    on: false,
    update(world: World, x: number, y: number, span: number, dt: number) {
      const target = this.on ? 1 : 0;
      uniforms.uOpacity.value += (target - uniforms.uOpacity.value) * Math.min(1, dt * 6);
      mesh.visible = uniforms.uOpacity.value > 0.01;
      if (!mesh.visible) return;
      const order = Array.from({ length: world.count }, (_, i) => i);
      if (world.count > MAX_WELLS) order.sort((a, b) => world.mass[b] - world.mass[a]);
      const count = Math.min(MAX_WELLS, world.count);
      for (let k = 0; k < count; k++) {
        const i = order[k];
        wells[k].set(world.x[i], world.y[i], world.mass[i] ** 0.45, world.radius[i] ** 2 * 0.7);
      }
      uniforms.uCount.value = count;
      // 격자가 카메라를 따라오되 칸 단위로만 움직여 미끄러져 보이지 않게 한다.
      const size = span * 1.5;
      const cell = (size * 2) / LINES;
      uniforms.uSize.value = size;
      uniforms.uCenter.value.set(Math.round(x / cell) * cell, Math.round(y / cell) * cell);
      uniforms.uDepth.value = span * 0.2;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
