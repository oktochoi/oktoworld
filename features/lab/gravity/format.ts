import { AU, SOLAR_MASS, YEAR } from "../../../engines/gravity/units.ts";

/** 화면에 보일 숫자. 0이 끝없이 늘어서지 않게 유효숫자를 맞춘다. */
export function number(value: number, digits = 3) {
  if (!Number.isFinite(value)) return "-";
  if (value === 0) return "0";
  const size = Math.abs(value);
  if (size >= 1e6 || size < 1e-3) return value.toExponential(2).replace("e+", "e");
  const places = Math.max(0, digits - 1 - Math.floor(Math.log10(size)));
  return value.toLocaleString("ko-KR", { maximumFractionDigits: Math.min(5, places) });
}
export const years = (seconds: number, places = 1) => `${(seconds / YEAR).toFixed(places)}년`;
export const distance = (value: number) => `${number(value / AU)} AU`;
/** 별은 태양과 견주고, 나머지는 게임 단위로 적는다. */
export const mass = (value: number) =>
  value >= SOLAR_MASS * 0.05 ? `태양의 ${number(value / SOLAR_MASS)}배` : number(value);
