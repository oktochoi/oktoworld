"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { shareFile } from "@/features/lab/gravity/share";

/** 결과 카드를 만들어 건네는 일. 단추의 생김새는 게임이 정한다. */
export function useCard(name: string, make: () => Promise<Blob>) {
  const [state, setState] = useState<"" | "busy" | "fail">("");
  const send = async () => {
    setState("busy");
    try {
      await shareFile(await make(), `okto-${name}.png`);
      setState("");
    } catch {
      setState("fail");
    }
  };
  return {
    busy: state === "busy",
    send: () => void send(),
    label: (
      <>
        <Download aria-hidden="true" />
        <span aria-live="polite">{state === "busy" ? "그리는 중" : state === "fail" ? "다시 만들기" : "결과 카드"}</span>
      </>
    ),
  };
}
