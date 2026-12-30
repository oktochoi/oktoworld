import * as THREE from "three";
import { KINDS, type BodyKind, type World } from "@/engines/gravity/world";
import { LUMINOUS } from "../bodies";
import { LENS_REACH, createBlackHoleMaterial } from "./black-hole";
import {
  AIR,
  BILLBOARD_VERTEX,
  BODY_VERTEX,
  CORONA,
  EARTH,
  GAS,
  ICE,
  RING_FRAGMENT,
  RING_VERTEX,
  ROCKY,
  ROCK_FRAGMENT,
  ROCK_VERTEX,
  STAR,
} from "./glsl";
import type { Sky } from "./sky";

const MAX_LIGHTS = 4;
/** 아무리 멀어도 이 화소보다 작게 그리지 않는다. 충돌 크기는 그대로다. */
const MIN_PIXELS = 2.4;
const MIN_ROCK_PIXELS = 0.85;

/** 별빛의 색. 온도가 낮으면 붉고 높으면 푸르다. */
export function starColor(kind: BodyKind, hue: number, out = new THREE.Color()) {
  const t = hue * 0.5 + 0.5;
  if (kind === "dwarf") return out.setRGB(1, 0.16 + 0.22 * t, 0.05 + 0.09 * t);
  if (kind === "neutron") return out.setRGB(0.62 - 0.3 * t, 0.5 + 0.28 * t, 1);
  return t < 0.5
    ? out.setRGB(1, 0.5 + 0.5 * t, 0.17 + 0.6 * t)
    : out.setRGB(1 - 0.7 * (t - 0.5), 0.75 + 0.1 * (t - 0.5), 0.47 + 1.06 * (t - 0.5));
}

/** 궤적과 표시에 쓰는 천체의 대표 색. */
export function bodyColor(kind: BodyKind, hue: number, out = new THREE.Color()) {
  switch (kind) {
    case "earth":
      return out.setRGB(0.3 - 0.1 * hue, 0.6, 1);
    case "rocky":
    case "asteroid":
      return hue < 0 ? out.setRGB(0.95, 0.55 + 0.15 * (1 + hue), 0.35) : out.setRGB(0.85, 0.75, 0.6 + 0.2 * hue);
    case "ice":
      return out.setRGB(0.6 + 0.2 * hue, 0.88, 1);
    case "gas":
      return hue < 0 ? out.setRGB(1, 0.72, 0.42) : out.setRGB(0.8 - 0.45 * hue, 0.75, 0.6 + 0.4 * hue);
    case "blackhole":
      return out.setRGB(0.75, 0.55, 1);
    default:
      return starColor(kind, hue, out);
  }
}

interface View {
  id: number;
  kind: BodyKind;
  group: THREE.Group;
  body: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  extras: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  axis: THREE.Quaternion;
  /** 갓 태어난 천체는 작은 점에서 커진다. */
  born: number;
  /** 화면에 보이는 반지름. 합쳐지면 부드럽게 커진다. */
  radius: number;
}

const FRAGMENTS: Partial<Record<BodyKind, string>> = {
  rocky: ROCKY,
  earth: EARTH,
  gas: GAS,
  ice: ICE,
  star: STAR,
  dwarf: STAR,
  neutron: STAR,
};
const Y = new THREE.Vector3(0, 1, 0);

export interface FrameInfo {
  time: number;
  camera: THREE.PerspectiveCamera;
  /** 1만큼 떨어진 두 점이 화면에서 몇 화소인지. 카메라 거리 1 기준이다. */
  focal: number;
  detail: number;
  /** 마지막 물리 단계 뒤로 흐른 시간. 이만큼 앞당겨 그려야 끊겨 보이지 않는다. */
  ahead: number;
}

