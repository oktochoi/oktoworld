import * as THREE from "three";
import type { View } from "../presets";

const FOV = 32;
const MIN_SPAN = 14;
const MAX_SPAN = 3200;

/** 물리 평면을 비스듬히 내려다보는 카메라. 목표 값으로 부드럽게 다가간다. */
export function createViewCamera(reducedMotion: boolean) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60000);
  const now = { x: 0, y: 0, span: 420, tilt: 0.72, turn: 0 };
  const goal = { ...now };
  let width = 1;
  let height = 1;
  /** 위아래 조작판이 가리는 높이. 남은 자리의 가운데에 우주를 놓는다. */
  let cover = { top: 0, bottom: 0 };
  const ray = new THREE.Vector3();
  const spot = new THREE.Vector3();

  const place = () => {
    // span은 화면의 짧은 쪽에 들어올 폭이다.
    const free = height - cover.top - cover.bottom;
    const short = Math.min(free / height, camera.aspect);
    const distance = now.span / (2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2)) / short;
    const flat = Math.sin(now.tilt) * distance;
    camera.position.set(
      now.x + Math.sin(now.turn) * flat,
      now.y - Math.cos(now.turn) * flat,
      Math.cos(now.tilt) * distance,
    );
    camera.up.set(-Math.sin(now.turn) * Math.cos(now.tilt), Math.cos(now.turn) * Math.cos(now.tilt), Math.sin(now.tilt));
    camera.lookAt(now.x, now.y, 0);
    camera.near = Math.max(0.5, distance * 0.02);
    camera.far = distance * 12 + 2000;
    const shift = (cover.bottom - cover.top) / 2;
    if (shift) camera.setViewOffset(width, height, 0, shift, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  const limit = () => {
    goal.span = Math.min(MAX_SPAN, Math.max(MIN_SPAN, goal.span));
    goal.tilt = Math.min(1.2, Math.max(0, goal.tilt));
    goal.x = Math.min(20000, Math.max(-20000, goal.x));
    goal.y = Math.min(20000, Math.max(-20000, goal.y));
  };

  const api = {
    camera,
    now,
    goal,
    resize(w: number, h: number, covered = { top: 0, bottom: 0 }) {
      cover = covered;
      width = w;
      height = h;
      camera.aspect = w / h;
      place();
    },
    /** 1만큼 떨어진 두 점이 거리 1에서 차지하는 화소 수. */
    focal: (pixels = height) => pixels / (2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2)),
    /** 화면의 점(왼쪽 위가 0)을 물리 평면의 좌표로 바꾼다. */
    toWorld(px: number, py: number) {
      ray.set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5).unproject(camera).sub(camera.position);
      const t = ray.z < -1e-6 ? -camera.position.z / ray.z : 1e4;
      return { x: camera.position.x + ray.x * t, y: camera.position.y + ray.y * t };
    },
    toScreen(x: number, y: number) {
      spot.set(x, y, 0);
      const distance = camera.position.distanceTo(spot);
      spot.project(camera);
      return {
        x: ((spot.x + 1) / 2) * width,
        y: ((1 - spot.y) / 2) * height,
        perUnit: api.focal() / distance,
        ahead: spot.z < 1,
      };
    },
    /** 화면에서 이만큼 끌었을 때 바닥이 손을 따라오게 옮긴다. */
    pan(fromX: number, fromY: number, toX: number, toY: number) {
      const a = api.toWorld(fromX, fromY);
      const b = api.toWorld(toX, toY);
      goal.x += a.x - b.x;
      goal.y += a.y - b.y;
      limit();
      now.x = goal.x;
      now.y = goal.y;
      place();
    },
    /** 가리킨 자리를 그대로 두고 가까이 가거나 물러난다. */
    zoom(factor: number, px = width / 2, py = height / 2, instant = false) {
      const before = goal.span;
      goal.span *= factor;
      limit();
      const at = api.toWorld(px, py);
      const k = 1 - goal.span / before;
      goal.x += (at.x - goal.x) * k;
      goal.y += (at.y - goal.y) * k;
      if (instant) api.snap();
    },
    tilt(byTurn: number, byTilt: number) {
      goal.turn += byTurn;
      goal.tilt += byTilt;
      limit();
    },
    look({ x, y, span }: View, instant = false) {
      Object.assign(goal, { x, y, span });
      limit();
      if (instant) api.snap();
    },
    snap() {
      Object.assign(now, goal);
      place();
    },
    update(dt: number) {
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
      now.x += (goal.x - now.x) * k;
      now.y += (goal.y - now.y) * k;
      now.span *= (goal.span / now.span) ** k;
      now.tilt += (goal.tilt - now.tilt) * k;
      now.turn += (goal.turn - now.turn) * k;
      place();
    },
  };
  return api;
}
