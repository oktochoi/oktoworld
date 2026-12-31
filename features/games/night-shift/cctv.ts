import type { Effect, CameraId } from "@/engines/night/anomalies";

import { HEIGHT, WIDTH, type Film } from "./film";
import { FRAGMENT, VERTEX } from "./shader";

export interface Shot {
  camera: CameraId;
  frames: readonly string[];
  effect: Effect | null;
  /** 이 효과가 시작된 뒤 흐른 시간. */
  age: number;
  offline: boolean;
  /** 벽시계가 가리킬 시각(0~12). */
  clock: number;
}
export interface Look {
  /** 0이면 떨림과 간섭을 거의 없앤다. */
  motion: number;
  grain: number;
}

const NAMES = ["scene", "plain", "dim", "size", "time", "flicker", "hasDim", "burst", "grain", "lens", "ghost", "noisy", "zoom", "tilt", "pulse", "negative", "turn", "dark", "cover"] as const;

/** 고른 카메라 하나만 그린다. 방이 몇 개든 한 장면의 비용은 같다. */
export function createCctv(canvas: HTMLCanvasElement, film: Film) {
  const made = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  const board = document.createElement("canvas");
  board.width = WIDTH;
  board.height = HEIGHT;
  const flat = board.getContext("2d", { alpha: false })!;
  let shown = "";
  let ready = false;
  let burst = 0;
  let clockWas = -1;
  let frozen: number | null = null;
  let gone = false;

  const fallback = made ? null : canvas.getContext("2d");
  let program: WebGLProgram | null = null;
  let at: Record<(typeof NAMES)[number], WebGLUniformLocation | null> | null = null;
  const textures: WebGLTexture[] = [];
  let buffer: WebGLBuffer | null = null;
  let plainOf: CameraId | null = null;
  let hasDim = false;

  const setup = () => {
    if (!made) return;
    const gl = made;
    const compile = (kind: number, text: string) => {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      return shader;
    };
    program = gl.createProgram()!;
    for (const shader of [compile(gl.VERTEX_SHADER, VERTEX), compile(gl.FRAGMENT_SHADER, FRAGMENT)]) {
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, "at");
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(program!, n)])) as typeof at;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    textures.length = 0;
    for (let i = 0; i < 3; i++) {
      const texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
      gl.uniform1i(at![(["scene", "plain", "dim"] as const)[i]], i);
      textures.push(texture);
    }
    shown = "";
    plainOf = null;
  };
  const upload = (unit: number, source: TexImageSource) => {
    if (!made) return;
    made.activeTexture(made.TEXTURE0 + unit);
    made.texImage2D(made.TEXTURE_2D, 0, made.RGB, made.RGB, made.UNSIGNED_BYTE, source);
  };
  const lost = (event: Event) => event.preventDefault();
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", setup);
  setup();

  /** 로비 시계의 바늘. 벽이 비스듬히 보이므로 화면에 찍힌 세 점으로 기울기를 맞춘다. */
  const hands = (hour: number,camera:CameraId) => {
    const spot = film.scene(camera).points.clock;
    if (!spot) return;
    const [c, x, y] = spot.map(([a, b]) => [a * WIDTH, b * HEIGHT]);
    flat.save();
    flat.setTransform(x[0] - c[0], x[1] - c[1], y[0] - c[0], y[1] - c[1], c[0], c[1]);
    if(film.theme==="school"){
      flat.fillStyle="#c8c5b5";flat.beginPath();flat.arc(0,0,.77,0,Math.PI*2);flat.fill();
    }
    flat.strokeStyle = "#16171a";
    flat.lineCap = "round";
    for (const [turn, length, width] of [[hour / 12, 0.5, 0.085], [hour % 1, 0.76, 0.055]]) {
      const a = turn * Math.PI * 2;
      flat.lineWidth = width;
      flat.beginPath();
      flat.moveTo(-Math.sin(a) * 0.12, -Math.cos(a) * 0.12);
      flat.lineTo(Math.sin(a) * length, Math.cos(a) * length);
      flat.stroke();
    }
    flat.restore();
  };

  const compose = (shot: Shot) => {
    const minute = Math.round(shot.clock * 60);
    const clock=film.scene(shot.camera)?.points.clock;
    const key = `${shot.camera}|${shot.frames.join()}`;
    if (key === shown && ready && (!clock || minute === clockWas)) return true;
    ready = film.paint(flat, shot.camera, shot.frames);
    if (!film.get(shot.camera, "base")) return false;
    // 시계가 가려지는 정전 때는 바늘도 어둠에 묻힌다.
    if (clock) {
      flat.globalAlpha = shot.frames.includes("lights-out") ? 0 : 0.92;
      hands(shot.clock,shot.camera);
      flat.globalAlpha = 1;
    }
    shown = key;
    clockWas = minute;
    upload(0, board);
    if (plainOf !== shot.camera || !hasDim) {
      const dim = film.get(shot.camera, "flicker");
      const plain = film.get(shot.camera, "base")!;
      hasDim = Boolean(dim);
      if (dim) {
        upload(1, plain);
        // 조각으로 저장된 경우에도 화면 전체 크기로 맞춘다.
        const box = film.scene(shot.camera).patches.flicker.box;
        const whole = document.createElement("canvas");
        whole.width = WIDTH / 2;
        whole.height = HEIGHT / 2;
        const g = whole.getContext("2d", { alpha: false })!;
        g.drawImage(plain, 0, 0, whole.width, whole.height);
        g.drawImage(dim, box[0] * whole.width, box[1] * whole.height, box[2] * whole.width, box[3] * whole.height);
        upload(2, whole);
      }
      plainOf = shot.camera;
    }
    return true;
  };

  return {
    /** 화면을 바꿀 때의 짧은 간섭. */
    hit(amount = 1) {
      burst = Math.max(burst, amount);
    },
    resize() {
      const ratio = Math.min(devicePixelRatio || 1, 1.6);
      const w = Math.max(2, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(2, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    },
    /** 그릴 그림이 아직 없으면 false. */
    draw(shot: Shot, time: number, dt: number, look: Look) {
      if (gone) return false;
      const has = compose(shot);
      burst = Math.max(0, burst - dt / 0.28);
      if (shot.offline) burst = Math.max(burst, 0.85);
      if (fallback) {
        if (has) fallback.drawImage(board, 0, 0, canvas.width, canvas.height);
        return has;
      }
      if (!made || !at || made.isContextLost()) return has;
      const gl = made;
      const is = (effect: Effect) => (shot.effect === effect ? 1 : 0);
      if (is("freeze")) frozen ??= time;
      else frozen = null;
      const t = (frozen ?? time) % 1000;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform1f(at.time, t);
      gl.uniform1f(at.hasDim, hasDim ? 1 : film.theme==="lab"?0:-1);
      // 가끔 짧게 떨리는 형광등. 정상 화면에도 있는 움직임이라 신고 대상이 아니다.
      const wave = Math.sin(t * 0.83 + shot.camera.length) + Math.sin(t * 0.31 + 2);
      const blink = wave > 1.45 ? 0.1 + 0.2 * Math.abs(Math.sin(t * 23)) : 0.03 * Math.abs(Math.sin(t * 7));
      gl.uniform1f(at.flicker, look.motion * blink);
      gl.uniform1f(at.burst, burst * (0.3 + 0.7 * look.motion));
      gl.uniform1f(at.grain, look.grain);
      gl.uniform1f(at.lens, 0.12);
      gl.uniform1f(at.ghost, is("ghost") * 0.75);
      gl.uniform1f(at.noisy, is("static") * (0.42 + 0.2 * look.motion * Math.sin(t * 1.7)));
      gl.uniform1f(at.zoom, 1 + is("zoom") * Math.min(0.75, 0.3 + shot.age * 0.02));
      gl.uniform1f(at.tilt, is("tilt") * 0.2);
      gl.uniform1f(at.pulse, is("pulse"));
      gl.uniform1f(at.negative, is("negative"));
      gl.uniform2f(at.turn, is("mirror"), is("flip"));
      const wide = canvas.width / canvas.height / (WIDTH / HEIGHT);
      gl.uniform2f(at.cover, Math.min(1, wide), Math.min(1, 1 / wide));
      gl.uniform1f(at.dark, has ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return has;
    },
    /** 다음에 그릴 때 새로 짜 맞추게 한다. */
    refresh() {
      ready = false;
    },
    dispose() {
      gone = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", setup);
      if (made) {
        for (const texture of textures) made.deleteTexture(texture);
        made.deleteBuffer(buffer);
        made.deleteProgram(program);
      }
      board.width = board.height = 0;
    },
  };
}
export type Cctv = ReturnType<typeof createCctv>;
