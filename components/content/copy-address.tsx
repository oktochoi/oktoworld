"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

/** 지금 주소를 그대로 복사한다. 도전장과 유입 표시가 외부 브라우저까지 이어진다. */
export function CopyAddress(props: Omit<ButtonProps, "onClick" | "children">) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };
  // 복사까지 막는 앱에서는 짧은 주소를 눈으로 보고 옮기게 한다.
  if (status === "failed")
    return (
      <p role="status" className="w-full select-all break-all text-center text-[15px] font-bold">
        {window.location.host + window.location.pathname}
      </p>
    );
  return (
    <Button type="button" {...props} onClick={copy}>
      {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{status === "copied" ? "복사했어요" : "주소 복사"}</span>
    </Button>
  );
}
