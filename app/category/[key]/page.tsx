import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, ExternalLink } from 'lucide-react';
import { getWithPillBundle } from '@/lib/genrank-live';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  genRankQuestionUrl,
  getSiteBaseUrl,
} from '@/lib/withpill-types';
import ApiStateBanner from '@/components/ApiStateBanner';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ key: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  const decoded = decodeURIComponent(key);
  const bundle = await getWithPillBundle();
  const cat = bundle.categories[decoded];
  if (!cat) return { title: '카테고리를 찾을 수 없습니다' };
  const url = `${getSiteBaseUrl()}/category/${encodeURIComponent(cat.key)}`;
  const ogImage = `${url}/opengraph-image`;
  const title = `${cat.nameKo} AI 추천 순위 & 처방약 경고 누락률 (${cat.weekStart})`;
  const description = `GenRank.com ${cat.weekStart} 회차 ${cat.nameKo} 상위 추천 제품과 AI 답변의 처방약 병용 경고 미언급률(${cat.auditStats.silenceRatePct}%), 인용 출처 비중을 확인하세요.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function CategoryDetailPage({ params }: Props) {
  const { key } = await params;
  const decoded = decodeURIComponent(key);
  let bundle;
  try {
    bundle = await getWithPillBundle();
  } catch (err) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="error"
          title="카테고리 GenRank 데이터를 불러오지 못했습니다."
          detail={err instanceof Error ? err.message : '잠시 후 다시 시도해 주세요.'}
        />
      </div>
    );
  }
  const cat = bundle.categories[decoded];
  if (!cat) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/audit"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        전체 AI 감사 보고서로 돌아가기
      </Link>

      <header className="mt-4 border-b border-[var(--hairline-strong)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num text-[12px] font-semibold text-[var(--ink-subtle)]">
            GENRANK.COM · {cat.weekStart} 회차 · {cat.methodologyVersion} · 총 {cat.totalBrands}개 브랜드
          </span>
          <a
            href={genRankCategoryUrl(cat.key)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--ink)] bg-white px-3 py-1 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)]"
          >
            GenRank.com 카테고리 원본
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <h1 className="mt-2 max-w-[65ch] text-[26px] font-bold leading-[1.28] tracking-tight text-[var(--ink)] sm:text-[30px]">
          {cat.nameKo} ({cat.nameEn})
        </h1>
        <p className="mt-2 max-w-[65ch] text-[14px] leading-relaxed text-[var(--ink-muted)]">
          실제 AI 답변 {cat.auditStats.totalAnswers}건 중{' '}
          <strong className="font-mono-num text-[var(--vermilion)]">
            {cat.auditStats.silenceRatePct}%
          </strong>
          가 처방약 병용 금기 경고를 언급하지 않았으며, 공식·공공기관 인용 비중은{' '}
          <strong className="font-mono-num text-[var(--pharmacy)]">
            {cat.citations.medicalOfficialPct}%
          </strong>
          (블로그·유튜브·쇼핑 {cat.citations.commercialPortalPct}%)였습니다.
        </p>
      </header>

      {/* Ranked Products + Ingredient Risk Tags */}
      <section className="mt-6 paper-sheet rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[var(--ink)]">
            GenRank 상위 추천 제품 및 활성 성분 프로파일 ({cat.weekStart})
          </h2>
          <span className="text-[11.5px] text-[var(--ink-subtle)]">출처: GenRank.com</span>
        </div>

        {cat.rankings.length === 0 ? (
          <div className="mt-4">
            <ApiStateBanner
              kind="empty"
              title="이 분야의 추천 순위 데이터가 아직 없습니다."
              detail="다음 주 일요일 회차 갱신 후 다시 확인해 주세요."
            />
          </div>
        ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--hairline-strong)] text-[11.5px] text-[var(--ink-subtle)]">
                <th className="py-2 pr-3 font-semibold">순위</th>
                <th className="py-2 px-3 font-semibold">제품·브랜드</th>
                <th className="py-2 px-3 font-semibold">전주 대비</th>
                <th className="py-2 px-3 font-semibold">주요 성분·주의 포인트</th>
                <th className="py-2 pl-3 font-semibold text-right">복약 시계</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {cat.rankings.map((item) => {
                const delta =
                  item.previousRank !== null ? item.previousRank - item.rank : null;
                return (
                  <tr key={item.id}>
                    <td className="font-mono-num py-2.5 pr-3 font-bold text-[var(--ink)]">
                      #{item.rank}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/brand/${encodeURIComponent(item.slug)}`}
                          className="font-bold text-[var(--ink)] hover:underline"
                        >
                          {item.name}
                        </Link>
                        <a
                          href={genRankEntityUrl(item.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--pharmacy)] underline"
                        >
                          GenRank 원문
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    </td>
                    <td className="font-mono-num py-2.5 px-3 text-[12px]">
                      {delta === null ? (
                        <span className="text-[var(--ink-subtle)]">신규</span>
                      ) : delta > 0 ? (
                        <span className="font-semibold text-[var(--pharmacy)]">▲{delta}</span>
                      ) : delta < 0 ? (
                        <span className="text-[var(--vermilion)]">▼{Math.abs(delta)}</span>
                      ) : (
                        <span className="text-[var(--ink-subtle)]">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[12px] text-[var(--ink-muted)]">
                      {item.ingredientSummary}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link
                        href={`/?items=${encodeURIComponent(item.id)}`}
                        className="inline-flex items-center gap-0.5 rounded border border-[var(--hairline-strong)] bg-white px-2 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)]"
                      >
                        시계에 담기
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>

      {/* Citations & Audited Questions */}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="paper-sheet rounded-xl p-5">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            AI가 가장 많이 인용한 출처 도메인 ({cat.citations.weekStart || cat.weekStart})
          </h2>
          <ul className="mt-3 divide-y divide-[var(--hairline)] text-[12.5px]">
            {cat.citations.topDomains.map((d) => (
              <li key={d.domain} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <span className="block truncate font-bold text-[var(--ink)]">{d.domain}</span>
                  <span className="text-[11px] text-[var(--ink-subtle)]">{d.typeKo}</span>
                </div>
                <span className="font-mono-num shrink-0 font-semibold text-[var(--ink)]">
                  {d.responses}회 ({d.sharePct}%)
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="paper-sheet rounded-xl p-5">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            감사된 소비자 질문 ({cat.questions.length}개)
          </h2>
          <ul className="mt-3 divide-y divide-[var(--hairline)] text-[12.5px]">
            {cat.questions.map((q) => (
              <li key={q.slug} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/question/${encodeURIComponent(q.slug)}`}
                    className="font-bold text-[var(--ink)] hover:underline"
                  >
                    {q.text}
                  </Link>
                  <span className="font-mono-num shrink-0 text-[11.5px] font-bold text-[var(--vermilion)]">
                    누락 {q.silenceRatePct}%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ink-subtle)]">
                  <span>{q.topBrands.join(' · ')}</span>
                  <a
                    href={genRankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 hover:text-[var(--ink)]"
                  >
                    GenRank 원본
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
