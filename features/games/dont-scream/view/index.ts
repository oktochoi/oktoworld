import * as THREE from "three";
import { PORTALS } from "@/engines/scream/hearing";
import type { ItemId } from "@/engines/scream/items";
import { DOORS, ROOMS, cellOf, facility } from "@/engines/scream/map";
import { createEarBloom, type Pose } from "./creature";
import { buildFacilityMeshes, createBake } from "./facility";
import { Kit, type Surface } from "./kit";
import { createPost } from "./post";
import { createCookie, createSigns, createSkins, type Skin } from "./textures";
import { buildThing, type ToyId } from "./things";

export type { Pose } from "./creature";
export type { ToyId } from "./things";
export interface Placed {
  key: string | number;
  id: ItemId | ToyId;
  x: number;
  y: number;
  /** 바닥에서의 높이. */
  z: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  scale?: number;
  /** 반짝임으로 눈에 띄게 할지. */
  glint?: boolean;
}
/** 한 장면을 그리는 데 필요한 모든 것. 놀이의 규칙은 모른다. */
export interface Frame {
  eye: { x: number; y: number; h: number; yaw: number; pitch: number; roll: number; fov: number };
  lit: number;
  /** 0은 비상등, 1은 전력이 돌아옴. */
  power: number;
  /** 비상등과 형광등의 밝기. */
  lamps: number;
  doors: readonly number[];
  gone: ReadonlySet<number>;
  creature: Pose | null;
  things: readonly Placed[];
  flares: readonly { x: number; y: number; left: number }[];
  shade: { x: number; y: number; yaw: number; alpha: number } | null;
  danger: number;
  fade: number;
  /** 화면 전체의 밝기. */
  gain: number;
}
export interface Stats {
  fps: number;
  frame: number;
  calls: number;
  triangles: number;
  scale: number;
  width: number;
  height: number;
  geometries: number;
  textures: number;
}
export class NoWebGL extends Error {}

