import * as THREE from "three";

/** 충돌의 빛, 충격파, 파편. 모두 정해진 수만 만들어 두고 돌려 쓴다. */
export function createEffects(scene: THREE.Scene, capacity: number) {
  const geometry = new THREE.BufferGeometry();
  const start = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  const motion = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  /** 태어난 시각, 수명, 크기. */
  const span = new THREE.BufferAttribute(new Float32Array(capacity * 3).fill(-100), 3);
  const color = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute("position", start);
  geometry.setAttribute("motion", motion);
  geometry.setAttribute("span", span);
  geometry.setAttribute("color", color);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uClock: { value: 0 }, uFocal: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 motion; attribute vec3 span; attribute vec3 color;
      uniform float uClock; uniform float uFocal;
      varying vec3 vColor;
      void main() {
        float t = (uClock - span.x) / span.y;
        if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        // 처음에 빠르고 점점 느려진다.
        float travel = span.y * (1.0 - pow(1.0 - t, 2.2)) / 2.2;
        vec4 view = viewMatrix * vec4(position + motion * travel, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(span.z * (1.0 - t * 0.7) * uFocal / -view.z, 1.4, 60.0);
        vec3 ember = vec3(1.0, 0.2, 0.04);
        vColor = mix(color * 2.6, ember, smoothstep(0.1, 0.7, t)) * pow(1.0 - t, 1.4);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vColor * exp(-d * d * 3.5) * (1.0 - smoothstep(0.8, 1.0, d)), 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);

  // 번쩍임과 충격파는 납작한 판 여덟 장을 돌려 쓴다.
  const plane = new THREE.PlaneGeometry(2, 2);
  const waves = Array.from({ length: 8 }, () => {
    const mesh = new THREE.Mesh(
      plane,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 1 }, uColor: { value: new THREE.Color() }, uIn: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main() { vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          precision highp float; varying vec2 vUv; uniform float uT; uniform float uIn; uniform vec3 uColor;
          void main() {
            float r = length(vUv);
            float at = mix(uT, 1.0 - uT, uIn) * 0.92;
            // 앞은 날카롭고 뒤로 갈수록 흩어지는 껍질. 방향마다 밝기가 달라 얼룩진다.
            float a = atan(vUv.y, vUv.x);
            float patchy = 0.55 + 0.3 * sin(a * 5.0 + 1.3) * sin(a * 3.0 + uColor.g * 9.0) + 0.25 * sin(a * 17.0 + r * 9.0);
            float ahead = r - at;
            float ring = (ahead > 0.0 ? exp(-ahead * 160.0) : exp(ahead * 22.0) * 0.75) * pow(1.0 - uT, 1.7) * patchy;
            float flash = exp(-r * r * 70.0) * pow(1.0 - uT, 6.0) * 1.5 * (1.0 - uIn);
            gl_FragColor = vec4(uColor * (ring * 0.7 + flash) * (1.0 - smoothstep(0.92, 1.0, r)), 1.0);
          }`,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    return { mesh, born: 0, life: 1 };
  });

  let head = 0;
  let wave = 0;
  let clock = 0;

  return {
    burst({
      x,
      y,
      vx,
      vy,
      impactX,
      impactY,
      count,
      speed,
      size,
      tint,
    }: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      impactX: number;
      impactY: number;
      count: number;
      speed: number;
      size: number;
      tint: THREE.Color;
    }) {
      const toward = Math.atan2(-impactY, -impactX);
      for (let i = 0; i < count; i++) {
        const k = head;
        head = (head + 1) % capacity;
        // 부딪힌 반대쪽으로 더 많이 튄다.
        const angle = toward + (Math.random() + Math.random() + Math.random() - 1.5) * 2.1;
        const fast = speed * (0.15 + Math.random() ** 2);
        start.setXYZ(k, x, y, 0);
        motion.setXYZ(k, vx + Math.cos(angle) * fast, vy + Math.sin(angle) * fast, (Math.random() - 0.35) * fast * 0.8);
        span.setXYZ(k, clock, 0.6 + Math.random() ** 2 * 2.6, size * (0.4 + Math.random()));
        color.setXYZ(k, tint.r, tint.g, tint.b);
      }
      for (const attribute of [start, motion, span, color]) attribute.needsUpdate = true;
    },
    wave(x: number, y: number, radius: number, tint: THREE.Color, { life = 1.1, inward = false } = {}) {
      const item = waves[wave];
      wave = (wave + 1) % waves.length;
      item.mesh.position.set(x, y, 0);
      item.mesh.scale.setScalar(radius);
      item.mesh.material.uniforms.uColor.value.copy(tint);
      item.mesh.material.uniforms.uIn.value = inward ? 1 : 0;
      item.born = clock;
      item.life = life;
      item.mesh.visible = true;
    },
    update(now: number, focal: number) {
      clock = now;
      material.uniforms.uClock.value = now;
      material.uniforms.uFocal.value = focal;
      for (const { mesh, born, life } of waves) {
        if (!mesh.visible) continue;
        const t = (now - born) / life;
        mesh.material.uniforms.uT.value = Math.min(1, t);
        if (t >= 1) mesh.visible = false;
      }
    },
    clear() {
      (span.array as Float32Array).fill(-100);
      span.needsUpdate = true;
      waves.forEach(({ mesh }) => (mesh.visible = false));
    },
    dispose() {
      scene.remove(points, ...waves.map(({ mesh }) => mesh));
      geometry.dispose();
      material.dispose();
      plane.dispose();
      waves.forEach(({ mesh }) => mesh.material.dispose());
    },
  };
}
