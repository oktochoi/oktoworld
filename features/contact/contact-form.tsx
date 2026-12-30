"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOPICS = {
  bug: {
    label: "오류 제보",
    hint: "무엇을 눌렀을 때 어떤 일이 생겼는지 적어 주세요.",
    placeholder: "예: 레벨 4에서 별을 눌러도 반응이 없었어요.",
  },
  idea: {
    label: "의견·제안",
    hint: "해 보고 싶은 게임이나 궁금한 기술도 좋아요.",
    placeholder: "예: 그림자로 하는 게임이 있으면 좋겠어요.",
  },
  work: {
    label: "협업·제휴",
    hint: "어떤 일을 언제쯤 하고 싶은지 적어 주세요.",
    placeholder: "예: 학교 축제에서 체험 부스로 쓰고 싶어요.",
  },
  account: {
    label: "계정 삭제",
    hint: "꼭 가입할 때 쓴 이메일로 보내 주세요. 다른 주소에서 온 요청은 처리하지 않아요.",
    placeholder: "더 하고 싶은 말이 있으면 적어 주세요. 비워 둬도 돼요.",
  },
} as const;
type Topic = keyof typeof TOPICS;

const field =
  "mt-1.5 w-full rounded-control border border-input bg-white px-4 text-base";

/** 서버에 저장하지 않고 이용자의 메일 앱으로 보낼 글을 만들어 준다. */
export function ContactForm({
  email,
  pages,
}: {
  email: string;
  pages: string[];
}) {
  const [topic, setTopic] = useState<Topic>("bug");
  const [page, setPage] = useState("");
  const [text, setText] = useState("");
  const [withDevice, setWithDevice] = useState(true);
  const [error, setError] = useState(false);
  const [status, setStatus] = useState<"idle" | "opened" | "copied" | "failed">(
    "idle",
  );
  const textRef = useRef<HTMLTextAreaElement>(null);
  const { label, hint, placeholder } = TOPICS[topic];

  const compose = () => {
    if (!text.trim() && topic !== "account") {
      setError(true);
      textRef.current?.focus();
      return null;
    }
    const lines = [
      text.trim() || "계정을 삭제해 주세요.",
      "",
      topic === "bug" && page && `페이지: ${page}`,
      topic === "bug" &&
        withDevice &&
        `기기: ${navigator.userAgent} / 화면 ${window.innerWidth}×${window.innerHeight}`,
    ].filter((line) => typeof line === "string");
    return {
      subject: `[옥토월드] ${label}`,
      body: lines.join("\n").trim(),
    };
  };

  const send = () => {
    const message = compose();
    if (!message) return;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(message.body)}`;
    setStatus("opened");
  };

  const copy = async () => {
    const message = compose();
    if (!message) return;
    try {
      await navigator.clipboard.writeText(
        `받는 사람: ${email}\n제목: ${message.subject}\n\n${message.body}`,
      );
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="space-y-5"
    >
      <fieldset>
        <legend className="font-semibold">어떤 일인가요?</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(TOPICS) as Topic[]).map((id) => (
            <label
              key={id}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center rounded-control border px-2 font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-blue",
                topic === id
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/25 hover:border-ink",
              )}
            >
              <input
                type="radio"
                name="topic"
                value={id}
                checked={topic === id}
                onChange={() => {
                  setTopic(id);
                  setError(false);
                  setStatus("idle");
                }}
                className="sr-only"
              />
              {TOPICS[id].label}
            </label>
          ))}
        </div>
      </fieldset>

      {topic === "bug" && (
        <div>
          <label htmlFor="contact-page" className="font-semibold">
            어디에서 생겼나요?
          </label>
          <select
            id="contact-page"
            value={page}
            onChange={(event) => setPage(event.target.value)}
            className={cn(field, "h-12")}
          >
            <option value="">고르지 않음</option>
            {pages.map((title) => (
              <option key={title}>{title}</option>
            ))}
            <option>로그인·회원가입</option>
            <option>홈·검색·그 밖의 화면</option>
          </select>
        </div>
      )}

      <div>
        <label htmlFor="contact-text" className="font-semibold">
          내용
        </label>
        <p id="contact-hint" className="text-[15px] text-muted-foreground">
          {hint}
        </p>
        <textarea
          ref={textRef}
          id="contact-text"
          rows={5}
          value={text}
          placeholder={placeholder}
          aria-invalid={error}
          aria-describedby={error ? "contact-hint contact-error" : "contact-hint"}
          onChange={(event) => {
            setText(event.target.value);
            setError(false);
            setStatus("idle");
          }}
          className={cn(
            field,
            "block py-3 leading-normal placeholder:text-muted-foreground aria-[invalid=true]:border-destructive",
          )}
        />
        {error && (
          <p id="contact-error" role="alert" className="mt-1 text-destructive">
            내용을 적어 주세요.
          </p>
        )}
      </div>

      {topic === "bug" && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={withDevice}
            onChange={(event) => setWithDevice(event.target.checked)}
            className="size-5 shrink-0 accent-blue"
          />
          브라우저 종류와 화면 크기도 함께 적기
        </label>
      )}

      <div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Mail aria-hidden="true" />
            메일 앱으로 보내기
          </Button>
          <Button type="button" variant="outline" onClick={copy}>
            {status === "copied" ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            내용 복사
          </Button>
        </div>
        <p role="status" className="mt-2 text-[15px] text-muted-foreground">
          {status === "opened"
            ? "메일 앱에서 내용을 확인하고 보내기를 눌러 주세요. 앱이 열리지 않으면 내용을 복사해 쓰는 메일에 붙여 넣으세요."
            : status === "copied"
              ? "받는 주소와 함께 복사했어요. 쓰는 메일에 붙여 넣으세요."
              : status === "failed"
                ? `복사하지 못했어요. ${email}로 직접 보내 주세요.`
                : "누르면 메일 앱이 열려요. 직접 보내기 전에는 아무것도 전송되지 않아요."}
        </p>
      </div>
    </form>
  );
}
