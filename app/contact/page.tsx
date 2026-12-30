import { InfoPage, infoMetadata } from "@/components/content/info-page";
import Body from "@/content/pages/contact.mdx";

export const metadata = infoMetadata("/contact", "문의", "옥토월드 운영자에게 오류나 의견을 보내는 방법입니다.");

export default function Page() {
  return (
    <InfoPage title="문의">
      <Body />
    </InfoPage>
  );
}
