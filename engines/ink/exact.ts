/**
 * 어느 브라우저에서나 끝자리까지 같은 삼각함수.
 *
 * 자바스크립트 표준은 더하기, 곱하기, 나누기, 제곱근의 결과를 끝자리까지 정해 두지만
 * Math.sin, cos, atan2, hypot은 브라우저마다 달라도 된다고 한다. 물리에서는 그 끝자리의 차이가 걸음마다 자란다.
 * 여기서는 정해진 연산만 쓴다.
 *
 * 다항식의 계수는 fdlibm의 것이다.
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Developed at SunSoft, a Sun Microsystems, Inc. business. Permission to use, copy, modify, and distribute
 * this software is freely granted, provided that this notice is preserved.
 */
const { sqrt, floor, abs, PI } = Math;
/** π/2를 둘로 나눈 것. 앞부분은 33비트라 작은 정수를 곱해도 어림이 생기지 않는다. */
const [HALF_1, HALF_2] = [1.57079632673412561417, 6.07710050650619224932e-11];
const wave = (x: number) => {
  const z = x * x;
  return x + z * x * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
};
const crest = (x: number) => {
  const z = x * x;
  return 1 - z / 2 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
};
/** 한 바퀴를 넷으로 나눠 -45도에서 45도 사이로 옮긴 뒤 다항식을 고른다. */
const turn = (x: number, shift: number) => {
  const n = floor(x / (PI / 2) + 0.5);
  const r = x - n * HALF_1 - n * HALF_2;
  const q = (((n + shift) % 4) + 4) % 4;
  return q === 0 ? wave(r) : q === 1 ? crest(r) : q === 2 ? -wave(r) : -crest(r);
};
export const sin = (x: number) => turn(x, 0);
export const cos = (x: number) => turn(x, 1);
export const tan = (x: number) => sin(x) / cos(x);
const A = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
/** 0에서 1 사이의 아크탄젠트. 7/16보다 크면 각도의 뺄셈 공식으로 옮긴다. */
const small = (x: number) => {
  const [base, t] = x < 0.4375 ? [0, x] : x < 0.6875 ? [4.63647609000806093515e-1, (2 * x - 1) / (2 + x)] : [PI / 4, (x - 1) / (x + 1)];
  const z = t * t;
  let s = 0;
  for (let i = A.length - 1; i >= 0; i--) s = A[i] + z * s;
  return base + (t - t * z * s);
};
export const atan2 = (y: number, x: number) => {
  const [ax, ay] = [abs(x), abs(y)];
  if (!ax && !ay) return 0;
  const a = ay <= ax ? small(ay / ax) : PI / 2 - small(ax / ay);
  const b = x < 0 ? PI - a : a;
  return y < 0 ? -b : b;
};
export const hypot = (x: number, y: number) => sqrt(x * x + y * y);
