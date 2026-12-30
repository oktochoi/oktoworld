import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { Artwork } from "@/components/artwork";
import type { ArtworkId } from "@/lib/catalog/types";
import { site } from "@/lib/site";

export const ogSize = { width: 1200, height: 630 };

interface OgOptions {
  title: string;
  label?: string;
  artwork: ArtworkId;
}

/** 홈과 콘텐츠의 공유 이미지. 같은 내용이면 다시 그리지 않는다. */
export async function renderOgImage(options: OgOptions) {
  return new Response(await renderPng(options), {
    headers: { "Content-Type": "image/png" },
  });
}

async function renderPng(options: OgOptions): Promise<ArrayBuffer> {
  "use cache";
  cacheLife("max");

  const font = await readFile(
    join(
      process.cwd(),
      "node_modules/pretendard/dist/web/static/woff-subset/Pretendard-ExtraBold.subset.woff",
    ),
  );

  const image = new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#F8F8F3",
        color: "#151723",
        fontFamily: "Pretendard",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 600,
          padding: "64px 40px 64px 64px",
        }}
      >
        <div style={{ display: "flex", fontSize: 34 }}>{site.name}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {options.label && (
            <div style={{ display: "flex", fontSize: 32, color: "#2946E8" }}>
              {options.label}
            </div>
          )}
          <div
            style={{
              display: "flex",
              marginTop: 12,
              fontSize: options.title.length > 12 ? 60 : 76,
              lineHeight: 1.2,
              letterSpacing: "-0.03em",
              wordBreak: "keep-all",
            }}
          >
            {options.title}
          </div>
        </div>
      </div>
      {/* 렌더러가 preserveAspectRatio를 무시하므로 4:3으로 그리고 양옆을 자른다. */}
      <div style={{ display: "flex", width: 600, overflow: "hidden" }}>
        <Artwork
          id={options.artwork}
          width={840}
          height={630}
          style={{ flexShrink: 0, marginLeft: -120 }}
        />
      </div>
    </div>,
    {
      ...ogSize,
      fonts: [{ name: "Pretendard", data: font, weight: 800 }],
    },
  );
  return image.arrayBuffer();
}
