import type { MDXComponents } from "mdx/types";
import Link from "next/link";

/** 본문 글의 모양. 모든 MDX에 같은 규칙을 쓴다. */
const components: MDXComponents = {
  h2: (props) => (
    <h2
      className="mb-4 mt-12 text-[28px] font-extrabold leading-tight first:mt-0"
      {...props}
    />
  ),
  h3: (props) => (
    <h3 className="mb-3 mt-8 text-[21px] font-bold leading-snug" {...props} />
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
      className="my-6 overflow-x-auto rounded-cover bg-ink p-5 text-sm leading-relaxed text-paper [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-inherit"
      {...props}
    />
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
