import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { seededRandom } from "../sequence-memory/sky";
import type { GameState } from "./controller";
import { createRobot } from "./robot";
import {
  paintBeam,
  paintFloor,
  paintGate,
  paintGlow,
  paintLab,
  paintPanelHeight,
  paintPanels,
  paintPath,
  paintSign,
} from "./textures";

/**
 * 자동화 연구 시설의 복도. React를 모르며 게임 상태를 받아 한 장면씩 그린다.
 * 복도 조각 몇 개를 앞으로 옮겨 가며 되풀이해 쓰므로 아무리 멀리 가도 무거워지지 않는다.
 * 빛은 1초에 세 번 넘게 번쩍이지 않고, 움직임을 줄인 설정에서는 흔들지 않는다.
 */
const MODULE = 5;
const MODULES = 9;
const EYE = 1.55;
const ROBOT_AHEAD = 4.7;
/** 구역 끝에 닿았을 때 문까지 남는 거리. */
const GATE_GAP = 5;

/** 복도 단면. 바닥 왼쪽에서 시계 방향으로 돈다. */
const PROFILE: [number, number][] = [
  [-1.55, 0],
  [-2.15, 0.62],
  [-2.15, 2.5],
  [-1.5, 3.15],
  [1.5, 3.15],
  [2.15, 2.5],
  [2.15, 0.62],
  [1.55, 0],
];

const COLORS = {
  move: 0x42f5a7,
  warning: 0xffd166,
  freeze: 0xff405e,
  mission: 0x52b8ff,
  calm: 0x7fa6c4,
  off: 0x0a0f16,
};

export type Quality = 0 | 1 | 2;

function look(state: GameState): { color: number; open: number; facing: number; glow: number } {
  switch (state.phase) {
    case "MOVE":
      return { color: COLORS.move, open: 0, facing: 0, glow: 0.35 };
    case "WARNING":
      return { color: COLORS.warning, open: 0.5, facing: 0.85, glow: 0.8 };
    case "FREEZE":
      return { color: COLORS.freeze, open: 1, facing: 1, glow: 1 };
    case "MISSION":
      return { color: COLORS.mission, open: 0.75, facing: 1, glow: 0.9 };
    case "BLACKOUT":
      return state.scan === "on"
        ? { color: COLORS.freeze, open: 1, facing: 1, glow: 1 }
        : state.scan === "cue"
          ? { color: COLORS.warning, open: 0.45, facing: 0.8, glow: 0.7 }
          : { color: COLORS.off, open: 0, facing: 0.1, glow: 0 };
    case "GAME_OVER":
      return { color: COLORS.freeze, open: 1, facing: 1, glow: 1 };
    case "CLEAR":
      return { color: COLORS.move, open: 0, facing: 0, glow: 0.3 };
    default:
      return { color: COLORS.calm, open: 0.12, facing: 0.75, glow: 0.4 };
  }
}

export type FacilityScene = ReturnType<typeof createFacilityScene>;

