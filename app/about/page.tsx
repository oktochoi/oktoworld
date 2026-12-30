import type { Metadata } from "next";
import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { InfoNav } from "@/components/content/info-page";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { categoryLabel, categoryPath, contentPath } from "@/lib/catalog/categories";
import {
  getActiveCategories,
  getNextContent,
  getPublishedEntries,
} from "@/lib/catalog/queries";
import type { ContentEntry } from "@/lib/catalog/types";
import { openGraphBase, site } from "@/lib/site";

const description = `${site.nameKo}는 컴퓨터 기술로 만든 놀거리를 모아 둔 곳입니다.`;

export const metadata: Metadata = {
  title: "소개",
  description,
  alternates: { canonical: "/about" },
  openGraph: { ...openGraphBase, title: "소개", description, url: "/about" },
};

export default async function AboutPage() {
  const [categories, entries] = await Promise.all([
    getActiveCategories(),
    getPublishedEntries(),
  ]);
  const pairs = await Promise.all(
    entries
      .filter((entry) => entry.category !== "articles")
      .map(async (entry) => ({
        entry,
        article: (await getNextContent(entry)).pairs[0],
      })),
  );

  return (
    <Container className="pt-3 md:pt-5">
      <InfoNav current="/about" />
      <div className="mt-5 max-w-prose md:mt-7">
        <h1 className="text-[28px] font-extrabold leading-tight md:text-[34px]">
          {site.message}
        </h1>
        <p className="mt-1 font-semibold text-blue">{site.slogan}</p>

        <div className="mt-6 space-y-5">
          <p>
            옥토월드는 컴퓨터 기술로 만든 게임과 테스트를 모아 둔 곳입니다.
            기술은 재료이고 재미가 목적입니다. 전공 지식이 없어도 그냥 즐기면
            됩니다.
          </p>
          <p>
            하다가 어떻게 만들었는지 궁금해지면 연결된 글을 읽어 보세요. 실제로
            쓴 코드와 원리를 설명하고, 그 방법으로 알 수 없는 것도 함께
            적었습니다. 글에서 다시 체험으로 돌아갈 수 있습니다.
          </p>
          <p>
            설치하거나 가입하지 않아도 됩니다. 게임 기록과 저장한 이미지는 내
            브라우저 안에서 만들어지고 서버로 보내지 않습니다.
          </p>
        </div>

        <ul className="mt-8 flex flex-wrap gap-2">
          {categories.map(({ id, label }) => (
            <li key={id}>
              <Button asChild variant="outline">
                <Link href={categoryPath(id)}>{label} 보기</Link>
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="pairs" className="mt-12">
        <h2 id="pairs" className="text-xl font-extrabold">
          즐기는 것과 읽는 것이 짝을 이뤄요
        </h2>
        <ul className="mt-3 divide-y border-y border-ink">
          {pairs.map(
            ({ entry, article }) =>
              article && (
                <li
                  key={contentPath(entry)}
                  className="grid gap-x-10 gap-y-3 py-4 md:grid-cols-2"
                >
                  <PairLink entry={entry} />
                  <PairLink entry={article} />
                </li>
              ),
          )}
        </ul>
      </section>
    </Container>
  );
}

function PairLink({ entry }: { entry: ContentEntry }) {
  return (
    <Link
      href={contentPath(entry)}
      className="group grid grid-cols-[104px_1fr] items-center gap-4"
    >
      <Artwork
        id={entry.artwork}
        className="aspect-[4/3] w-full rounded-control"
      />
      <span>
        <span className="block text-[13px] font-semibold text-blue">
          {categoryLabel(entry.category)}
        </span>
        <span className="block text-lg font-bold leading-snug decoration-2 underline-offset-4 group-hover:underline">
          {entry.title}
        </span>
      </span>
    </Link>
  );
}
