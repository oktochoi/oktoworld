import * as THREE from "three";
import { seededRandom } from "../sequence-memory/sky";
import { MAX_DISTANCE, type GameState } from "./controller";
import {
  paintBody,
  paintCeiling,
  paintDoorWall,
  paintEndWall,
  paintFace,
  paintFloor,
  paintGlow,
  paintWindowLight,
  paintWindowWall,
  type Expression,
} from "./ghost-art";

/**
 * 밤의 학교 복도. React를 모르며, 게임 상태를 받아 한 장면씩 그린다.
 * 번쩍임은 1초에 세 번을 넘지 않게 하고, 움직임을 줄인 설정에서는 흔들지 않는다.
 */
const WIDTH = 3.2;
const HEIGHT = 2.8;
const SECTION = 3.2;
const SECTIONS = 7;
const EYE_LEVEL = 1.52;
const NEAR = 1.75;
const STRIDE = 1.2;
/** 눈을 감고 버티는 동안 코앞까지 온다. */
const PEEK_Z = -0.92;

const ghostZ = (distance: number) => -(NEAR + (distance - 1) * STRIDE);

export type HorrorScene = ReturnType<typeof createHorrorScene>;

export function createHorrorScene(
  canvas: HTMLCanvasElement,
  { reducedMotion }: { reducedMotion: boolean },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x05070d, 0.085);
  scene.fog = fog;
  scene.background = fog.color;
  const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 40);
  camera.position.set(0, EYE_LEVEL, 0);

  /** dispose에서 한꺼번에 비운다. */
  const disposables: { dispose(): void }[] = [renderer];
  const texture = (image: HTMLCanvasElement, repeatX = 1, repeatY = 1) => {
    const map = new THREE.CanvasTexture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    if (repeatX !== 1 || repeatY !== 1) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(repeatX, repeatY);
    }
    disposables.push(map);
    return map;
  };
  const plane = (
    width: number,
    height: number,
    material: THREE.Material,
  ) => {
    const geometry = new THREE.PlaneGeometry(width, height);
    disposables.push(geometry, material);
    return new THREE.Mesh(geometry, material);
  };

  // 복도
  const length = SECTION * SECTIONS;
  const middle = 1.6 - length / 2;
  const floor = plane(
    WIDTH,
    length,
    new THREE.MeshStandardMaterial({
      map: texture(paintFloor(), 2, length / 1.6),
      roughness: 0.42,
      metalness: 0.05,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = middle;
  floor.receiveShadow = true;
  const ceiling = plane(
    WIDTH,
    length,
    new THREE.MeshStandardMaterial({
      map: texture(paintCeiling(), 2, length / 1.6),
      roughness: 1,
    }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, HEIGHT, middle);
  scene.add(floor, ceiling);

  const windowMaterial = new THREE.MeshStandardMaterial({
    map: texture(paintWindowWall()),
    emissiveMap: texture(paintWindowLight()),
    emissive: 0xffffff,
    emissiveIntensity: 0.34,
    roughness: 0.85,
  });
  const beamMaterial = new THREE.MeshBasicMaterial({
    map: texture(paintGlow()),
    color: 0x33466f,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < SECTIONS; i++) {
    const z = -i * SECTION;
    const left = plane(SECTION, HEIGHT, windowMaterial);
    left.rotation.y = Math.PI / 2;
    left.position.set(-WIDTH / 2, HEIGHT / 2, z);
    const right = plane(
      SECTION,
      HEIGHT,
      new THREE.MeshStandardMaterial({
        map: texture(paintDoorWall(`2-${i + 1}`)),
        roughness: 0.85,
      }),
    );
    right.rotation.y = -Math.PI / 2;
    right.position.set(WIDTH / 2, HEIGHT / 2, z);
    // 창으로 들어와 바닥에 떨어진 달빛
    const beam = plane(2.9, 2.3, beamMaterial);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(-0.35, 0.012, z);
    scene.add(left, right, beam);
  }
  const end = plane(
    WIDTH,
    HEIGHT,
    new THREE.MeshStandardMaterial({
      map: texture(paintEndWall(false)),
      emissiveMap: texture(paintEndWall(true)),
      emissive: 0xffffff,
      emissiveIntensity: 1.6,
      roughness: 0.9,
    }),
  );
  end.position.set(0, HEIGHT / 2, 1.6 - length);
  scene.add(end);

  // 빛
  const ambient = new THREE.HemisphereLight(0x53658f, 0x120f12, 0.55);
  const torch = new THREE.SpotLight(0xffecc8, 20, 24, 0.34, 1, 1.35);
  torch.position.set(0.28, EYE_LEVEL - 0.3, 0.25);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.3;
  torch.shadow.bias = -0.002;
  torch.target.position.set(0, 1.25, -8);
  // 손전등에서 새어 나와 가까운 바닥과 벽을 비추는 빛
  const spill = new THREE.PointLight(0xffe2b8, 1.1, 6, 1.4);
  spill.position.set(0.3, 1.1, -1.2);
  const lamp = new THREE.PointLight(0xbfd2ff, 0, 7, 1.6);
  const alarm = new THREE.PointLight(0xff1d12, 0, 24, 1.1);
  alarm.position.set(0, HEIGHT - 0.25, -3.5);
  scene.add(ambient, torch, torch.target, lamp, alarm, spill);

  // 귀신
  const ghost = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    map: texture(paintBody()),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.95,
  });
  const body = plane(1, 2, bodyMaterial);
  body.position.y = 0.92;
  body.castShadow = true;

  const faces: Record<Expression, THREE.Texture> = {
    open: texture(paintFace("open")),
    drooping: texture(paintFace("drooping")),
    closed: texture(paintFace("closed")),
    scream: texture(paintFace("scream")),
  };
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: faces.open,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.8,
  });
  const head = new THREE.Group();
  head.position.y = 1.62;
  // 그림에서 얼굴은 위쪽 640칸이고 그 아래는 긴 머리카락이다.
  const face = plane(0.336, 0.672, faceMaterial);
  face.position.set(0, -0.126, 0.05);
  face.renderOrder = 2;
  const glowMaterial = new THREE.SpriteMaterial({
    map: texture(paintGlow()),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  disposables.push(glowMaterial);
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Sprite(glowMaterial);
    eye.position.set(side * 0.0433, 0.0276, 0.07);
    eye.renderOrder = 3;
    return eye;
  });
  head.add(face, ...eyes);
  ghost.add(body, head);
  scene.add(ghost);

  // 손전등 빛에 떠다니는 먼지
  const random = seededRandom(9);
  const dustCount = 140;
  const dust = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dust[i * 3] = (random() - 0.5) * 2.4;
    dust[i * 3 + 1] = random() * 2.4;
    dust[i * 3 + 2] = -0.6 - random() * 6;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dustMaterial = new THREE.PointsMaterial({
    map: texture(paintGlow()),
    color: 0x9a917c,
    size: 0.022,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(dustGeometry, dustMaterial);
  scene.add(new THREE.Points(dustGeometry, dustMaterial));

  let time = 0;
  let z = ghostZ(MAX_DISTANCE);
  let lastDistance = MAX_DISTANCE;
  let tilt = 0.06;
  let jolt = 0;
  let red = 0;
  let caughtFor = 0;
  let openness = 1;

  const ease = (from: number, to: number, dt: number, speed: number) =>
    from + (to - from) * (1 - Math.exp((-dt / 1000) * speed));

  return {
    resize(width: number, height: number) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // 세로 화면에서도 귀신이 비슷한 크기로 보이게 한다.
      camera.fov = width < height ? 54 : 46;
      camera.updateProjectionMatrix();
    },

    render(dt: number, state: GameState) {
      time += dt / 1000;
      const { phase, distance, ghostEyes } = state;
      const caught = phase === "caught";
      const hiding = phase === "hide";
      const danger = phase === "warning" || hiding;

      if (distance !== lastDistance) {
        if (distance < lastDistance) jolt = 1;
        lastDistance = distance;
        // 다가올 때마다 고개를 다르게 꺾는다.
        tilt = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.3);
      }
      jolt = ease(jolt, 0, dt, 5);
      red = ease(red, danger ? 1 : 0, dt, 6);

      // 눈을 감은 사이에 움직인 것처럼, 걷는 모습 없이 자리만 바뀐다.
      caughtFor = caught ? caughtFor + dt : 0;
      if (caught) {
        z = -0.92 + Math.min(1, caughtFor / 260) * 0.36;
      } else {
        z = hiding ? PEEK_Z : ghostZ(Math.max(1, distance));
      }
      const close = z > -1.4;
      const sway = reducedMotion ? 0 : Math.sin(time * 0.9) * 0.012;
      const shake =
        caught && !reducedMotion && caughtFor < 1300
          ? Math.sin(time * 61) * 0.012
          : 0;
      ghost.position.set(sway + shake, close ? -0.11 : 0, z);
      ghost.rotation.z = sway * 0.5;
      head.rotation.z = close ? tilt * 0.4 : tilt + sway;
      head.scale.setScalar(caught ? 1.12 : 1);

      const expression: Expression = caught
        ? "scream"
        : hiding
          ? "open"
          : ghostEyes;
      faceMaterial.map = faces[expression];
      openness = ease(
        openness,
        expression === "closed" ? 0 : expression === "drooping" ? 0.3 : 1,
        dt,
        26,
      );
      // 멀수록 눈빛을 키워 떴는지 감았는지 알아볼 수 있게 한다.
      const size = close ? 0.055 : 0.06 + Math.abs(z) * 0.017;
      eyes.forEach((eye) => eye.scale.set(size, size * (0.25 + openness * 0.75), 1));
      glowMaterial.opacity = openness * (close ? 0.32 : 0.9);
      glowMaterial.color.setRGB(1, 1 - red * 0.55, 1 - red * 0.6);

      // 등은 천천히 어두워졌다 밝아진다. 빠르게 깜빡이지 않는다.
      const flicker = reducedMotion
        ? 1
        : 0.75 + 0.25 * Math.sin(time * 1.7) * Math.sin(time * 0.61 + 1);
      lamp.position.set(0.2, 2.5, z + 0.7);
      lamp.intensity = (1 - red) * (close ? 0.4 : 2.1) * flicker;
      const steady = (1 - red * 0.72) * (1 - jolt * 0.75);
      // 가까워져도 하얗게 타지 않도록 거리에 맞춰 빛을 줄인다.
      torch.intensity = close ? 1.5 : 1.5 + Math.abs(z) ** 1.4 * 1.35 * steady;
      torch.angle = close ? 0.62 : 0.34;
      torch.position.set(close ? 0.1 : 0.28, EYE_LEVEL - (close ? 0.12 : 0.3), 0.25);
      torch.target.position.set(0, close ? 1.5 : 1.3, Math.min(z, -1));
      spill.intensity = close ? 0.25 : 1.1 * steady;
      ambient.intensity = 0.55 * (1 - red * 0.6);
      alarm.intensity = red * (reducedMotion ? 6 : 5.4 + Math.sin(time * 4.2) * 2.4);
      windowMaterial.emissiveIntensity = 0.34 * (1 - red * 0.75);
      fog.color.setRGB(0.02 + red * 0.05, 0.027 * (1 - red * 0.8), 0.05 * (1 - red * 0.8));

      const breath = reducedMotion ? 0 : Math.sin(time * 1.3);
      const kick = reducedMotion ? 0 : jolt;
      camera.position.set(
        breath * 0.006,
        EYE_LEVEL + breath * 0.008 + kick * 0.03,
        kick * 0.12,
      );
      camera.lookAt(sway * 0.4, close ? 1.5 : 1.36, -6);
      camera.rotation.z += kick * 0.03;

      if (!reducedMotion) {
        for (let i = 0; i < dustCount; i++) {
          dust[i * 3] += Math.sin(time * 0.4 + i) * 0.0004;
          dust[i * 3 + 1] = (dust[i * 3 + 1] + dt * 0.00002) % 2.4;
        }
        dustGeometry.attributes.position.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },

    dispose() {
      renderer.setAnimationLoop(null);
      disposables.forEach((item) => item.dispose());
      renderer.forceContextLoss();
    },
  };
}
