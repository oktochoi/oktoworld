"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const DRAWS = 9000;
const STARS = 9;

const METHODS = {
  floor: {
    label: "Math.floor로 뽑기",
    draw: () => Math.floor(Math.random() * STARS),
  },
  round: {
    label: "Math.round로 뽑기",
    draw: () => Math.round(Math.random() * (STARS - 1)),
  },
};
type Method = keyof typeof METHODS;

/** 두 가지 방법으로 별을 9,000번 뽑아 별마다 나온 횟수를 비교한다. */
export function DrawProbe() {
  const [result, setResult] = useState<{
    method: Method;
    counts: number[];
  } | null>(null);

  const run = (method: Method) => {
    const counts = Array<number>(STARS).fill(0);
    for (let i = 0; i < DRAWS; i++) counts[METHODS[method].draw()]++;
    setResult({ method, counts });
  };

  const max = Math.max(...(result?.counts ?? [1]));

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">별을 9,000번 뽑아 보기</p>
      <p role="status" className="mt-1">
        {result
          ? `${METHODS[result.method].label}: 가장 적은 별 ${Math.min(...result.counts)}번, 가장 많은 별 ${max}번`
          : "고르게 뽑혔다면 별마다 1,000번쯤 나와야 해요."}
      </p>
      <ol className="mt-4 grid grid-cols-9 gap-1.5 text-center text-xs tabular-nums sm:gap-2">
        {Array.from({ length: STARS }, (_, star) => {
          const count = result?.counts[star] ?? 0;
          return (
            <li key={star}>
              <span className="flex h-28 items-end" aria-hidden="true">
                <span
                  className="block w-full rounded-t-md bg-blue"
                  style={{ height: `${(count / max) * 100}%`, minHeight: 3 }}
                />
              </span>
              <span className="mt-1 block font-bold">
                {star + 1}
                <span className="sr-only">번 별</span>
              </span>
              <span className="block">{result ? count : "-"}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(METHODS) as Method[]).map((method) => (
          <Button
            key={method}
            variant={method === "floor" ? "default" : "outline"}
            onClick={() => run(method)}
          >
            {METHODS[method].label}
          </Button>
        ))}
      </div>
    </div>
  );
}
