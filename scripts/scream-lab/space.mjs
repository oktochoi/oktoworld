// 이어폰 글의 숫자. 브라우저의 콘솔이나 자동화 도구에서 space()를 부른다. 스피커로는 아무것도 나오지 않는다.
export async function space() {
  const FS = 48000;
  const N = 16384;
  /** 귀 둘에 닿는 임펄스. 방향은 앞이 0이고 오른쪽으로 커진다. */
  const ears = async (degrees, meters = 2, model = "HRTF") => {
    const c = new OfflineAudioContext(2, N, FS);
    const b = c.createBuffer(1, N, FS);
    b.getChannelData(0)[4096] = 1;
    const s = new AudioBufferSourceNode(c, { buffer: b });
    const a = (degrees * Math.PI) / 180;
    const p = new PannerNode(c, { panningModel: model, distanceModel: "inverse", refDistance: 1.6, positionX: Math.sin(a) * meters, positionZ: -Math.cos(a) * meters });
    s.connect(p).connect(c.destination);
    s.start();
    const r = await c.startRendering();
    return [r.getChannelData(0), r.getChannelData(1)];
  };
  const power = (x, f) => {
    // 한 높이의 힘. 1/3 옥타브를 다섯 곳에서 재어 평균한다.
    let sum = 0;
    for (const k of [-2, -1, 0, 1, 2]) {
      const w = (2 * Math.PI * f * 2 ** (k / 15)) / FS;
      let [re, im] = [0, 0];
      for (let i = 0; i < x.length; i++) if (x[i]) [re, im] = [re + x[i] * Math.cos(w * i), im - x[i] * Math.sin(w * i)];
      sum += re * re + im * im;
    }
    return 10 * Math.log10(sum / 5 + 1e-20);
  };
  /** 낮은 소리의 시간 차. 700Hz 위를 깎고 가장 잘 겹치는 밀림을 찾는다. */
  const delay = async ([l, r]) => {
    const low = async (x) => {
      const c = new OfflineAudioContext(1, N, FS);
      const b = c.createBuffer(1, N, FS);
      b.copyToChannel(x, 0);
      const s = new AudioBufferSourceNode(c, { buffer: b });
      s.connect(new BiquadFilterNode(c, { type: "lowpass", frequency: 700 })).connect(c.destination);
      s.start();
      return (await c.startRendering()).getChannelData(0);
    };
    const [a, b] = [await low(l), await low(r)];
    const at = (k) => { let v = 0; for (let i = 3500; i < 7000; i++) v += a[i] * b[i - k]; return v; };
    let best = 0;
    for (let k = -60; k <= 60; k++) if (at(k) > at(best)) best = k;
    const [p, q, t] = [at(best - 1), at(best), at(best + 1)];
    return ((best + (p - t) / (2 * (p - 2 * q + t))) / FS) * 1e6;
  };
  const round = (v, n = 1) => Number(v.toFixed(n));
  const one = async (deg) => { const e = await ears(deg); return { deg, itd: round(await delay(e), 0), ild: Object.fromEntries([500, 4000, 8000].map((f) => [f, round(power(e[1], f) - power(e[0], f))])), right: Object.fromEntries([500, 4000, 8000].map((f) => [f, round(power(e[1], f))])) }; };
  const directions = [];
  for (const d of [0, 180, 30, 150]) directions.push(await one(d));
  // 고개를 오른쪽으로 20도 돌리면 앞의 소리는 왼쪽으로, 뒤의 소리는 오른쪽으로 간다
  const turned = { front: await one(-20), back: await one(160) };
  const distance = [];
  for (const m of [1, 1.6, 3.2, 6.4, 12.8]) { const e = await ears(0, m, "equalpower"); distance.push({ m, db: round(20 * Math.log10(Math.max(...e[0].map(Math.abs))) + 3.01, 2) }); }
  // 문 너머: 게임의 저역 통과 필터가 높이마다 얼마나 깎는가
  const muffled = [0, 9, 17].map((lost) => { const c = new OfflineAudioContext(1, 128, FS); const cut = Math.max(260, 18000 * 2 ** (-lost / 4)); const f = new BiquadFilterNode(c, { type: "lowpass", frequency: cut }); const hz = Float32Array.of(125, 500, 2000, 8000); const m = new Float32Array(4); f.getFrequencyResponse(hz, m, new Float32Array(4)); return { lost, cutoff: round(cut, 0), volume: round((-lost / 26) * 20), db: [...m].map((v) => round(20 * Math.log10(v))) }; });
  return { directions, turned, distance, muffled };
}
