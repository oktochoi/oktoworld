"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { shareLink } from "@/lib/short-links";
import { shared } from "@/lib/track";

/** 공유 창을 열고, 지원하지 않는 브라우저에서는 문구와 주소를 복사한다. */
export function ShareButton({
  text,
  ...props
}: { text: string } & Omit<ButtonProps, "onClick" | "children">) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const share = async () => {
    const url = shareLink(window.location.origin + window.location.pathname);
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
        shared("native");
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      shared("copy");
      setStatus("copied");
    } catch (error) {
      // 공유 창을 그냥 닫은 것은 실패가 아니다.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("failed");
    }
  };

  return (
    <Button {...props} onClick={share}>
      {status === "copied" ? (
        <Check aria-hidden="true" />
      ) : (
        <Share2 aria-hidden="true" />
      )}
      <span aria-live="polite">
        {status === "copied"
          ? "복사했어요"
          : status === "failed"
            ? "복사하지 못했어요"
            : "결과 공유"}
      </span>
    </Button>
  );
}
