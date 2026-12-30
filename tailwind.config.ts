import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

/** 색 값의 원본은 app/globals.css의 CSS 변수다. */
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: [
    "./app/**/*.{ts,tsx,mdx}",
    "./components/**/*.{ts,tsx}",
    "./content/**/*.{ts,tsx,mdx}",
    "./features/**/*.{ts,tsx}",
    "./mdx-components.tsx",
  ],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        // 브랜드 토큰
        paper: token("paper"),
        ink: token("ink"),
        blue: token("blue"),
        lime: token("lime"),
        apricot: token("apricot"),
        lilac: token("lilac"),
        line: token("line"),
        // shadcn/ui 역할 토큰
        background: token("paper"),
        foreground: token("ink"),
        primary: { DEFAULT: token("blue"), foreground: token("white") },
        muted: { DEFAULT: token("muted"), foreground: token("muted-ink") },
        destructive: {
          DEFAULT: token("destructive"),
          foreground: token("white"),
        },
        border: token("line"),
        input: token("input"),
        ring: token("blue"),
      },
      fontFamily: {
        sans: [
          '"Pretendard Variable"',
          '"Apple SD Gothic Neo"',
          '"Noto Sans KR"',
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        control: "12px",
        cover: "18px",
        panel: "26px",
      },
      maxWidth: {
        prose: "720px",
      },
      transitionDuration: {
        DEFAULT: "160ms",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
