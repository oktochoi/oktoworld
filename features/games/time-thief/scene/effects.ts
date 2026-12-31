import * as THREE from "three";
import { ray, type Blocks, type Eye } from "@/engines/heist/sight";
import { haloMap, PAL, type Shared } from "./kit";

/** 부채꼴을 나누는 빛줄기의 수. */
export const RAYS = 56;
/** 경비가 보는 곳. 판정과 같은 ray()로 끝을 재므로 벽에 가린 곳은 그림에서도 빠진다. */
export function makeCone(s: Shared) {
  const pos = new Float32Array((RAYS + 2) * 3);
  const far = new Float32Array(RAYS + 2);
  const index: number[] = [];
  for (let i = 0; i < RAYS; i++) index.push(0, i + 2, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("far", new THREE.BufferAttribute(far, 1).setUsage(THREE.DynamicDrawUsage));
  const side = new Float32Array(RAYS + 2);
  for (let i = 0; i <= RAYS; i++) side[i + 1] = (i / RAYS) * 2 - 1;
  g.setAttribute("side", new THREE.BufferAttribute(side, 1));
  g.setIndex(index);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color() }, uTime: s.time, uHeat: { value: 0 }, uShow: { value: 1 } },
      vertexShader: "attribute float far, side; varying float vF, vS; void main(){ vF = far; vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying float vF, vS; uniform vec3 uTint; uniform float uTime, uHeat, uShow;
        void main(){
          float edge = smoothstep(.94, .985, abs(vS)) * smoothstep(.02, .1, vF);
          float tip = smoothstep(.955, .985, vF);
          float sweep = smoothstep(.12, 0., abs(fract(uTime * (.35 + uHeat)) - vF)) * .25;
          float a = (.36 - .2 * vF + edge * .5 + tip * .35 + sweep) * uShow;
          a += .1 * uHeat * step(.5, fract(vF * 9. - uTime * 2.));
          gl_FragColor = vec4(uTint, a * (.75 + .35 * uHeat));
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  return {
    mesh: m,
    update(b: Blocks, x: number, y: number, dir: number, eye: Eye, tint: THREE.Color, heat: number, show: boolean) {
      m.visible = show;
      if (!show) return;
      pos.set([x, 0.045, y], 0);
      for (let i = 0; i <= RAYS; i++) {
        const a = dir - eye.half + (i / RAYS) * eye.half * 2;
        const [dx, dy] = [Math.cos(a), Math.sin(a)];
        const d = ray(b, x, y, dx, dy, eye.range);
        pos.set([x + dx * d, 0.045, y + dy * d], (i + 1) * 3);
        far[i + 1] = d / eye.range;
      }
      g.attributes.position.needsUpdate = g.attributes.far.needsUpdate = true;
      m.material.uniforms.uTint.value.copy(tint);
      m.material.uniforms.uHeat.value = heat;
    },
  };
}

/** 꺾인 빛줄기. 토막마다 카메라를 보는 얇은 띠를 하나씩 쓴다. */
export function makeBeams(s: Shared, room: number) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
  g.setAttribute("tint", tint);
  const m = new THREE.InstancedMesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: s.time },
      vertexShader: "attribute vec4 tint; varying vec4 vT; varying vec3 vN; varying float vX; void main(){ vT = tint; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vX = position.x * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec4 vT; varying vec3 vN; varying float vX; uniform float uTime; void main(){ float c = pow(abs(vN.z), 2.); float flow = .82 + .18 * sin(vX * 13. - uTime * 22.); vec3 col = mix(vT.rgb, vec3(1.), c * c * .75) * (.5 + c * 1.5) * flow; gl_FragColor = vec4(col * vT.a, c * vT.a); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
    room,
  );
  m.frustumCulled = false;
  m.renderOrder = 8;
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  let n = 0;
  return {
    mesh: m,
    begin: () => void (n = 0),
    line(pts: readonly number[], color: string, wide: number, power: number, high = 0.4) {
      c.set(color);
      for (let i = 0; i + 3 < pts.length && n < room; i += 2, n++) {
        const [dx, dy] = [pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]];
        o.position.set(pts[i], high, pts[i + 1]);
        o.rotation.set(0, -Math.atan2(dy, dx), 0);
        o.scale.set(Math.hypot(dx, dy), wide, wide);
        o.updateMatrix();
        m.setMatrixAt(n, o.matrix);
        tint.setXYZW(n, c.r, c.g, c.b, power);
      }
    },
    end() {
      m.count = n;
      m.instanceMatrix.needsUpdate = tint.needsUpdate = true;
    },
  };
}

