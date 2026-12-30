import * as THREE from "three";

/**
 * 감시 로봇 '오르빗'. 천장 레일에 매달린 꽃봉오리 모양으로, 쉴 때는 장갑판을 닫고
 * 고개를 숙이며 감시할 때는 활짝 펼친다. 색을 구분하지 못해도 모양으로 상태를 안다.
 */
const PETALS = 6;

export interface RobotPose {
  /** 0이면 닫힌 봉오리, 1이면 활짝 펼친 상태. */
  open: number;
  /** 0이면 등을 돌리고 1이면 나를 본다. */
  facing: number;
  /** 눈의 밝기. */
  glow: number;
  color: THREE.Color;
  /** 고개를 좌우로 훑는 각도. */
  sweep: number;
  time: number;
}

export function createRobot(
  glowTexture: THREE.Texture,
  track: <T extends { dispose(): void }>(item: T) => T,
) {
  const shell = track(
    new THREE.MeshStandardMaterial({ color: 0xaebac6, metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide }),
  );
  const dark = track(
    new THREE.MeshStandardMaterial({ color: 0x1a212b, metalness: 0.85, roughness: 0.42 }),
  );
  const joint = track(
    new THREE.MeshStandardMaterial({ color: 0x59656f, metalness: 0.95, roughness: 0.28 }),
  );
  const light = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const glass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x05080c,
      metalness: 0.1,
      roughness: 0.06,
      clearcoat: 1,
    }),
  );
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) =>
    new THREE.Mesh(track(geometry), material);

  const root = new THREE.Group();

  // 레일을 타는 받침과 접히는 팔
  const trolley = mesh(new THREE.BoxGeometry(0.62, 0.14, 0.9), dark);
  trolley.position.y = -0.09;
  root.add(trolley);
  for (const z of [-0.3, 0.3]) {
    for (const x of [-0.27, 0.27]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 18), joint);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0, z);
      root.add(wheel);
    }
  }
  const collar = mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 24), joint);
  collar.position.y = -0.2;
  root.add(collar);

  const upper = new THREE.Group();
  upper.position.y = -0.24;
  const upperRod = mesh(new THREE.CapsuleGeometry(0.058, 0.42, 6, 14), dark);
  upperRod.position.y = -0.25;
  const piston = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 10), joint);
  piston.position.set(0.1, -0.24, 0);
  upper.add(upperRod, piston);
  const lower = new THREE.Group();
  lower.position.y = -0.5;
  const elbow = mesh(new THREE.SphereGeometry(0.095, 20, 14), joint);
  const lowerRod = mesh(new THREE.CapsuleGeometry(0.05, 0.3, 6, 14), dark);
  lowerRod.position.y = -0.19;
  lower.add(elbow, lowerRod);
  upper.add(lower);
  root.add(upper);

  // 머리
  const neck = new THREE.Group();
  neck.position.y = -0.42;
  lower.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  const core = mesh(new THREE.SphereGeometry(0.3, 36, 24), dark);
  const socket = mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.14, 36), joint);
  socket.rotation.x = Math.PI / 2;
  socket.position.z = 0.24;
  const lens = mesh(new THREE.SphereGeometry(0.19, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2.4), glass);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.24;
  lens.scale.y = 0.6;
  const iris = mesh(new THREE.TorusGeometry(0.135, 0.02, 12, 48), light);
  iris.position.z = 0.335;
  const pupil = mesh(new THREE.CircleGeometry(0.055, 28), light);
  pupil.position.z = 0.362;
  // 좌우 비대칭인 작은 보조 눈
  const sensors = [
    [-0.2, 0.2, 0.028],
    [-0.12, 0.27, 0.018],
    [0.23, -0.16, 0.022],
  ].map(([x, y, size]) => {
    const dot = mesh(new THREE.SphereGeometry(size, 14, 10), light);
    dot.position.set(x, y, 0.2);
    return dot;
  });
  head.add(core, socket, lens, iris, pupil, ...sensors);

  // 꽃잎처럼 여닫는 장갑판
  const outline = new THREE.Shape();
  outline.moveTo(-0.12, 0);
  outline.quadraticCurveTo(-0.23, 0.24, -0.12, 0.46);
  outline.lineTo(0, 0.6);
  outline.lineTo(0.12, 0.46);
  outline.quadraticCurveTo(0.23, 0.24, 0.12, 0);
  outline.closePath();
  const petalGeometry = track(
    new THREE.ExtrudeGeometry(outline, {
      depth: 0.022,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.01,
      bevelSegments: 2,
      curveSegments: 14,
    }),
  );
  // 평평한 판을 안쪽으로 오므린다.
  const positions = petalGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    positions.setZ(i, positions.getZ(i) - y * y * 0.62 - x * x * 1.4);
  }
  petalGeometry.computeVertexNormals();
  const seamGeometry = track(new THREE.BoxGeometry(0.014, 0.3, 0.01));
  const petals = Array.from({ length: PETALS }, (_, index) => {
    const arm = new THREE.Group();
    arm.rotation.z = (index / PETALS) * Math.PI * 2;
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.27, 0.02);
    const plate = new THREE.Mesh(petalGeometry, shell);
    const seam = new THREE.Mesh(seamGeometry, light);
    seam.position.set(0, 0.24, 0.012);
    seam.rotation.x = -0.28;
    const knuckle = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), joint);
    knuckle.rotation.z = Math.PI / 2;
    hinge.add(plate, seam, knuckle);
    arm.add(hinge);
    head.add(arm);
    return hinge;
  });

  const halo = mesh(new THREE.TorusGeometry(0.47, 0.012, 8, 72), light);
  halo.position.z = -0.12;
  head.add(halo);

  const glow = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  glow.position.z = 0.42;
  head.add(glow);

  return {
    root,
    head,
    update({ open, facing, glow: brightness, color, sweep, time }: RobotPose) {
      upper.rotation.x = 0.55 - facing * 0.4;
      lower.rotation.x = -1.05 + facing * 0.75;
      // 팔이 움직여도 머리는 수평을 지키다가, 쉴 때는 아래를 본다.
      neck.rotation.x = -(upper.rotation.x + lower.rotation.x) + (1 - facing) * 0.75;
      head.rotation.y = (1 - facing) * 2.35 + sweep;
      head.rotation.z = Math.sin(time * 0.5) * 0.05 * (1 - open);
      petals.forEach((hinge, index) => {
        // 앞으로 오므렸다가 바깥으로 젖힌다. 하나씩 살짝 늦게 움직인다.
        const lag = Math.min(1, Math.max(0, open * 1.35 - (index / PETALS) * 0.35));
        hinge.rotation.x = 1.62 - lag * 1.95;
      });
      halo.rotation.z = time * (0.3 + open * 1.4);
      halo.scale.setScalar(0.72 + open * 0.75);
      light.color.copy(color).multiplyScalar(0.25 + brightness * 1.6);
      pupil.scale.setScalar(1.3 - open * 0.5);
      (glow.material as THREE.SpriteMaterial).color.copy(color);
      (glow.material as THREE.SpriteMaterial).opacity = brightness * open * 0.75;
      glow.scale.setScalar(0.7 + open * 1.1);
    },
  };
}
