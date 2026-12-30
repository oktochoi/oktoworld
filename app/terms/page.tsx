import { InfoPage, infoMetadata } from "@/components/content/info-page";
import Body from "@/content/pages/terms.mdx";

export const metadata = infoMetadata("/terms", "이용약관", "옥토월드를 이용할 때 지켜야 할 내용과 책임 범위입니다.");

export default function Page() {
  return (
    <InfoPage title="이용약관">
      <Body />
    </InfoPage>
  );
}
