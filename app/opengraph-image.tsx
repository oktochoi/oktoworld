import { ogSize, renderOgImage } from "@/lib/og-image";
import { site } from "@/lib/site";

export const alt = `${site.name}. 눌러 보면 원리가 궁금해집니다`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return renderOgImage({
    title: "눌러 보면 원리가 궁금해집니다",
    artwork: "buzzer",
  });
}
