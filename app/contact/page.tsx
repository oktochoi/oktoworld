import Link from "next/link";
import {
  InfoPage,
  infoMetadata,
  type InfoSection,
} from "@/components/content/info-page";
import { ContactForm } from "@/features/contact/contact-form";
import { getPublishedEntries } from "@/lib/catalog/queries";
import { site } from "@/lib/site";

export const metadata = infoMetadata(
  "/contact",
  "문의",
  "옥토월드에 오류를 알리거나 의견을 보내고, 자주 묻는 질문의 답을 찾아보세요.",
);

const questions: { question: string; answer: React.ReactNode }[] = [
  {
    question: "게임에서 소리가 나지 않아요",
    answer:
      "게임 화면 오른쪽 위의 스피커 버튼이 켜져 있는지 확인해 주세요. 아이폰은 무음 모드를 풀어야 소리가 날 수 있어요. 소리는 시작 버튼을 누른 다음부터 납니다.",
  },
  {
    question: "카메라가 켜지지 않아요",
    answer:
      "주소창 옆의 사이트 설정에서 카메라를 허용으로 바꾸고 페이지를 새로 열어 주세요. 화상 회의 같은 다른 앱이 카메라를 쓰고 있으면 먼저 닫아야 해요. 카메라를 쓰는 게임도 카메라 없이 할 수 있어요.",
  },
  {
    question: "최고 기록이 사라졌어요",
    answer:
      "지금은 기록을 저장하지 않아서 페이지를 새로 열면 사라져요. 남기고 싶으면 결과 화면에서 공유하거나 캡처해 주세요.",
  },
  {
    question: "비밀번호를 잊어버렸어요",
    answer: (
      <>
        <Link href="/auth/forgot-password">비밀번호 재설정</Link>에서 가입한
        이메일을 입력하면 새로 정할 수 있는 링크를 보내 드려요.
      </>
    ),
  },
  {
    question: "탈퇴하고 싶어요",
    answer:
      "위에서 계정 삭제를 고르고, 가입할 때 쓴 이메일로 보내 주세요. 본인 확인을 위해 다른 이메일에서 보낸 요청은 처리하지 않아요.",
  },
  {
    question: "글이나 게임을 다른 곳에 소개해도 되나요?",
    answer: (
      <>
        링크는 자유롭게 공유해 주세요. 글의 일부를 인용할 때는 출처를 적어
        주세요. 자세한 내용은 <Link href="/terms#rights">이용약관</Link>에
        있어요.
      </>
    ),
  },
];

export default async function Page() {
  const entries = await getPublishedEntries();

  const sections: InfoSection[] = [
    {
      id: "write",
      title: "문의 보내기",
      body: (
        <ContactForm
          email={site.operator.email}
          pages={entries.map(({ title }) => title)}
        />
      ),
    },
    {
      id: "faq",
      title: "자주 묻는 질문",
      body: (
        <div className="divide-y rounded-cover border bg-white">
          {questions.map(({ question, answer }) => (
            <details key={question} className="group px-4 sm:px-5">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <span
                  aria-hidden="true"
                  className="text-2xl font-normal leading-none text-blue transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-4">{answer}</p>
            </details>
          ))}
        </div>
      ),
    },
    {
      id: "direct",
      title: "이메일로 바로 보내기",
      body: (
        <p>
          양식을 쓰지 않아도 돼요.{" "}
          <a href={`mailto:${site.operator.email}`}>{site.operator.email}</a>로
          보내 주시면 운영자 {site.operator.name}가 직접 읽습니다.
        </p>
      ),
    },
  ];

  return (
    <InfoPage
      path="/contact"
      title="문의"
      lead="고장 난 곳, 만들어 줬으면 하는 게임, 같이 하고 싶은 일을 알려 주세요. 운영자가 직접 읽습니다."
      sections={sections}
    />
  );
}