export function createFacilityScene(
  canvas: HTMLCanvasElement,
  { reducedMotion, quality: initialQuality }: { reducedMotion: boolean; quality: Quality },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: initialQuality > 0,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  /** dispose에서 한꺼번에 비운다. */
  const disposables: { dispose(): void }[] = [renderer];
  const track = <T extends { dispose(): void }>(item: T) => {
    disposables.push(item);
    return item;
  };
  const texture = (image: HTMLCanvasElement, repeatX = 1, repeatY = 1, color = true) => {
    const map = track(new THREE.CanvasTexture(image));
    if (color) map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    return map;
  };
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) =>
    new THREE.Mesh(track(geometry), track(material));

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x090d14, 0.062);
  scene.fog = fog;
  scene.background = fog.color;
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 60);

  // 금속에 비칠 주변 풍경. 긴 형광등 몇 개만 있는 작은 방을 찍어 쓴다.
  {
    const room = new THREE.Scene();
    room.background = new THREE.Color(0x05080c);
    const parts: { dispose(): void }[] = [];
    for (const [x, y, z, w, h, color] of [
      [0, 4, -2, 1.2, 7, 0x9fc4e6],
      [-4, 1.5, 0, 0.5, 6, 0x35506b],
      [4, 1.5, -1, 0.5, 6, 0x35506b],
      [0, 0, -6, 4, 0.4, 0x86a6c4],
    ]) {
      const geometry = new THREE.BoxGeometry(w, 0.2, h);
      const material = new THREE.MeshBasicMaterial({ color });
      material.color.multiplyScalar(3);
      const lamp = new THREE.Mesh(geometry, material);
      lamp.position.set(x, y, z);
      room.add(lamp);
      parts.push(geometry, material);
    }
    const generator = new THREE.PMREMGenerator(renderer);
    scene.environment = track(generator.fromScene(room, 0.05)).texture;
    scene.environmentIntensity = 0.65;
    generator.dispose();
    parts.forEach((part) => part.dispose());
  }

  const glowTexture = texture(paintGlow());

  // 재료. 복도 조각이 모두 함께 쓴다.
  const wallMaterial = track(
    new THREE.MeshStandardMaterial({
      map: texture(paintPanels()),
      bumpMap: texture(paintPanelHeight(), 1, 1, false),
      bumpScale: 3,
      metalness: 0.55,
      roughness: 0.52,
      side: THREE.BackSide,
    }),
  );
  const floorMaterial = track(
    new THREE.MeshStandardMaterial({
      map: texture(paintFloor(), 2, 3),
      metalness: 0.6,
      roughness: 0.34,
    }),
  );
  const steel = track(
    new THREE.MeshStandardMaterial({ color: 0x2b3643, metalness: 0.85, roughness: 0.4 }),
  );
  const pipeMaterial = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4a3c, metalness: 0.7, roughness: 0.5 }),
  );
  /** 상태를 알리는 조명. 색 하나를 바꾸면 시설 전체가 바뀐다. */
  const statusMaterial = track(new THREE.MeshBasicMaterial({ color: COLORS.calm }));
  const pathTexture = texture(paintPath(), 1, 3);
  const pathMaterial = track(
    new THREE.MeshBasicMaterial({
      map: pathTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.4,
    }),
  );

  // 벽: 단면을 앞뒤로 이어 붙인 통
  const wallGeometry = track(new THREE.BufferGeometry());
  {
    const position: number[] = [];
    const uv: number[] = [];
    let along = 0;
    for (let i = 0; i < PROFILE.length - 1; i++) {
      const [ax, ay] = PROFILE[i];
      const [bx, by] = PROFILE[i + 1];
      const size = Math.hypot(bx - ax, by - ay) / 2.4;
      const corners = [
        [ax, ay, 0, 0, along],
        [bx, by, 0, 0, along + size],
        [bx, by, -MODULE, MODULE / 2.5, along + size],
        [ax, ay, -MODULE, MODULE / 2.5, along],
      ];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z, u, v] = corners[k];
        position.push(x, y, z);
        uv.push(u, v);
      }
      along += size;
    }
    wallGeometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    wallGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    wallGeometry.computeVertexNormals();
  }

  const ring = new THREE.Shape(
    PROFILE.map(([x, y]) => new THREE.Vector2(x * 1.06, y === 0 ? -0.06 : y * 1.03)),
  );
  ring.holes.push(
    new THREE.Path(
      PROFILE.map(([x, y]) => new THREE.Vector2(x * 0.9, y === 0 ? 0.02 : 0.02 + y * 0.945)),
    ),
  );
  const ribGeometry = track(
    new THREE.ExtrudeGeometry(ring, {
      depth: 0.3,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
    }),
  );
  const floorGeometry = track(new THREE.PlaneGeometry(3.1, MODULE));
  const pathGeometry = track(new THREE.PlaneGeometry(0.72, MODULE));
  const stripGeometry = track(new THREE.BoxGeometry(0.03, 1.5, 0.07));
  const lampGeometry = track(new THREE.BoxGeometry(0.62, 0.035, 0.12));
  const railGeometry = track(new THREE.BoxGeometry(0.1, 0.1, MODULE));
  const pipeGeometry = track(new THREE.CylinderGeometry(0.075, 0.075, MODULE, 14));
  const thinPipeGeometry = track(new THREE.CylinderGeometry(0.035, 0.035, MODULE, 10));
  const signGeometry = track(new THREE.PlaneGeometry(0.96, 0.3));
  const labGeometry = track(new THREE.PlaneGeometry(2.7, 1.15));
  const doorFrameGeometry = track(new THREE.BoxGeometry(0.06, 1.36, 2.95));
  const camBodyGeometry = track(new THREE.BoxGeometry(0.13, 0.12, 0.3));
  const camLensGeometry = track(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 18));
  const ledGeometry = track(new THREE.SphereGeometry(0.018, 8, 6));

  const labs = [3, 8, 14].map((seed) =>
    track(new THREE.MeshBasicMaterial({ map: texture(paintLab(seed)) })),
  );
  const signs = [
    ["A-07", "움직임 감지 구역"],
    ["C-12", "무인 운영"],
    ["B-03", "정지선 준수"],
    ["D-21", "비상구 방향"],
  ].map(([code, text]) =>
    track(new THREE.MeshStandardMaterial({ map: texture(paintSign(code, text)), roughness: 0.6 })),
  );

  const modules = Array.from({ length: MODULES }, () => {
    const group = new THREE.Group();
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -MODULE / 2;
    const path = new THREE.Mesh(pathGeometry, pathMaterial);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.008, -MODULE / 2);
    const rib = new THREE.Mesh(ribGeometry, steel);
    rib.position.z = -0.15;
    group.add(new THREE.Mesh(wallGeometry, wallMaterial), floor, path, rib);
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(stripGeometry, statusMaterial);
      strip.position.set(side * 1.915, 1.56, 0);
      const pipe = new THREE.Mesh(pipeGeometry, side < 0 ? pipeMaterial : steel);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(side * 1.5, 2.78, -MODULE / 2);
      const thin = new THREE.Mesh(thinPipeGeometry, steel);
      thin.rotation.x = Math.PI / 2;
      thin.position.set(side * 1.66, 2.56, -MODULE / 2);
      group.add(strip, pipe, thin);
    }
    const lamp = new THREE.Mesh(lampGeometry, statusMaterial);
    lamp.position.set(0, 2.955, 0.04);
    const rail = new THREE.Mesh(railGeometry, steel);
    rail.position.set(0, 3.07, -MODULE / 2);

    const lab = new THREE.Group();
    const window = new THREE.Mesh(labGeometry, labs[0]);
    const frame = new THREE.Mesh(doorFrameGeometry, steel);
    window.position.x = 0.035;
    window.rotation.y = Math.PI / 2;
    lab.add(frame, window);
    const sign = new THREE.Mesh(signGeometry, signs[0]);
    const cam = new THREE.Group();
    const camLens = new THREE.Mesh(camLensGeometry, steel);
    camLens.rotation.x = Math.PI / 2;
    camLens.position.z = 0.17;
    const led = new THREE.Mesh(ledGeometry, statusMaterial);
    led.position.set(0.04, 0.045, 0.155);
    cam.add(new THREE.Mesh(camBodyGeometry, steel), camLens, led);
    group.add(lamp, rail, lab, sign, cam);
    scene.add(group);
    return { group, lab, window, sign, cam, index: -1 };
  });

  /** 조각마다 번호로 정해진 난수를 써서, 같은 자리는 언제 봐도 같은 모습이다. */
  const furnish = (item: (typeof modules)[number], index: number) => {
    const random = seededRandom(index * 97 + 13);
    item.index = index;
    item.group.position.z = -index * MODULE;
    const side = random() < 0.5 ? -1 : 1;
    item.lab.visible = random() < 0.6;
    item.lab.position.set(side * 2.13, 1.62, -MODULE / 2);
    item.lab.rotation.y = side < 0 ? 0 : Math.PI;
    item.window.material = labs[Math.floor(random() * labs.length)];
    item.sign.visible = random() < 0.65;
    item.sign.material = signs[Math.floor(random() * signs.length)];
    item.sign.position.set(-side * 2.12, 1.9, -1.4 - random() * 2);
    item.sign.rotation.y = (side * -1 < 0 ? 1 : -1) * (Math.PI / 2);
    item.cam.visible = random() < 0.7;
    item.cam.position.set(-side * 1.72, 2.36, -0.5);
  };

  // 구역 끝의 문
  const gate = new THREE.Group();
  const gateTexture = paintGate();
  const doors = [-1, 1].map((side) => {
    const door = mesh(
      new THREE.BoxGeometry(2.15, 3.3, 0.24),
      new THREE.MeshStandardMaterial({ map: texture(gateTexture), metalness: 0.5, roughness: 0.45 }),
    );
    // 두 문의 줄무늬가 가운데에서 만나도록 오른쪽 문은 뒤집어 단다.
    if (side > 0) door.rotation.y = Math.PI;
    gate.add(door);
    return { door, side };
  });
  const exitMaterial = new THREE.MeshBasicMaterial({ color: 0x9fdcc6, fog: false });
  const exit = mesh(new THREE.PlaneGeometry(4.4, 3.4), exitMaterial);
  exit.position.set(0, 1.6, -6);
  exit.visible = false;
  const beacon = mesh(new THREE.BoxGeometry(1.5, 0.08, 0.06), new THREE.MeshBasicMaterial({ color: COLORS.move }));
  beacon.position.set(0, 2.86, 0.2);
  const gateLight = new THREE.PointLight(0xd8f5ff, 16, 7, 1.3);
  gateLight.position.set(0, 2.5, 2);
  gate.add(exit, beacon, gateLight);
  scene.add(gate);

  // 로봇과 그 빛
  const robot = createRobot(glowTexture, track);
  scene.add(robot.root);
  const beamMaterial = track(
    new THREE.MeshBasicMaterial({
      map: texture(paintBeam()),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beam = mesh(new THREE.CylinderGeometry(0.12, 1.9, 5.4, 40, 1, true), beamMaterial);
  beam.geometry.translate(0, -3.3, 0);
  scene.add(beam);

  // 훑고 지나가는 레이저
  const laserMaterial = track(
    new THREE.MeshBasicMaterial({
      color: COLORS.freeze,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const laserGeometry = track(new THREE.CylinderGeometry(0.008, 0.008, 4.2, 6));
  const laserGlow = track(new THREE.PlaneGeometry(4.2, 0.16));
  const laserGlowMaterial = track(
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: COLORS.freeze,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  const lasers = Array.from({ length: 5 }, () => {
    const laser = new THREE.Group();
    const line = new THREE.Mesh(laserGeometry, laserMaterial);
    line.rotation.z = Math.PI / 2;
    laser.add(line, new THREE.Mesh(laserGlow, laserGlowMaterial));
    scene.add(laser);
    return laser;
  });

  // 빛
  const ambient = new THREE.HemisphereLight(0x7d9cc0, 0x141a22, 0.5);
  const status = new THREE.PointLight(COLORS.calm, 6, 9, 1.5);
  const far = new THREE.PointLight(COLORS.calm, 9, 13, 1.4);
  const eye = new THREE.SpotLight(COLORS.calm, 0, 14, 0.5, 0.7, 1.2);
  const key = new THREE.PointLight(0xbfd8f2, 3, 6, 1.6);
  scene.add(ambient, status, far, eye, eye.target, key);

  // 공기 중의 먼지
  const random = seededRandom(31);
  const DUST = 160;
  const dust = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dust[i * 3] = (random() - 0.5) * 3.6;
    dust[i * 3 + 1] = random() * 3;
    dust[i * 3 + 2] = -random() * 9;
  }
  const dustGeometry = track(new THREE.BufferGeometry());
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dustMaterial = track(
    new THREE.PointsMaterial({
      map: glowTexture,
      size: 0.028,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const motes = new THREE.Points(dustGeometry, dustMaterial);
  motes.frustumCulled = false;
  scene.add(motes);

  let quality = initialQuality;
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let width = 1;
  let height = 1;

  const configure = () => {
    const limit = quality === 2 ? 1.75 : quality === 1 ? 1.25 : 0.8;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, limit));
    renderer.setSize(width, height, false);
    motes.visible = quality > 0;
    if (quality === 2 && !composer) {
      composer = new EffectComposer(
        renderer,
        new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
      );
      bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.82);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } else if (quality < 2 && composer) {
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
      composer = null;
    }
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(width, height);
  };

  // 느린 기기에서는 품질을 한 단계씩 낮춘다. 다시 올리지 않아 화면이 오락가락하지 않는다.
  let slowFor = 0;
  let measured = 0;
  const adapt = (dt: number) => {
    measured += 1;
    // 첫 장면은 재료를 준비하느라 늘 느리다.
    if (measured < 40 || quality === 0) return;
    slowFor = dt > 24 ? slowFor + dt : Math.max(0, slowFor - dt * 1.5);
    if (slowFor < 1200) return;
    quality = (quality - 1) as Quality;
    slowFor = 0;
    measured = 0;
    configure();
  };

  let time = 0;
  /** 이 구역이 시작한 자리. 구역이 바뀌어도 복도는 끊기지 않는다. */
  let origin = 0;
  let sector = 1;
  let lastPosition = 0;
  let travel = 0;
  let clearFor = 0;
  let overFor = 0;
  let bob = 0;
  let power = 1;
  let opening = 0;
  const tint = new THREE.Color(COLORS.calm);
  const goal = new THREE.Color();
  const pose = { open: 0.1, facing: 0.7, glow: 0.4 };
  const headPosition = new THREE.Vector3();

  const ease = (from: number, to: number, dt: number, speed: number) =>
    from + (to - from) * (1 - Math.exp((-dt / 1000) * speed));

  return {
    get quality() {
      return quality;
    },
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      camera.aspect = width / height;
      // 세로 화면에서도 로봇과 벽이 함께 보이게 넓게 잡는다.
      camera.fov = width < height ? 74 : 58;
      camera.updateProjectionMatrix();
      configure();
    },

    render(dt: number, state: GameState) {
      adapt(dt);
      time += dt / 1000;
      const { phase } = state;
      const over = phase === "GAME_OVER" || (phase === "RESULT" && state.outcome !== "left");
      const cleared = phase === "CLEAR";

      // 구역이 바뀌거나 다시 시작하면 지금 서 있는 자리에서 이어 간다.
      if (state.sector !== sector || state.position < lastPosition - 0.5) {
        origin = travel - state.position;
        sector = state.sector;
      }
      lastPosition = state.position;
      clearFor = cleared ? clearFor + dt : 0;
      overFor = over ? overFor + dt : 0;
      const walk = Math.min(1, Math.max(0, clearFor - 1300) / 3400);
      travel = origin + state.position + walk * walk * (3 - 2 * walk) * (GATE_GAP + 3.5);

      const endless = state.difficulty === "endless";
      const gateAt = origin + state.sectorLength + GATE_GAP;
      gate.visible = !endless && phase !== "IDLE";
      gate.position.z = -gateAt;
      opening = cleared ? ease(opening, 1, dt, 2.2) : 0;
      doors.forEach(({ door, side }) => door.position.set(side * (1.075 + opening * 1.95), 1.6, 0));
      exit.visible = cleared;
      gateLight.intensity = 16 * power;

      const first = Math.floor(travel / MODULE) - 1;
      for (let i = 0; i < MODULES; i++) {
        const index = first + i;
        const item = modules[((index % MODULES) + MODULES) % MODULES];
        if (item.index !== index) furnish(item, index);
        item.group.visible = !gate.visible || index * MODULE < gateAt + (cleared ? 9 : 0);
        // 보안 카메라는 천천히 두리번거리다가 감시할 때 일제히 나를 본다.
        const watching = pose.facing > 0.6 && phase !== "BLACKOUT";
        const turn = Math.sin(time * 0.7 + index * 2.1) * 0.7;
        const aim = Math.atan2(-item.cam.position.x, travel * -1 - item.group.position.z + 0.5);
        const wanted = reducedMotion ? aim : watching ? aim : turn;
        item.cam.rotation.y = ease(item.cam.rotation.y, wanted, dt, 5);
        item.cam.rotation.x = 0.28;
      }

      const next = look(state);
      const dark = phase === "BLACKOUT";
      goal.setHex(next.color);
      tint.lerp(goal, 1 - Math.exp((-dt / 1000) * 9));
      pose.open = ease(pose.open, next.open, dt, 7);
      pose.facing = ease(pose.facing, next.facing, dt, 7);
      pose.glow = ease(pose.glow, next.glow, dt, 8);
      power = ease(power, dark ? 0.09 : 1, dt, dark ? 9 : 3);

      const pulse = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(time * 5);
      const alert = phase === "WARNING" || phase === "FREEZE" ? pulse : 1;
      statusMaterial.color.copy(tint).multiplyScalar(1.5 * alert * Math.max(power, dark && state.scan !== "off" ? 0.25 : 0));
      pathMaterial.color.copy(tint);
      if (dark && state.scan === "off") pathMaterial.color.setHex(COLORS.calm);
      pathMaterial.opacity = dark ? 0.1 : (phase === "MOVE" ? 0.75 : 0.28) * power;
      if (phase === "MOVE" && !reducedMotion) {
        pathTexture.offset.y = -((time * 0.9) % 1);
      }
      labs.forEach((lab) => lab.color.setScalar(0.15 + power * 0.95));

      // 로봇은 늘 조금 앞에서 레일을 타고 물러난다. 문 앞에서는 멈춘다.
      const shake = reducedMotion ? 0 : 1;
      const ahead = Math.min(ROBOT_AHEAD, gate.visible ? gateAt - travel - 1 : ROBOT_AHEAD);
      const lunge = over ? Math.min(1, overFor / 420) : 0;
      const robotZ = -(travel + ahead * (1 - lunge) + 1.35 * lunge);
      robot.root.position.set(0, 3.02 + (cleared ? Math.min(1, clearFor / 900) * 2.6 : 0) - lunge * 0.1, robotZ);
      const sweep = phase === "FREEZE" || state.scan === "on" ? Math.sin(time * 1.15) * 0.34 : 0;
      robot.update({ ...pose, color: tint, sweep: sweep * (1 - lunge), time });
      robot.head.getWorldPosition(headPosition);

      const beamPower = pose.glow * pose.open * (over ? 0.25 : 1);
      beam.visible = beamPower > 0.03;
      beam.position.copy(headPosition);
      beam.rotation.set(-1.32, 0, 0);
      beam.rotation.z = -sweep;
      beamMaterial.color.copy(tint);
      beamMaterial.opacity = beamPower * (over ? 0 : 0.15);
      eye.color.copy(tint);
      eye.intensity = beamPower * 46;
      eye.position.copy(headPosition);
      eye.target.position.set(Math.sin(sweep) * 4, 0.7, robotZ + 5);

      const scanning = phase === "FREEZE" || state.scan === "on";
      laserMaterial.opacity = ease(laserMaterial.opacity, scanning ? 0.95 : 0, dt, 12);
      laserGlowMaterial.opacity = laserMaterial.opacity * 0.5;
      lasers.forEach((laser, index) => {
        laser.visible = laserMaterial.opacity > 0.02;
        const swing = reducedMotion ? 0 : Math.sin(time * (0.7 + index * 0.13) + index * 1.9);
        laser.position.set(0, 0.45 + index * 0.52 + swing * 0.24, -(travel + 1.9 + index * 0.62));
        laser.rotation.z = (index % 2 ? 1 : -1) * 0.09 + swing * 0.05;
      });

      ambient.intensity = 0.12 + power * 0.5 + opening * 1.2;
      status.color.copy(tint);
      status.intensity = 5 * power * alert;
      status.position.set(0, 2.7, -(travel + 1.6));
      far.color.copy(tint);
      far.intensity = 11 * power * alert;
      far.position.set(0, 2.5, -(travel + 9));
      key.intensity = 3 * power;
      key.position.set(0.9, 2.3, robotZ + 1.7);
      scene.environmentIntensity = 0.08 + power * 0.6;
      fog.density = dark ? 0.1 : 0.062;
      fog.color.setRGB(0.006 + tint.r * 0.012 * power, 0.01 + tint.g * 0.012 * power, 0.017 + tint.b * 0.012 * power);

      // 걸음에 맞춰 화면이 살짝 오르내린다.
      const speed = cleared ? (walk > 0 && walk < 1 ? 2.4 : 0) : state.speed;
      bob += (dt / 1000) * speed * 2.6;
      const stride = Math.min(1, speed / 2) * shake;
      const jolt = over && overFor < 900 ? (1 - overFor / 900) * shake : 0;
      camera.position.set(
        Math.sin(bob) * 0.035 * stride + Math.sin(time * 47) * 0.02 * jolt,
        EYE + Math.abs(Math.cos(bob)) * 0.045 * stride + Math.sin(time * 39) * 0.02 * jolt,
        -travel,
      );
      camera.rotation.set(
        over ? 0.03 * lunge : -0.015,
        Math.sin(time * 0.35) * 0.012 * shake,
        Math.sin(bob) * 0.006 * stride,
      );

      if (motes.visible) {
        motes.position.z = -travel;
        for (let i = 0; i < DUST; i++) {
          const z = i * 3 + 2;
          dust[i * 3 + 1] = (dust[i * 3 + 1] + dt * 0.00003) % 3;
          dust[z] += (state.speed * dt) / 1000;
          if (dust[z] > 0) dust[z] -= 9;
        }
        dustGeometry.attributes.position.needsUpdate = true;
        dustMaterial.color.copy(tint);
        dustMaterial.opacity = 0.35 * Math.max(power, 0.1);
      }

      if (bloom) bloom.strength = dark ? 0.75 : 0.5;
      if (composer) composer.render(dt / 1000);
      else renderer.render(scene, camera);
    },

    dispose() {
      composer?.passes.forEach((pass) => pass.dispose());
      composer?.dispose();
      disposables.forEach((item) => item.dispose());
      renderer.forceContextLoss();
    },
  };
}
