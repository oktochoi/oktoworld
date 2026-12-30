import * as THREE from "three";

export interface Mark {
  x: number;
  y: number;
  radius: number;
  kind: "zone" | "gate" | "passed";
}

/** 챌린지의 고리와 던질 자리. */
export function createMarks(scene: THREE.Scene) {
  const plane = new THREE.PlaneGeometry(2, 2);
  const group = new THREE.Group();
  scene.add(group);
  const clock = { value: 0 };
  const colors = {
    zone: new THREE.Color(0.54, 0.66, 1),
    gate: new THREE.Color(1, 0.72, 0.42),
    passed: new THREE.Color(0.4, 1, 0.66),
  };
  const clear = () => {
    for (const mesh of [...group.children] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]) {
      group.remove(mesh);
      mesh.material.dispose();
    }
  };
  return {
    set(marks: Mark[]) {
      clear();
      for (const { x, y, radius, kind } of marks) {
        const mesh = new THREE.Mesh(
          plane,
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: { uClock: clock, uColor: { value: colors[kind] }, uDash: { value: kind === "zone" ? 1 : 0 } },
            vertexShader: `varying vec2 vUv; void main() { vUv = position.xy * 1.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: /* glsl */ `
              precision highp float; varying vec2 vUv; uniform float uClock; uniform vec3 uColor; uniform float uDash;
              void main() {
                float r = length(vUv);
                float w = fwidth(r) * 1.4;
                float line = 1.0 - smoothstep(w, w * 2.0, abs(r - 1.0));
                float a = atan(vUv.y, vUv.x) / 6.28318;
                line *= mix(1.0, step(0.5, fract(a * 28.0 + uClock * 0.12)), uDash);
                float halo = exp(-abs(r - 1.0) * 9.0) * 0.28;
                float fill = (1.0 - smoothstep(0.0, 1.0, r)) * 0.05;
                gl_FragColor = vec4(uColor * (line + halo * smoothstep(1.24, 1.08, r) + fill), 1.0);
              }`,
          }),
        );
        mesh.position.set(x, y, 0);
        mesh.scale.setScalar(radius * 1.25);
        mesh.renderOrder = -3;
        group.add(mesh);
      }
    },
    update(now: number) {
      clock.value = now;
    },
    dispose() {
      clear();
      scene.remove(group);
      plane.dispose();
    },
  };
}
