import { InfoPage, infoMetadata } from "@/components/content/info-page";
import Body from "@/content/pages/privacy.mdx";

export const metadata = infoMetadata("/privacy", "개인정보처리방침", "옥토월드가 어떤 개인정보를 왜 다루는지 설명합니다.");

export default function Page() {
  return (
    <InfoPage title="개인정보처리방침">
      <Body />
    </InfoPage>
  );
}
