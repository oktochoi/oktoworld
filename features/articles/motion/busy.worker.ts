import { busyFor } from "./busy";

self.onmessage = ({ data }: MessageEvent<number>) => {
  busyFor(data);
  self.postMessage(null);
};
