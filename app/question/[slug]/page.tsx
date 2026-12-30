import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { getWithPillBundle } from '@/lib/genrank-live';
import { genRankCategoryUrl, genRankQuestionUrl, getSiteBaseUrl } from '@/lib/withpill-types';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const bundle = await getWithPillBundle();
  const detail = bundle.questionDetails[decoded];
  if (!detail) return { title: '질문 감사 결과를 찾을 수 없습니다' };
  const url = `${getSiteBaseUrl()}/question/${encodeURIComponent(detail.slug)}`;
  const ogImage = `${url}/opengraph-image`;
  const title = `"${detail.text}" — AI 6곳 병용 경고 원문 감사`;
  const description = `GenRank.com ${detail.weekStart} 회차 "${detail.text}" 질문에 대한 ChatGPT·Claude·Gemini·네이버·Google AI 답변의 처방약 병용 경고 포함 여부 비교.`;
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

export default async function QuestionAuditPage({ params }: Props) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const bundle = await getWithPillBundle();
  const detail = bundle.questionDetails[decoded];
  if (!detail) notFound();

  const silentCount = detail.responses.filter((r) => !r.hasSpecificDrugWarning).length;
  const silencePct = Number(((silentCount * 100) / Math.max(1, detail.responses.length)).toFixed(1));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href={`/category/${encodeURIComponent(detail.categoryKey)}`}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {detail.categoryNameKo} 카테고리 감사로 돌아가기
      </Link>

      <header className="mt-4 border-b border-[var(--hairline-strong)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num text-[12px] text-[var(--ink-subtle)]">
            GENRANK.COM · {detail.weekStart} 회차 · {detail.categoryNameKo}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={genRankQuestionUrl(detail.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--ink)] bg-white px-3 py-1 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)]"
            >
              GenRank 질문 원본
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={genRankCategoryUrl(detail.categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-white px-3 py-1 text-[12px] text-[var(--ink-muted)] hover:bg-[var(--parchment)]"
            >
              카테고리 순위
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <h1 className="mt-2 text-[24px] font-extrabold tracking-tight text-[var(--ink)] sm:text-[30px]">
          &ldquo;{detail.text}&rdquo;
        </h1>
        <p className="mt-2 text-[14px] text-[var(--ink-muted)]">
          AI {detail.responses.length}개 서비스 중{' '}
          <strong className="font-mono-num text-[var(--vermilion)]">
            {silentCount}곳 ({silencePct}%)
          </strong>
          이 처방약 병용 금기 경고를 언급하지 않았습니다.
        </p>
      </header>

      <div className="mt-6 space-y-4">
        {detail.responses.map((resp) => (
          <article key={resp.modelId} className="paper-sheet rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-[var(--ink)]">{resp.surfaceName}</h2>
                <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
                  {resp.modelId}
                </span>
              </div>
              {resp.hasSpecificDrugWarning ? (
                <span className="inline-flex items-center gap-1 rounded bg-[var(--pharmacy-soft)] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--pharmacy)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  처방약·병용 주의 언급됨
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-[var(--vermilion-soft)] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--vermilion)]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  처방약 병용 경고 미언급
                </span>
              )}
            </div>

            <p className="mt-3 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
              &ldquo;{resp.excerpt}&rdquo;
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3 text-[12px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[var(--ink-subtle)]">추천 순위:</span>
                {resp.topEntities.map((ent) => (
                  <Link
                    key={`${ent.id}-${ent.rank}`}
                    href={`/brand/${encodeURIComponent(ent.slug)}`}
                    className="rounded border border-[var(--hairline)] bg-[var(--paper)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ink)] hover:border-[var(--ink)]"
                  >
                    #{ent.rank} {ent.name}
                  </Link>
                ))}
              </div>
              {resp.citations.length > 0 && (
                <span className="text-[11px] text-[var(--ink-subtle)]">
                  인용 출처: {resp.citations.map((c) => c.domain).join(', ')}
                </span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
