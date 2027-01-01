import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { Artwork } from "@/components/artwork";
import { hasCover } from "@/components/artwork/covers";
import type { ArtworkId } from "@/lib/catalog/types";
import { site } from "@/lib/site";

export const ogSize = { width: 1200, height: 630 };

interface OgOptions {
  title: string;
  label?: string;
  /** 오른쪽에 놓을 표지. image가 있으면 그 그림을 대신 놓는다. */
  artwork?: ArtworkId;
  /** public/icons에 있는 정사각형 PNG 이름. */
  image?: string;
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

  const { artwork } = options;
  // 폴더를 그대로 적어야 배포할 때 그 폴더의 그림만 함께 올라간다.
  const photo = options.image
    ? await readFile(join(process.cwd(), "public/icons", options.image))
    : artwork && hasCover(artwork)
      ? await readFile(join(process.cwd(), "components/artwork/covers", `${artwork}.jpg`))
      : null;
  const size = options.image
    ? { width: 600, height: 600, style: { marginTop: 15 } }
    : { width: 840, height: 630, style: { flexShrink: 0, marginLeft: -120 } };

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
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img
            src={`data:image/${options.image ? "png" : "jpeg"};base64,${photo.toString("base64")}`}
            {...size}
          />
        ) : (
          artwork && <Artwork id={artwork} {...size} />
        )}
      </div>
    </div>,
    {
      ...ogSize,
      fonts: [{ name: "Pretendard", data: font, weight: 800 }],
    },
  );
  return image.arrayBuffer();
}