/** 물리 세계의 천체마다 그림을 하나씩 붙여 둔다. 물리는 이 모듈을 모른다. */
export function createBodyViews(scene: THREE.Scene, sky: Sky, holeSteps: number) {
  const spheres = [
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.SphereGeometry(1, 40, 28),
    new THREE.SphereGeometry(1, 16, 12),
  ];
  const ringGeometry = new THREE.RingGeometry(1.35, 2.35, 128, 1);
  const quad = new THREE.PlaneGeometry(2, 2);
  const views = new Map<number, View>();

  const lights = {
    uLights: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
    uLightColors: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Color()) },
    uLightCount: { value: 0 },
  };
  const time = { value: 0 };

  // 소행성은 모두 한 번에 그린다.
  let rockCapacity = 256;
  const rockGeometry = lumpyRock();
  const rockMaterial = new THREE.ShaderMaterial({
    uniforms: { ...lights },
    vertexShader: ROCK_VERTEX,
    fragmentShader: ROCK_FRAGMENT,
  });
  const makeRocks = () => {
    rockGeometry.setAttribute(
      "tint",
      new THREE.InstancedBufferAttribute(new Float32Array(rockCapacity * 3), 3).setUsage(THREE.DynamicDrawUsage),
    );
    const mesh = new THREE.InstancedMesh(rockGeometry, rockMaterial, rockCapacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  let rocks = makeRocks();

  function create(world: World, i: number, now: number): View {
    const kind = world.kindAt(i);
    const group = new THREE.Group();
    const seed = world.seed[i];
    const hue = world.hue[i];
    const extras: View["extras"] = [];
    const add = (geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, order: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      group.add(mesh);
      return mesh;
    };
    const shared = {
      uSeed: { value: seed },
      uHue: { value: hue },
      uTime: time,
      uRadius: { value: 1 },
      uDetail: { value: 5 },
      uFine: { value: 0.006 },
    };

    let material: THREE.ShaderMaterial;
    if (kind === "blackhole") {
      // 지평선은 깊이만 남기는 검은 공이고, 보이는 모습은 화면을 향한 판에 그린다.
      material = new THREE.ShaderMaterial({
        vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
        colorWrite: false,
      });
      const lens = add(quad, createBlackHoleMaterial(sky), -10);
      lens.material.uniforms.uSeed.value = seed;
      lens.material.uniforms.uHue.value = hue;
      lens.material.uniforms.uSteps.value = holeSteps;
      lens.material.uniforms.uTime = time;
      lens.frustumCulled = false;
      extras.push(lens);
    } else if (LUMINOUS.has(kind)) {
      const color = starColor(kind, hue);
      const uniforms = { ...shared, uColor: { value: color }, uPower: { value: kind === "dwarf" ? 1.25 : kind === "neutron" ? 2.4 : 1.25 } };
      material = new THREE.ShaderMaterial({ uniforms, vertexShader: BODY_VERTEX, fragmentShader: STAR });
      const corona = add(
        quad,
        new THREE.ShaderMaterial({
          uniforms: {
            ...uniforms,
            uPower: { value: kind === "dwarf" ? 0.42 : 0.55 },
            uSize: { value: 1 },
            uBeam: { value: new THREE.Vector3() },
          },
          vertexShader: BILLBOARD_VERTEX,
          fragmentShader: CORONA,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        -5,
      );
      corona.frustumCulled = false;
      extras.push(corona);
    } else {
      const occluders = { value: [new THREE.Vector4(), new THREE.Vector4()] };
      const uniforms = { ...shared, ...lights, uOccluders: occluders, uSpin: { value: new THREE.Matrix3() }, uRing: { value: world.ring[i] } };
      material = new THREE.ShaderMaterial({ uniforms, vertexShader: BODY_VERTEX, fragmentShader: FRAGMENTS[kind] });
      if (kind !== "rocky" || hue < 0.3) {
        const air = add(
          spheres[1],
          new THREE.ShaderMaterial({
            uniforms: { ...lights, uAir: { value: airColor(kind, hue) }, uOccluders: occluders },
            vertexShader: BODY_VERTEX,
            fragmentShader: AIR,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
          1,
        );
        air.scale.setScalar(kind === "earth" ? 1.16 : 1.1);
        extras.push(air);
      }
      if (world.ring[i]) {
        const ring = add(
          ringGeometry,
          new THREE.ShaderMaterial({
            uniforms: { ...lights, uSeed: shared.uSeed, uHue: shared.uHue, uPlanet: { value: new THREE.Vector4() }, uOccluders: occluders },
            vertexShader: RING_VERTEX,
            fragmentShader: RING_FRAGMENT,
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: false,
          }),
          2,
        );
        extras.push(ring);
      }
    }
    const body = add(spheres[0], material, 0);
    scene.add(group);
    // 자전축을 화면 위쪽으로 눕혀 옆모습이 보이게 한다. 위에서 보면 극점만 보이기 때문이다.
    const lean = (seed * 7.7) % 1;
    const axis = new THREE.Quaternion().setFromUnitVectors(
      Y,
      new THREE.Vector3((lean - 0.5) * 0.9, 0.92, 0.42 + lean * 0.3).normalize(),
    );
    return { id: world.id[i], kind, group, body, extras, axis, born: now, radius: world.radius[i] };
  }

  function remove(view: View) {
    scene.remove(view.group);
    view.body.material.dispose();
    view.extras.forEach((mesh) => mesh.material.dispose());
    views.delete(view.id);
  }

  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const spinAxis = new THREE.Vector3();
  const seen = new Set<number>();

  function updateLights(world: World) {
    let count = 0;
    for (let i = 0; i < world.count; i++) {
      const kind = world.kindAt(i);
      if (!LUMINOUS.has(kind) && kind !== "blackhole") continue;
      const power = kind === "dwarf" ? 0.85 : kind === "blackhole" ? 0.7 : 1.25;
      let slot = count;
      if (count === MAX_LIGHTS) {
        slot = lights.uLights.value.findIndex((light) => light.w < power);
        if (slot < 0) continue;
      } else count++;
      lights.uLights.value[slot].set(world.x[i], world.y[i], 0, power);
      if (kind === "blackhole") color.setRGB(1, 0.66, 0.4);
      else starColor(kind, world.hue[i], color).lerp(WHITE, 0.55);
      lights.uLightColors.value[slot].copy(color);
    }
    if (count === 0) {
      // 별이 없으면 아주 먼 곳의 별빛이 비춘다고 본다.
      lights.uLights.value[0].set(-90000, 42000, 36000, 1.2);
      lights.uLightColors.value[0].setRGB(1, 0.96, 0.9);
      count = 1;
    } else {
      // 별이 여럿이면 합이 너무 밝아지지 않게 나눈다.
      const total = lights.uLights.value.slice(0, count).reduce((sum, light) => sum + light.w, 0);
      const limit = Math.min(1, 1.7 / total);
      for (let i = 0; i < count; i++) lights.uLights.value[i].w *= limit;
    }
    lights.uLightCount.value = count;
  }

  /** 별과 이 천체 사이에 끼어 그림자를 드리울 만한 가까운 둘을 고른다. */
  function pickOccluders(world: World, i: number, slots: THREE.Vector4[]) {
    slots[0].w = slots[1].w = 0;
    let near = Infinity;
    let second = Infinity;
    for (let j = 0; j < world.count; j++) {
      if (j === i || world.radius[j] < world.radius[i] * 0.12) continue;
      const kind = world.kindAt(j);
      if (kind === "asteroid" || LUMINOUS.has(kind) || kind === "blackhole") continue;
      const d = Math.hypot(world.x[j] - world.x[i], world.y[j] - world.y[i]) - world.radius[j];
      if (d > world.radius[j] * 14) continue;
      if (d < near) {
        slots[1].copy(slots[0]);
        second = near;
        near = d;
        slots[0].set(world.x[j], world.y[j], 0, world.radius[j]);
      } else if (d < second) {
        second = d;
        slots[1].set(world.x[j], world.y[j], 0, world.radius[j]);
      }
    }
  }

  return {
    update(world: World, { time: now, camera, focal, detail, ahead }: FrameInfo) {
      time.value = now % 3600;
      updateLights(world);
      seen.clear();
      let rockCount = 0;
      for (let i = 0; i < world.count; i++) {
        const x = world.x[i] + world.vx[i] * ahead;
        const y = world.y[i] + world.vy[i] * ahead;
        position.set(x, y, 0);
        const perUnit = focal / Math.max(1, camera.position.distanceTo(position));

        if (KINDS[world.kind[i]] === "asteroid") {
          if (rockCount === rockCapacity) {
            scene.remove(rocks);
            rocks.dispose();
            rockCapacity *= 2;
            rocks = makeRocks();
            rockCount = 0;
            i = -1;
            seen.clear();
            continue;
          }
          const size = Math.max(world.radius[i], MIN_ROCK_PIXELS / perUnit);
          const s = world.seed[i];
          spinAxis.set(s - 0.5, ((s * 13) % 1) - 0.5, 0.4).normalize();
          turn.setFromAxisAngle(spinAxis, world.angle[i]);
          scale.set(size * (0.8 + 0.4 * s), size * (1.15 - 0.4 * ((s * 7) % 1)), size);
          matrix.compose(position, turn, scale);
          rocks.setMatrixAt(rockCount, matrix);
          const shade = 0.5 + ((s * 29) % 1) * 0.5;
          const hue = world.hue[i];
          color.setRGB(shade * (0.72 - 0.12 * hue), shade * (0.58 + 0.02 * hue), shade * (0.46 + 0.14 * hue));
          rocks.geometry.attributes.tint.setXYZ(rockCount, color.r, color.g, color.b);
          rockCount++;
          continue;
        }

        const id = world.id[i];
        seen.add(id);
        let view = views.get(id);
        if (view && view.kind !== world.kindAt(i)) {
          remove(view);
          view = undefined;
        }
        if (!view) {
          view = create(world, i, now);
          views.set(id, view);
        }
        view.radius += (world.radius[i] - view.radius) * 0.12;
        const growing = Math.min(1, (now - view.born) / 0.45);
        const radius = Math.max(view.radius * (1 - (1 - growing) ** 3), MIN_PIXELS / perUnit);
        const pixels = radius * perUnit;
        view.group.position.copy(position);
        view.body.geometry = spheres[pixels > 60 ? 0 : pixels > 12 ? 1 : 2];
        view.body.scale.setScalar(radius);
        view.body.quaternion
          .copy(view.axis)
          .multiply(turn.setFromAxisAngle(Y, world.angle[i]));
        const uniforms = view.body.material.uniforms;
        if (uniforms.uDetail) {
          uniforms.uDetail.value = Math.min(detail, pixels > 110 ? 6 : pixels > 35 ? 5 : pixels > 12 ? 4 : 3);
          uniforms.uRadius.value = radius;
          uniforms.uFine.value = 1.1 / pixels;
        }
        if (view.kind === "blackhole") {
          const lens = view.extras[0].material.uniforms;
          lens.uRadius.value = radius;
          lens.uSize.value = radius * LENS_REACH;
          lens.uCenter.value.copy(position);
        } else if (LUMINOUS.has(view.kind)) {
          const corona = view.extras[0].material.uniforms;
          const reach = view.kind === "neutron" ? 22 : view.kind === "dwarf" ? 4.4 : 4.8;
          corona.uSize.value = radius * reach;
          if (view.kind === "neutron") {
            // 자기축이 자전축과 어긋나 있어 등대처럼 돈다.
            const a = world.angle[i];
            spinAxis.set(Math.cos(a), Math.sin(a), 0.35).normalize().transformDirection(camera.matrixWorldInverse);
            const flat = Math.hypot(spinAxis.x, spinAxis.y) || 1;
            corona.uBeam.value.set(spinAxis.x / flat, spinAxis.y / flat, 0.4 + 0.6 * flat);
          }
        } else {
          uniforms.uSpin.value.setFromMatrix4(matrix.makeRotationFromQuaternion(view.body.quaternion));
          pickOccluders(world, i, uniforms.uOccluders.value);
          for (const extra of view.extras) {
            const planet = extra.material.uniforms.uPlanet;
            if (planet) {
              planet.value.set(x, y, 0, radius);
              extra.scale.setScalar(radius);
              // 고리는 적도면에 놓인다.
              extra.quaternion.copy(view.axis).multiply(turn.setFromAxisAngle(X, Math.PI / 2));
            } else {
              extra.scale.setScalar(radius * (view.kind === "earth" ? 1.16 : 1.1));
              extra.visible = pixels > 5;
            }
          }
        }
      }
      rocks.count = rockCount;
      rocks.instanceMatrix.needsUpdate = true;
      rocks.geometry.attributes.tint.needsUpdate = true;
      for (const view of [...views.values()]) if (!seen.has(view.id)) remove(view);
    },
    /** 새 우주를 열 때 자라나는 효과 없이 바로 보이게 한다. */
    settle() {
      for (const view of views.values()) view.born = -10;
    },
    setHoleSteps(steps: number) {
      holeSteps = steps;
      for (const view of views.values()) {
        if (view.kind === "blackhole") view.extras[0].material.uniforms.uSteps.value = steps;
      }
    },
    dispose() {
      for (const view of [...views.values()]) remove(view);
      spheres.forEach((geometry) => geometry.dispose());
      ringGeometry.dispose();
      quad.dispose();
      scene.remove(rocks);
      rocks.dispose();
      rockGeometry.dispose();
      rockMaterial.dispose();
    },
  };
}

const WHITE = new THREE.Color(1, 1, 1);
const X = new THREE.Vector3(1, 0, 0);

function airColor(kind: BodyKind, hue: number) {
  if (kind === "earth") return new THREE.Color(0.3, 0.58, 1);
  if (kind === "ice") return new THREE.Color(0.5, 0.75, 1).multiplyScalar(0.6);
  if (kind === "gas") {
    return hue < 0
      ? new THREE.Color(0.9, 0.62, 0.36).multiplyScalar(0.45)
      : new THREE.Color(0.35, 0.65, 1).multiplyScalar(0.5);
  }
  return new THREE.Color(0.9, 0.5, 0.3).multiplyScalar(0.35);
}

/** 매끈한 공을 울퉁불퉁하게 찌그러뜨린다. */
function lumpyRock() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const point = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < point.count; i++) {
    v.fromBufferAttribute(point, i);
    const bump =
      1 +
      0.17 * Math.sin(v.x * 3.1 + v.y * 2.3 + 1) +
      0.13 * Math.sin(v.y * 4.7 - v.z * 3.9) +
      0.09 * Math.sin(v.z * 7.3 + v.x * 5.1);
    v.multiplyScalar(bump * 0.95);
    point.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