export function createView(canvas: HTMLCanvasElement, { small, onStep }: { small: boolean; onStep: (loud: number) => void }) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false });
  } catch {
    throw new NoWebGL("WebGL2를 쓸 수 없습니다");
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const anisotropy = Math.min(small ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
  const skins = createSkins(small, anisotropy);
  const signs = createSigns(small);
  const cookie = createCookie();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#040607");
  scene.fog = new THREE.FogExp2("#070c0d", 0.052);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 40);
  scene.add(camera);

  const uniforms = { uPower: { value: 0 }, uNight: { value: 1 }, uDay: { value: 1 }, uBody: { value: new THREE.Color(0.02, 0.02, 0.02) }, uTime: { value: 0 } };
  /** 구운 빛을 더한다. 법선 무늬만큼 살짝 어둡게 해 굴곡이 남게 한다. */
  const baked = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 glowA; attribute vec3 glowB; varying vec3 vGlow; uniform float uPower, uNight, uDay;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = mix(glowA * uNight, glowB * uDay, uPower);");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGlow;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat bumpy = clamp(dot(normal, normalize(vNormal)), 0.0, 1.0);\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * (0.35 + 0.65 * bumpy * bumpy * bumpy * bumpy);");
    };
    m.customProgramCacheKey = () => "baked";
    return m;
  };
  const skinned = (s: Skin, more: THREE.MeshStandardMaterialParameters = {}) => baked(new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normal, roughnessMap: s.rough, roughness: 1, vertexColors: true, ...more }));
  const [red, tube] = [0, 1].map(() => new THREE.MeshBasicMaterial({ vertexColors: true }));
  const materials: Record<Surface, THREE.Material> = {
    wall: skinned(skins.wall),
    floor: skinned(skins.floor, { envMapIntensity: 0 }),
    ceiling: skinned(skins.ceiling),
    metal: skinned(skins.metal, { metalness: 0.28, side: THREE.DoubleSide, normalScale: new THREE.Vector2(0.55, 0.55) }),
    sign: baked(new THREE.MeshStandardMaterial({ map: signs, roughness: 0.78, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 })),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5), vertexColors: true }),
    screen: new THREE.MeshBasicMaterial({ map: signs, vertexColors: true, color: new THREE.Color(1.3, 1.3, 1.3) }),
    glass: baked(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.12, transparent: true, opacity: 0.26, vertexColors: true, depthWrite: false, side: THREE.DoubleSide })),
    red,
    tube,
  };
  const shell = buildFacilityMeshes({ get: (s) => materials[s] }, small);
  scene.add(shell.group);

  // ── 귀꽃
  const body = (m: THREE.MeshStandardMaterial, key: string) => {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uBody;").replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 toEye = normalize(vViewPosition);
        float rim = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 2.6);
        vec3 worldUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        totalEmissiveRadiance += diffuseColor.rgb * uBody * (0.62 + 0.5 * dot(normal, worldUp)) + uBody * rim * 0.75;`,
      );
    };
    m.customProgramCacheKey = () => key;
    return m;
  };
  const flesh = body(new THREE.MeshStandardMaterial({ map: skins.flesh.map, normalMap: skins.flesh.normal, roughnessMap: skins.flesh.rough, color: "#8f837b", roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) }), "flesh");
  const petals = body(new THREE.MeshStandardMaterial({ map: skins.flesh.map, normalMap: skins.flesh.normal, roughness: 0.42, vertexColors: true, side: THREE.DoubleSide }), "petal");
  const hollow = new THREE.MeshStandardMaterial({ color: "#120405", roughness: 0.3 });
  const beast = createEarBloom(flesh, petals, hollow, onStep);
  beast.group.visible = false;
  scene.add(beast.group);
  const bake = createBake();

  // ── 손전등
  const torch = new THREE.SpotLight("#F3E8CC", 0, 26, 0.6, 0.6, 1.15);
  torch.castShadow = true;
  torch.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
  torch.shadow.camera.near = 0.12;
  torch.shadow.camera.far = 20;
  torch.shadow.bias = -0.0009;
  torch.shadow.normalBias = 0.018;
  torch.shadow.radius = 3;
  torch.map = cookie;
  scene.add(torch, torch.target);
  // 벽에 맞고 돌아온 빛. 손전등 둘레가 아주 까맣지 않게 한다.
  const bounce = new THREE.PointLight("#cfd2c0", 0, 7, 1.6);
  const spark = new THREE.PointLight("#ff6a3a", 0, 9, 1.5);
  scene.add(bounce, spark);
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { power: { value: 0 }, time: uniforms.uTime },
    vertexShader: `varying vec3 vAt; varying vec3 vView; varying vec3 vN; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vView = -p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 vAt, vView, vN; uniform float power, time;
      void main() {
        float d = -vAt.z;
        float edge = pow(abs(dot(normalize(vN), normalize(vView))), 2.2);
        float swirl = 0.75 + 0.25 * sin(d * 3.0 + time * 0.6 + vAt.x * 5.0) * sin(vAt.y * 6.0 - time * 0.4);
        float a = edge * smoothstep(0.25, 1.4, d) * exp(-d * 0.42) * 0.075 * swirl;
        gl_FragColor = vec4(vec3(0.95, 0.9, 0.78) * a * power, 1.0);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.4) * 7, 7, 28, 6, true).translate(0, -3.5, 0).rotateX(Math.PI / 2), beamMaterial);
  beam.frustumCulled = false;
  beam.renderOrder = 4;
  scene.add(beam);

  // ── 먼지
  const motes = small ? 160 : 420;
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: motes * 3 }, (_, i) => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1), 3));
  const dustMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { eye: { value: new THREE.Vector3() }, aim: { value: new THREE.Vector3() }, power: { value: 0 }, time: uniforms.uTime, size: { value: 1 }, haze: { value: new THREE.Color() } },
    vertexShader: `uniform vec3 eye, aim, haze; uniform float power, time, size; varying vec3 vC;
      void main() {
        vec3 box = vec3(8.0, 2.6, 8.0);
        vec3 p = position * box + vec3(sin(time * 0.11 + position.y * 40.0), sin(time * 0.17 + position.x * 30.0) * 0.4 - time * 0.02, cos(time * 0.13 + position.z * 40.0)) * 0.35;
        p.xz = mod(p.xz - eye.xz, box.xz) - box.xz * 0.5 + eye.xz;
        p.y = mod(p.y, box.y);
        vec3 to = p - eye; float d = length(to);
        float spot = smoothstep(0.86, 0.96, dot(to / max(d, 0.01), aim)) * power * 0.9 / (0.6 + d * d * 0.25);
        float shine = 0.5 + 0.5 * sin(time * (0.7 + position.x) + position.z * 90.0);
        vC = (vec3(1.0, 0.94, 0.8) * spot + haze * 0.28) * shine * smoothstep(0.25, 0.9, d) * smoothstep(4.0, 2.6, d);
        vec4 v = viewMatrix * vec4(p, 1.0);
        gl_PointSize = size * (0.6 + position.y) / max(0.3, -v.z);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * smoothstep(0.5, 0.0, r), 1.0); }`,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  scene.add(dust);

  // ── 복도 끝의 그림자. 사람 같은데 팔이 너무 길다.
  const shadeMaterial = new THREE.MeshBasicMaterial({ color: "#010202", transparent: true, fog: false });
  const shade = new THREE.Group();
  {
    const part = (g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0) => {
      const m = new THREE.Mesh(g, shadeMaterial);
      m.position.set(x, y, z);
      m.rotation.z = rz;
      shade.add(m);
    };
    part(new THREE.LatheGeometry([[0, 0.72], [0.13, 0.74], [0.12, 1.0], [0.19, 1.34], [0.2, 1.48], [0.07, 1.58], [0.05, 1.68], [0, 1.68]].map(([r, h]) => new THREE.Vector2(r, h)), 14), 0, 0, 0);
    part(new THREE.SphereGeometry(0.11, 14, 10).scale(0.85, 1.25, 0.9), 0.02, 1.8, 0, 0.2);
    for (const s of [-1, 1]) {
      part(new THREE.CapsuleGeometry(0.04, 0.92, 4, 8), s * 0.23, 1.0, 0.03, s * 0.09);
      part(new THREE.CapsuleGeometry(0.06, 0.7, 4, 8), s * 0.09, 0.4, 0);
    }
  }
  shade.visible = false;
  scene.add(shade);

  // ── 물건
  const things = new Map<string | number, { group: THREE.Group; glint: THREE.Sprite | null; id: string }>();
  const models = new Map<string, THREE.Group>();
  const glintMaterial = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,248,220,1)");
    r.addColorStop(0.16, "rgba(255,236,190,.55)");
    r.addColorStop(1, "rgba(255,230,180,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    g.fillRect(30, 4, 4, 56);
    g.fillRect(4, 30, 56, 4);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
  })();
  const model = (id: ItemId | ToyId) => {
    let g = models.get(id);
    if (!g) {
      const k = new Kit();
      buildThing(k, id);
      g = shell.mesh(k, (_x, _y, _z, _a, ny, _c, o) => o.set([0.05 + ny * 0.02, 0.05 + ny * 0.02, 0.05 + ny * 0.02, 0.3 + ny * 0.1, 0.32 + ny * 0.1, 0.31 + ny * 0.1]));
      g.traverse((m) => (m.frustumCulled = true));
      models.set(id, g);
    }
    return g.clone();
  };

  const post = createPost(renderer);
  let [width, height] = [2, 2];
  let scale = small ? 0.75 : 1;
  let ratio = 1;
  const fit = () => {
    renderer.setPixelRatio(1);
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    renderer.setSize(w, h, false);
    post.resize(Math.round(w * scale), Math.round(h * scale));
    dustMaterial.uniforms.size.value = h * scale * 0.0085;
    post.uniforms.ratio.value = width / Math.max(1, height);
  };

  const seen = new Set<number>();
  /** 열린 문을 따라 이어지는 방만 그린다. */
  const survey = (x: number, y: number, doors: readonly number[]) => {
    seen.clear();
    const start = facility.room[cellOf(x, y)] ?? -1;
    if (start < 0) {
      ROOMS.forEach((_, i) => seen.add(i));
      return;
    }
    seen.add(start);
    const queue = [start];
    for (let i = 0; i < queue.length; i++)
      for (const p of PORTALS) {
        if (!p.rooms.includes(queue[i])) continue;
        const far = Math.hypot(p.x - x, p.y - y);
        // 닫힌 문도 가까우면 유리창으로 안이 보인다.
        if (p.door >= 0 && doors[p.door] < 0.01 && far > 4.5) continue;
        if (far > 24) continue;
        for (const r of p.rooms) if (r >= 0 && !seen.has(r)) {
          seen.add(r);
          queue.push(r);
        }
      }
  };
  const [aim, late, glowOut] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1), new Float32Array(6)];
  let glowWait = 0;
  let near = 1;
  let clock = 0;
  let slow = 0;
  let fast = 0;
  let mean = 16.7;
  const color = new THREE.Color();
  const crown = new THREE.Vector3(0, 0.13, 0);
  const stats: Stats = { fps: 60, frame: 0, calls: 0, triangles: 0, scale, width: 0, height: 0, geometries: 0, textures: 0 };
  const reach = (x: number, y: number, dx: number, dy: number, doors: readonly number[]) => {
    for (let d = 0.3; d < 12; d += 0.25) {
      const c = cellOf(x + dx * d, y + dy * d);
      if (facility.wall[c] ?? 1) return d;
      const door = facility.door[c];
      if (door >= 0 && doors[door] < 0.5 && Math.abs((DOORS[door].along === "x" ? (y + dy * d) % 1 : (x + dx * d) % 1) - 0.5) < 0.2) return d;
    }
    return 12;
  };

  return {
    stats,
    resize(w: number, h: number) {
      [width, height] = [w, h];
      ratio = Math.min(small ? 1.5 : 1.75, devicePixelRatio || 1, 2200 / Math.max(w, h));
      camera.aspect = w / h;
      fit();
    },
    /** 처음 걸을 때 끊기지 않게 재질을 미리 올려 둔다. */
    async warm() {
      beast.group.visible = shade.visible = true;
      beast.update({ x: 13, y: 12, yaw: 0, ear: 0, open: 0, speed: 0, mood: "IDLE", rise: 0 }, 0.016);
      torch.intensity = 1;
      await renderer.compileAsync(scene, camera);
    },
    resetCreature: () => beast.reset(),
    render(f: Frame, dt: number, adapt = true) {
      const from = performance.now();
      clock += dt;
      uniforms.uTime.value = clock;
      const { eye } = f;
      camera.position.set(eye.x, eye.h, eye.y);
      camera.rotation.set(eye.pitch, -eye.yaw, eye.roll, "YXZ");
      // 세로 화면에서는 시야각을 가로에 맞춰 넓힌다.
      const fov = camera.aspect < 1 ? Math.min(92, (2 * Math.atan(Math.tan((eye.fov * Math.PI) / 360) / Math.max(0.62, camera.aspect)) * 180) / Math.PI) : eye.fov;
      if (Math.abs(camera.fov - fov) > 0.01) camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      uniforms.uPower.value = f.power;
      const flick = Math.sin(clock * 47) * Math.sin(clock * 13.3) > 0.82 ? 0.82 : 1;
      uniforms.uNight.value = f.lamps * (0.93 + 0.07 * Math.sin(clock * 2.1));
      uniforms.uDay.value = f.lamps * flick;
      red.color.setRGB(5.2, 0.62, 0.3).multiplyScalar(f.lamps * (1 - f.power * 0.75));
      tube.color.setRGB(2.3, 2.6, 2.4).multiplyScalar(f.power * f.lamps * flick + 0.012);

      survey(eye.x, eye.y, f.doors);
      shell.rooms.forEach((g, i) => (g.visible = seen.has(i)));
      shell.doors.forEach((d, i) => {
        d.set(f.doors[i]);
        const p = PORTALS.find((q) => q.door === i)!;
        d.root.visible = p.rooms.some((r) => seen.has(r));
      });
      shell.loose.forEach((g, i) => (g.visible = !f.gone.has(i)));

      // 손전등은 시선을 조금 늦게 따라온다.
      aim.set(Math.sin(eye.yaw) * Math.cos(eye.pitch), Math.sin(eye.pitch), -Math.cos(eye.yaw) * Math.cos(eye.pitch));
      late.lerp(aim, Math.min(1, dt * 14)).normalize();
      if (late.dot(aim) < 0.6) late.copy(aim);
      const [sx, sy] = [Math.cos(eye.yaw) * 0.16, Math.sin(eye.yaw) * 0.16];
      torch.position.set(eye.x + sx, eye.h - 0.2, eye.y + sy);
      torch.target.position.copy(torch.position).addScaledVector(late, 5);
      torch.castShadow = f.lit > 0.02;
      beam.position.copy(torch.position);
      beam.lookAt(beam.position.x - late.x, beam.position.y - late.y, beam.position.z - late.z);
      beam.visible = f.lit > 0.02;
      beamMaterial.uniforms.power.value = f.lit;
      let hit = reach(eye.x, eye.y, late.x, late.z, f.doors);
      if (f.creature) {
        const [cx, cy] = [f.creature.x - eye.x, f.creature.y - eye.y];
        const away = Math.max(0.5, Math.hypot(cx, cy) - 0.5);
        if ((cx * late.x + cy * late.z) / (away + 0.5) > 0.82) hit = Math.min(hit, away);
      }
      // 눈이 가까운 벽의 밝기에 맞춰지듯, 바로 앞을 비출 때는 약하게.
      near += (Math.max(0.3, Math.min(1, hit / 4.5)) - near) * Math.min(1, dt * 6);
      torch.intensity = 78 * f.lit * near;
      bounce.position.copy(torch.position).addScaledVector(late, Math.max(0.4, Math.min(5, hit - 0.7)));
      bounce.intensity = f.lit * 1.7;
      dustMaterial.uniforms.eye.value.copy(torch.position);
      dustMaterial.uniforms.aim.value.copy(late);
      dustMaterial.uniforms.power.value = f.lit;

      // 귀꽃. 있는 방이 보일 때만 그린다.
      const it = f.creature;
      if (it) beast.update(it, dt);
      if ((glowWait -= dt) < 0) {
        glowWait = 0.15;
        bake(eye.x, 1.2, eye.y, 0, 1, 0, glowOut);
        color.setRGB(glowOut[0] * (1 - f.power) + glowOut[3] * f.power, glowOut[1] * (1 - f.power) + glowOut[4] * f.power, glowOut[2] * (1 - f.power) + glowOut[5] * f.power);
        dustMaterial.uniforms.haze.value.copy(color);
        if (it) {
          bake(it.x, 0.9, it.y, 0, 1, 0, glowOut);
          uniforms.uBody.value.setRGB(...([0, 1, 2].map((i) => 0.01 + Math.min(0.2, (glowOut[i] * (1 - f.power) + glowOut[i + 3] * f.power) * f.lamps * 0.5)) as [number, number, number]));
        }
      }
      beast.group.visible = !!it && seen.has(facility.room[cellOf(it.x, it.y)] ?? -1);

      shade.visible = !!f.shade && f.shade.alpha > 0.01;
      if (f.shade) {
        shade.position.set(f.shade.x, 0, f.shade.y);
        shade.rotation.y = -f.shade.yaw;
        shadeMaterial.opacity = f.shade.alpha;
      }

      const flare = f.flares.filter((q) => q.left > 0).sort((a, b) => Math.hypot(a.x - eye.x, a.y - eye.y) - Math.hypot(b.x - eye.x, b.y - eye.y))[0];
      spark.intensity = flare ? 5.5 * Math.min(1, flare.left / 6) * (0.86 + 0.14 * Math.sin(clock * 23) * Math.sin(clock * 9)) : 0;
      if (flare) spark.position.set(flare.x, 0.35, flare.y);

      // 물건을 놓고 치운다.
      const live = new Set<string | number>();
      for (const t of f.things) {
        live.add(t.key);
        let got = things.get(t.key);
        if (!got || got.id !== t.id) {
          if (got) scene.remove(got.group);
          const group = new THREE.Group();
          group.add(model(t.id));
          const glint = t.glint ? new THREE.Sprite(glintMaterial) : null;
          if (glint) {
            glint.position.y = 0.12;
            group.add(glint);
          }
          scene.add(group);
          things.set(t.key, (got = { group, glint, id: t.id }));
        }
        // 머리에 쓴 것은 머리를 따라간다.
        if (t.key === "crown") got.group.position.copy(beast.head.position).add(crown);
        else got.group.position.set(t.x, t.z, t.y);
        got.group.rotation.set(t.pitch ?? 0, -(t.yaw ?? 0), t.roll ?? 0, "YXZ");
        got.group.scale.setScalar(t.scale ?? 1);
        const far = Math.hypot(t.x - eye.x, t.y - eye.y);
        got.group.visible = far < 15 && seen.has(facility.room[cellOf(t.x, t.y)] ?? -1);
        if (got.glint) got.glint.scale.setScalar(0.2 * Math.max(0, Math.sin(clock * 2.3 + t.x * 3)) ** 6 * Math.min(1, far / 1.6) + 0.0001);
      }
      for (const [key, t] of things) if (!live.has(key)) {
        scene.remove(t.group);
        things.delete(key);
      }

      const u = post.uniforms;
      u.time.value = clock % 97;
      u.danger.value += (f.danger - u.danger.value) * Math.min(1, dt * 5);
      u.fade.value = f.fade;
      u.light.value = f.gain;
      renderer.info.reset();
      renderer.setRenderTarget(post.target);
      renderer.render(scene, camera);
      stats.calls = renderer.info.render.calls;
      stats.triangles = renderer.info.render.triangles;
      post.draw();
      stats.frame = performance.now() - from;
      stats.geometries = renderer.info.memory.geometries;
      stats.textures = renderer.info.memory.textures;
      stats.width = post.target.width;
      stats.height = post.target.height;
      stats.scale = scale;
      if (dt > 0 && dt < 0.25) mean += (dt * 1000 - mean) * 0.05;
      stats.fps = 1000 / mean;
      if (!adapt) return;
      // 느리면 해상도를 낮추고, 넉넉하면 천천히 올린다.
      const goal = small ? 29 : 19.5;
      slow = mean > goal ? slow + dt : 0;
      fast = mean < goal * 0.88 ? fast + dt : 0;
      if (slow > 1.2 && scale > 0.5) {
        scale = Math.max(0.5, scale - 0.125);
        slow = 0;
        fit();
      } else if (fast > 9 && scale < 1) {
        scale = Math.min(1, scale + 0.125);
        fast = 0;
        fit();
      }
    },
    /** 화면에서 한 점의 자리. 가리키는 표시를 놓을 때 쓴다. */
    project(x: number, y: number, h: number) {
      const p = new THREE.Vector3(x, h, y).project(camera);
      return p.z > 1 ? null : { x: (p.x * 0.5 + 0.5) * width, y: (0.5 - p.y * 0.5) * height };
    },
    dispose() {
      things.clear();
      shell.dispose();
      beast.dispose();
      skins.dispose();
      signs.dispose();
      cookie.dispose();
      glintMaterial.map?.dispose();
      glintMaterial.dispose();
      [...Object.values(materials), flesh, petals, hollow, beamMaterial, dustMaterial, shadeMaterial].forEach((m) => m.dispose());
      beam.geometry.dispose();
      dustGeometry.dispose();
      shade.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      torch.shadow.dispose();
      post.dispose();
      scene.clear();
      renderer.dispose();
    },
  };
}
export type View = ReturnType<typeof createView>;
