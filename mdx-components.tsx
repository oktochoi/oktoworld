import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { isValidElement, type ReactNode } from "react";

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? plainText(node.props.children) : "";
}

/** 제목으로 바로 갈 수 있는 주소. "얼마나 걸리나?" → "얼마나-걸리나" */
const headingId = (node: ReactNode) =>
  plainText(node)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");

/** 본문 글의 모양. 모든 MDX에 같은 규칙을 쓴다. */
const components: MDXComponents = {
  h2: (props) => (
    <h2
      id={headingId(props.children)}
      className="mb-3 mt-10 scroll-mt-6 text-[22px] font-extrabold leading-snug first:mt-0"
      {...props}
    />
  ),
  h3: (props) => (
    <h3 className="mb-2 mt-7 text-lg font-bold leading-snug" {...props} />
  ),
  p: (props) => <p className="my-5" {...props} />,
  ul: (props) => (
    <ul className="my-5 list-disc space-y-2 pl-5 marker:text-blue" {...props} />
  ),
  ol: (props) => (
    <ol
      className="my-5 list-decimal space-y-2 pl-6 marker:font-bold marker:text-blue"
      {...props}
    />
  ),
  a: ({ href = "", ...props }) => (
    <Link
      href={href}
      className="font-medium text-blue underline underline-offset-4 hover:text-ink"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      tabIndex={0}
      className="my-6 overflow-x-auto rounded-cover bg-ink p-5 [figure>&]:my-0 text-sm leading-relaxed text-paper [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-inherit"
      {...props}
    />
  ),
  figure: (props) => <figure className="my-6" {...props} />,
  figcaption: (props) => (
    <figcaption
      className="mb-2 mt-2 text-[15px] leading-normal text-muted-foreground"
      {...props}
    />
  ),
  // 좁은 화면에서는 표만 옆으로 민다.
  table: (props) => (
    <div
      tabIndex={0}
      className="my-6 overflow-x-auto border-y border-ink"
    >
      <table className="w-full break-keep text-[15px] leading-normal" {...props} />
    </div>
  ),
  th: (props) => (
    <th
      className="min-w-[56px] border-b border-ink/40 px-2 py-2 text-left sm:px-3 font-bold first:pl-0"
      {...props}
    />
  ),
  td: (props) => (
    <td
      className="border-b border-line px-2 py-2 align-top sm:px-3 tabular-nums first:pl-0"
      {...props}
    />
  ),
  // 옆으로 미는 수식에 키보드로도 갈 수 있게 한다.
  span: (props) => (
    <span
      tabIndex={
        props.className === "katex" && props.children?.props?.display === "block"
          ? 0
          : undefined
      }
      {...props}
    />
  ),
  blockquote: (props) => (
    <blockquote className="my-6 border-l-4 border-blue pl-4 font-medium" {...props} />
  ),
  code: (props) => (
    <code
      className="rounded-md bg-ink/[0.07] px-1.5 py-0.5 font-mono text-[0.9em]"
      {...props}
    />
  ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
