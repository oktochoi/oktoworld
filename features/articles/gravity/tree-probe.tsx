"use client";

import { useMemo, useState } from "react";
import { mulberry32 } from "@/features/lab/gravity/random";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, ORANGE, Plot, dot } from "./plot";

interface Cell {
  x: number;
  y: number;
  size: number;
  mass: number;
  cx: number;
  cy: number;
  body: number;
  children: Cell[] | null;
}
interface Point {
  x: number;
  y: number;
  mass: number;
}

/** 그림을 그리려고 읽기 쉬운 객체로 다시 쓴 나무. 계산 규칙은 engines/gravity/barnes-hut.ts와 같다. */
function plant(points: Point[], half: number) {
  const make = (x: number, y: number, size: number): Cell => ({ x, y, size, mass: 0, cx: 0, cy: 0, body: -1, children: null });
  const root = make(-half, -half, half * 2);
  const put = (cell: Cell, index: number) => {
    const { x, y, mass } = points[index];
    cell.cx = (cell.cx * cell.mass + x * mass) / (cell.mass + mass);
    cell.cy = (cell.cy * cell.mass + y * mass) / (cell.mass + mass);
    cell.mass += mass;
    if (!cell.children) {
      if (cell.body < 0) {
        cell.body = index;
        return;
      }
      const h = cell.size / 2;
      cell.children = [0, 1, 2, 3].map((k) => make(cell.x + (k % 2) * h, cell.y + (k >> 1) * h, h));
      const old = cell.body;
      cell.body = -1;
      put(pick(cell, points[old]), old);
    }
    put(pick(cell, points[index]), index);
  };
  const pick = (cell: Cell, { x, y }: Point) => {
    const h = cell.size / 2;
    return cell.children![(x >= cell.x + h ? 1 : 0) + (y >= cell.y + h ? 2 : 0)];
  };
  points.forEach((_, index) => put(root, index));
  return root;
}

const HALF = 100;
const COUNT = 220;

/** theta를 바꾸면 한 천체가 무엇을 하나로 뭉쳐 보는지 그린다. */
export function TreeProbe() {
  const [theta, setTheta] = useState(5);
  const { points, root } = useMemo(() => {
    const random = mulberry32(8);
    const points: Point[] = [{ x: -62, y: -48, mass: 1 }];
    const centers = [[42, 38, 20], [-30, 52, 14], [56, -46, 26], [0, 0, 90]];
    while (points.length < COUNT) {
      const [cx, cy, spread] = centers[Math.floor(random() ** 1.3 * 4)];
      const x = cx + (random() + random() - 1) * spread;
      const y = cy + (random() + random() - 1) * spread;
      if (Math.abs(x) < 98 && Math.abs(y) < 98) points.push({ x, y, mass: 1 });
    }
    return { points, root: plant(points, HALF) };
  }, []);

  const { lumps, singles, error } = useMemo(() => {
    const me = points[0];
    const lumps: Cell[] = [];
    const singles: number[] = [];
    let ax = 0;
    let ay = 0;
    const pull = (x: number, y: number, mass: number) => {
      const d2 = (x - me.x) ** 2 + (y - me.y) ** 2 + 0.25;
      return [(mass * (x - me.x)) / d2 ** 1.5, (mass * (y - me.y)) / d2 ** 1.5];
    };
    const visit = (cell: Cell) => {
      if (!cell.mass) return;
      if (!cell.children) {
        if (cell.body === 0) return;
        singles.push(cell.body);
      } else if (cell.size / Math.hypot(cell.cx - me.x, cell.cy - me.y) < theta / 10) lumps.push(cell);
      else return cell.children.forEach(visit);
      const [x, y] = pull(cell.cx, cell.cy, cell.mass);
      ax += x;
      ay += y;
    };
    visit(root);
    let tx = 0;
    let ty = 0;
    for (const point of points.slice(1)) {
      const [x, y] = pull(point.x, point.y, point.mass);
      tx += x;
      ty += y;
    }
    return { lumps, singles, error: Math.hypot(ax - tx, ay - ty) / Math.hypot(tx, ty) };
  }, [points, root, theta]);

  return (
    <Lab title="한 천체가 보는 세상" note="왼쪽 아래의 주황색 천체가 받는 힘을 계산합니다. 파란 칸은 질량중심 하나로 뭉쳐 본 무리입니다.">
      <Plot
        className="h-80 sm:h-[420px]"
        label={`theta ${(theta / 10).toFixed(1)}일 때 무리 ${lumps.length}개와 천체 ${singles.length}개`}
        reach={102}
        draw={(context, scale) => {
          const walk = (cell: Cell) => {
            context.strokeStyle = "rgba(21,23,35,0.14)";
            context.lineWidth = 1 / scale;
            context.strokeRect(cell.x, cell.y, cell.size, cell.size);
            cell.children?.forEach(walk);
          };
          walk(root);
          for (const cell of lumps) {
            context.fillStyle = "rgba(41,70,232,0.16)";
            context.fillRect(cell.x, cell.y, cell.size, cell.size);
            context.strokeStyle = BLUE;
            context.lineWidth = 1.5 / scale;
            context.strokeRect(cell.x, cell.y, cell.size, cell.size);
          }
          points.forEach(({ x, y }) => dot(context, x, y, 1.8 / scale, INK));
          for (const cell of lumps) dot(context, cell.cx, cell.cy, 4 / scale, BLUE);
          for (const i of singles) dot(context, points[i].x, points[i].y, 3 / scale, ORANGE);
          dot(context, points[0].x, points[0].y, 7 / scale, ORANGE);
        }}
      />
      <p role="status" className="mt-3 leading-normal">
        천체 {COUNT - 1}개를 <strong>{lumps.length + singles.length}번</strong>의 계산으로 끝냈습니다. 무리 {lumps.length}개, 따로 센 천체 {singles.length}개입니다. 힘의 오차는{" "}
        <strong>{(error * 100).toFixed(2)}%</strong>입니다.
      </p>
      <Slider label={`theta ${(theta / 10).toFixed(1)}`} value={theta} min={0} max={20} onChange={setTheta} />
    </Lab>
  );
}
