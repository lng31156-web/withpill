import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, ExternalLink } from 'lucide-react';
import { INTERACTION_RULES, PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import { fetchEntityLiveOverview, getWithPillBundle } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';
import { genRankCategoryUrl, genRankEntityUrl, getSiteBaseUrl } from '@/lib/withpill-types';
import ApiStateBanner from '@/components/ApiStateBanner';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const bundle = await getWithPillBundle();
  const brand = bundle.allItems.find((i) => i.slug === decoded);
  if (!brand) return { title: '제품 안전 프로파일' };
  const url = `${getSiteBaseUrl()}/brand/${encodeURIComponent(brand.slug)}`;
  const ogImage = `${url}/opengraph-image`;
  const title = `${brand.name} — 처방약 병용 주의 & GenRank #${brand.rank} 안전 프로파일`;
  const description = `${brand.name}의 주요 성분(${brand.ingredientSummary})과 함께 삼키면 안 되는 처방약 목록, GenRank.com ${bundle.latestCompletedWeek} 회차 순위를 확인하세요.`;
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

export default async function BrandSafetyPage({ params }: Props) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const callerKey = await readSessionGenRankKey();
  let bundle;
  try {
    bundle = await getWithPillBundle({ callerKey });
  } catch (err) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="error"
          title="브랜드 GenRank 데이터를 불러오지 못했습니다."
          detail={err instanceof Error ? err.message : '잠시 후 다시 시도해 주세요.'}
        />
      </div>
    );
  }
  const brand = bundle.allItems.find((i) => i.slug === decoded);
  if (!brand) notFound();

  const liveOverview = await fetchEntityLiveOverview(decoded, callerKey);

  // Match all DUR interaction rules involving this brand's ingredient tags
  const relatedRules = INTERACTION_RULES.filter(
    (r) => brand.tags.includes(r.tagA) || brand.tags.includes(r.tagB)
  );

  // Find prescription meds that trigger those rules
  const conflictingMeds = PRESCRIPTION_MEDS.filter((med) =>
    relatedRules.some(
      (r) =>
        (med.tags.includes(r.tagA) && brand.tags.includes(r.tagB)) ||
        (med.tags.includes(r.tagB) && brand.tags.includes(r.tagA))
    )
  );

  const cat = bundle.categories[brand.categoryKey];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link
        href={`/category/${encodeURIComponent(brand.categoryKey)}`}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {brand.categoryNameKo} 카테고리 목록으로 돌아가기
      </Link>

      <header className="mt-4 paper-sheet rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num text-[12px] font-semibold text-[var(--pharmacy)]">
            GenRank {brand.categoryNameKo} #{brand.rank} · {bundle.latestCompletedWeek} 회차
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <a
              href={genRankEntityUrl(brand.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[var(--pharmacy)] underline"
            >
              GenRank 브랜드 원문
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={genRankCategoryUrl(brand.categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--ink)] underline"
            >
              분야 순위 원문
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <h1 className="mt-2 max-w-[65ch] text-[26px] font-bold leading-[1.28] tracking-tight text-[var(--ink)] sm:text-[30px]">
          {brand.name}
        </h1>
        <p className="mt-1.5 text-[14px] text-[var(--ink-muted)]">
          <strong>성분·특징:</strong> {brand.ingredientSummary} ({brand.servingLabel})
        </p>

        {liveOverview?.entity?.score_summary && (
          <p className="font-mono-num mt-2 text-[12px] text-[var(--ink-subtle)]">
            실시간 GenRank 4주 포함률:{' '}
            {(Number(liveOverview.entity.score_summary.inclusion_rate_4w || 0) * 100).toFixed(1)}% · 언급{' '}
            {liveOverview.entity.score_summary.mentions_4w}회
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link
            href={`/?items=${encodeURIComponent(brand.id)}${
              conflictingMeds[0] ? `&meds=${encodeURIComponent(conflictingMeds[0].id)}` : ''
            }`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--ink)] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
            내 약통에 담아 24시간 시계 점검하기
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <section className="mt-6 paper-sheet rounded-xl p-5">
        <h2 className="text-[16px] font-bold text-[var(--ink)]">
          {brand.name}과(와) 함께 복용 시 확인해야 할 병용 규칙 ({relatedRules.length}건)
        </h2>

        {relatedRules.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-[var(--pharmacy)]">
            등록된 주요 만성질환 처방약과의 직접 금기 규칙은 없으나, 복용 중인 처방약이 있다면 제품 성분표를
            약사에게 확인하세요.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {relatedRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/pair/${encodeURIComponent(rule.slug)}`}
                    className="text-[14.5px] font-bold text-[var(--ink)] hover:underline"
                  >
                    {rule.title}
                  </Link>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                      rule.severity === 'DANGER' || rule.severity === 'DUPLICATE'
                        ? 'bg-[var(--vermilion)] text-white'
                        : 'bg-[var(--ochre)] text-white'
                    }`}
                  >
                    {rule.severity === 'DANGER'
                      ? '병용 금기'
                      : rule.severity === 'DUPLICATE'
                        ? '성분 중복'
                        : rule.severity === 'SPACING'
                          ? `${rule.minGapHours}시간 간격`
                          : '복용 관찰'}
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] text-[var(--ink-muted)]">{rule.patientAction}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {cat && (
        <section className="mt-6 paper-sheet rounded-xl p-5">
          <p className="text-[13px] text-[var(--ink-muted)]">
            <strong>{cat.nameKo}</strong> 카테고리의 GenRank {cat.weekStart} 회차 AI 답변 중{' '}
            <strong className="font-mono-num text-[var(--vermilion)]">
              {cat.auditStats.silenceRatePct}%
            </strong>
            가 처방약 병용 경고를 언급하지 않았습니다.{' '}
            <Link
              href={`/category/${encodeURIComponent(cat.key)}`}
              className="font-semibold text-[var(--ink)] underline"
            >
              카테고리 전체 감사 보기 →
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