/** 한 번 잡은 자리를 돌려 쓰는 알갱이. */
export function makeSparks(room: number) {
  const pos = new Float32Array(room * 3);
  const col = new Float32Array(room * 4);
  const size = new Float32Array(room);
  const vel = new Float32Array(room * 3);
  const life = new Float32Array(room);
  const span = new Float32Array(room);
  const fall = new Float32Array(room);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("tint", new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("size", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: haloMap() }, uScale: { value: 100 } },
      vertexShader: "attribute vec4 tint; attribute float size; varying vec4 vT; uniform float uScale; void main(){ vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = max(size * uScale * tint.a, 0.); }",
      fragmentShader: "varying vec4 vT; uniform sampler2D uMap; void main(){ float a = texture2D(uMap, gl_PointCoord).a * vT.a; gl_FragColor = vec4(vT.rgb * a * 1.6, a); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 9;
  const c = new THREE.Color();
  let next = 0;
  const put = (x: number, y: number, z: number, vx: number, vy: number, vz: number, secs: number, tint: string, s: number, g2: number) => {
    const i = next++ % room;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    life[i] = span[i] = secs;
    size[i] = s;
    fall[i] = g2;
    c.set(tint);
    col.set([c.r, c.g, c.b, 1], i * 4);
  };
  return {
    points: m,
    burst(x: number, y: number, z: number, tint: string, n: number, speed = 2, secs = 0.7, s = 0.16, g2 = 3) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283;
        const v = speed * (0.35 + Math.random() * 0.75);
        const up = Math.random();
        put(x, y, z, Math.cos(a) * v * (1 - up * 0.5), up * v * 1.2, Math.sin(a) * v * (1 - up * 0.5), secs * (0.6 + Math.random() * 0.6), tint, s * (0.6 + Math.random() * 0.8), g2);
      }
    },
    /** 바깥에서 가운데로 모인다. 되감는 동안과 분신이 나타날 때 쓴다. */
    gather(x: number, y: number, z: number, tint: string, n: number, r = 1.1, secs = 0.45) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283;
        const q = r * (0.6 + Math.random() * 0.6);
        const h = (Math.random() - 0.3) * 1.2;
        put(x + Math.cos(a) * q, y + h, z + Math.sin(a) * q, (-Math.cos(a) * q) / secs, -h / secs, (-Math.sin(a) * q) / secs, secs, tint, 0.13, 0);
      }
    },
    puff: (x: number, z: number, tint: string, s = 0.2) => put(x + (Math.random() - 0.5) * 0.1, 0.06, z + (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4, 0.4, tint, s, 0),
    update(dt: number, scale: number) {
      m.material.uniforms.uScale.value = scale;
      for (let i = 0; i < room; i++) {
        if (life[i] <= 0) continue;
        life[i] = Math.max(0, life[i] - dt);
        vel[i * 3 + 1] -= fall[i] * dt;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
        if (pos[i * 3 + 1] < 0.03) {
          pos[i * 3 + 1] = 0.03;
          vel[i * 3 + 1] *= -0.4;
        }
        col[i * 4 + 3] = Math.min(1, (life[i] / span[i]) * 1.8);
      }
      for (const n of ["position", "tint", "size"]) g.attributes[n].needsUpdate = true;
    },
  };
}

/** 공기 중의 먼지. 자리는 셰이더가 시간으로 흘려 보내므로 매 화면 손댈 것이 없다. */
export function makeDust(w: number, h: number, n: number, s: Shared) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 0 ? Math.random() * w : i % 3 === 1 ? Math.random() * 2.4 : Math.random() * h)), 3));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: s.time, uMap: { value: haloMap() }, uScale: { value: 100 }, uBake: s.bake, uSize: s.size, uRewind: s.rewind },
      vertexShader: "varying float vA; varying vec3 vC; uniform float uTime, uScale, uRewind; uniform sampler2D uBake; uniform vec2 uSize; void main(){ vec3 p = position; float k = p.x * 13.7 + p.z * 7.1; p.x += sin(uTime * .21 + k) * .5; p.z += cos(uTime * .17 + k * 1.3) * .5; p.y = mod(p.y + uTime * .05 * (1. + fract(k)), 2.4); vec4 L = texture2D(uBake, p.xz / uSize); vC = L.rgb + vec3(.12, .16, .3); vA = (.35 + .65 * sin(uTime * 1.3 + k * 3.)) * sin(p.y / 2.4 * 3.14); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = uScale * (.03 + .03 * fract(k * 3.1)) * (1. + uRewind); }",
      fragmentShader: "varying float vA; varying vec3 vC; uniform sampler2D uMap; void main(){ float a = texture2D(uMap, gl_PointCoord).a * max(vA, 0.) * .55; gl_FragColor = vec4(vC * a, a); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

/** 바닥에 찍는 발자취. 되감는 동안에는 생겨날 분신의 길이고, 놓은 뒤에는 분신의 남은 길이다. */
export function makeTrail(room: number) {
  const g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), room);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
  m.frustumCulled = false;
  m.renderOrder = 3;
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  let n = 0;
  return {
    mesh: m,
    begin: () => void (n = 0),
    dot(x: number, y: number, r: number, tint: string, k: number) {
      if (n >= room) return;
      o.position.set(x, 0.05, y);
      o.scale.setScalar(r);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n++, c.set(tint).multiplyScalar(k));
    },
    end() {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    },
  };
}

/** 바닥을 훑고 지나가는 고리. 되감기의 물결과 장치의 울림에 쓴다. */
export function makeWaves(room = 6) {
  const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  const list = Array.from({ length: room }, () => {
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uK: { value: 1 }, uTint: { value: new THREE.Color(PAL.cyan) } },
        vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec2 vP; uniform float uK; uniform vec3 uTint; void main(){ float r = length(vP), a = atan(vP.y, vP.x); float e = smoothstep(.2, 0., abs(r - uK * .92)) * smoothstep(1., .9, r); float tick = .6 + .4 * step(.5, fract(a * 60. / 6.2831)); float v = e * tick * (1. - uK) * 1.3; gl_FragColor = vec4(uTint * v, v); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    m.visible = false;
    m.renderOrder = 4;
    group.add(m);
    return { m, k: 1, speed: 1 };
  });
  let next = 0;
  return {
    group,
    ring(x: number, y: number, r: number, tint: string, secs: number) {
      const w = list[next++ % room];
      w.k = 0;
      w.speed = 1 / secs;
      w.m.position.set(x, 0.06, y);
      w.m.scale.setScalar(r);
      w.m.material.uniforms.uTint.value.set(tint);
      w.m.visible = true;
    },
    update(dt: number) {
      for (const w of list) {
        if (!w.m.visible) continue;
        w.k += dt * w.speed;
        w.m.material.uniforms.uK.value = Math.sqrt(Math.min(1, w.k));
        if (w.k >= 1) w.m.visible = false;
      }
    },
  };
}
