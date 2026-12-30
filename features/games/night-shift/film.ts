import type { CameraId } from "@/engines/night/anomalies";
import { SCENES } from "@/engines/night/scenes";

export const WIDTH = 1280;
export const HEIGHT = 720;
export const src = (room: CameraId, key: string) => `/games/night-shift/${room}/${key}.webp`;

/** 그림을 한 번만 내려받아 풀어 둔다. 떠날 때 모두 놓아준다. */
export function createFilm() {
  const held = new Map<string, ImageBitmap>();
  const pending = new Map<string, Promise<ImageBitmap | null>>();
  const failed = new Set<string>();
  const stop = new AbortController();
  let bytes = 0;

  const load = (room: CameraId, key: string): Promise<ImageBitmap | null> => {
    const url = src(room, key);
    const have = held.get(url);
    if (have) return Promise.resolve(have);
    const going = pending.get(url);
    if (going) return going;
    const job = (async () => {
      try {
        const answer = await fetch(url, { signal: stop.signal });
        if (!answer.ok) throw new Error(String(answer.status));
        const blob = await answer.blob();
        const image = await createImageBitmap(blob);
        if (stop.signal.aborted) {
          image.close();
          return null;
        }
        bytes += blob.size;
        held.set(url, image);
        failed.delete(url);
        return image;
      } catch {
        if (!stop.signal.aborted) failed.add(url);
        return null;
      } finally {
        pending.delete(url);
      }
    })();
    pending.set(url, job);
    return job;
  };
  return {
    load,
    get(room: CameraId, key: string) {
      return held.get(src(room, key)) ?? null;
    },
    failed: (room: CameraId, key: string) => failed.has(src(room, key)),
    get bytes() {
      return bytes;
    },
    /** 정상 모습 위에 조각을 얹는다. 아직 없는 조각이 있으면 false. */
    paint(to: CanvasRenderingContext2D, room: CameraId, frames: readonly string[]) {
      const base = held.get(src(room, "base"));
      if (!base) return false;
      to.drawImage(base, 0, 0, WIDTH, HEIGHT);
      let whole = true;
      for (const key of frames) {
        const patch = SCENES[room].patches[key];
        const image = held.get(src(room, key));
        if (!patch) continue;
        if (!image) {
          whole = false;
          continue;
        }
        const [x, y, w, h] = patch.box;
        to.drawImage(image, x * WIDTH, y * HEIGHT, w * WIDTH, h * HEIGHT);
      }
      return whole;
    },
    /** 한동안 안 쓸 조각을 버린다. */
    drop(room: CameraId, key: string) {
      const url = src(room, key);
      held.get(url)?.close();
      held.delete(url);
    },
    dispose() {
      stop.abort();
      for (const image of held.values()) image.close();
      held.clear();
    },
  };
}
export type Film = ReturnType<typeof createFilm>;
