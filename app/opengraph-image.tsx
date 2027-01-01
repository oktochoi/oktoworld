import { ogSize, renderOgImage } from "@/lib/og-image";
import { site } from "@/lib/site";

export const alt = `${site.name}. ${site.message}`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return renderOgImage({
    title: site.message,
    image: "share.png",
  });
}
