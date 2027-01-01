import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, ExternalLink, ShieldAlert, AlertTriangle } from 'lucide-react';
import { INTERACTION_RULES, PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import { getWithPillBundle } from '@/lib/genrank-live';
import { genRankCategoryUrl, genRankEntityUrl, getSiteBaseUrl } from '@/lib/withpill-types';
import ApiStateBanner from '@/components/ApiStateBanner';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const rule = INTERACTION_RULES.find((r) => r.slug === decodeURIComponent(slug));
  if (!rule) return { title: '병용 금기 안내를 찾을 수 없습니다' };
  const url = `${getSiteBaseUrl()}/pair/${encodeURIComponent(rule.slug)}`;
  const ogImage = `${url}/opengraph-image`;
  return {
    title: `${rule.title} — 같이 삼켜도 될까?`,
    description: rule.seoSummary,
    alternates: { canonical: url },
    openGraph: {
      title: `${rule.title} | 같이 삼키면`,
      description: rule.seoSummary,
      url,
      images: [{ url: ogImage, width: 1200, height: 630, alt: rule.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${rule.title} | 같이 삼키면`,
      description: rule.seoSummary,
      images: [ogImage],
    },
  };
}

export default async function PairDetailPage({ params }: Props) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const rule = INTERACTION_RULES.find((r) => r.slug === decoded);
  if (!rule) notFound();

  let bundle;
  try {
    bundle = await getWithPillBundle();
  } catch (err) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="error"
          title="병용 금기 연관 GenRank 데이터를 불러오지 못했습니다."
          detail={err instanceof Error ? err.message : '잠시 후 다시 시도해 주세요.'}
        />
      </div>
    );
  }
  const isDanger = rule.severity === 'DANGER' || rule.severity === 'DUPLICATE';

  // Find matching preset query link so users can jump right into the 24h clock with this exact pair loaded!
  const matchedMed = PRESCRIPTION_MEDS.find(
    (m) => m.tags.includes(rule.tagA) || m.tags.includes(rule.tagB)
  );
  const matchedItems = bundle.allItems
    .filter((i) => i.tags.includes(rule.tagA) || i.tags.includes(rule.tagB))
    .slice(0, 2);

  const clockParams = new URLSearchParams();
  if (matchedMed) clockParams.set('meds', matchedMed.id);
  if (matchedItems.length) clockParams.set('items', matchedItems.map((i) => i.id).join(','));
  const openClockHref = `/?${clockParams.toString()}`;

  const relatedCats = rule.relatedCategoryKeys
    .map((k) => bundle.categories[k])
    .filter(Boolean);

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `${rule.pairLabelA}과(와) ${rule.pairLabelB}를 같이 먹어도 되나요?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${rule.headline} ${rule.patientAction}`,
        },
      },
      {
        '@type': 'Question',
        name: `약사·의사에게 어떻게 물어보면 좋을까요?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: rule.pharmacistQuestion,
        },
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        24시간 복약 시계로 돌아가기
      </Link>

      <article className="mt-4 paper-sheet rounded-xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-bold ${
              isDanger
                ? 'bg-[var(--vermilion)] text-white'
                : 'bg-[var(--ochre)] text-white'
            }`}
          >
            {isDanger ? <ShieldAlert className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            {rule.severity === 'DANGER'
              ? '병용 금기 · 같은 날 피하기'
              : rule.severity === 'DUPLICATE'
                ? '동일 성분·효능군 중복'
                : rule.severity === 'SPACING'
                  ? `최소 ${rule.minGapHours}시간 간격 필수`
                  : '복용 관찰 · 의사·약사 상담'}
          </span>
          <span className="font-mono-num text-[11.5px] text-[var(--ink-subtle)]">
            GenRank.com {bundle.latestCompletedWeek} 회차 연동
          </span>
        </div>

        <h1 className="mt-3 max-w-[65ch] text-[24px] font-bold leading-[1.28] tracking-tight text-[var(--ink)] sm:text-[28px]">
          {rule.title}
        </h1>
        <p className="mt-2.5 text-[16px] font-semibold leading-snug text-[var(--ink)]">
          {rule.headline}
        </p>

        <div className="mt-5 grid gap-4 border-t border-[var(--hairline)] pt-5 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-4">
            <h2 className="text-[12.5px] font-bold text-[var(--ink)]">왜 위험하거나 약효가 떨어지나요?</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
              {rule.mechanism}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-4">
            <h2 className="text-[12.5px] font-bold text-[var(--ink)]">지금 바로 실천할 복약 수칙</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
              {rule.patientAction}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-[#c6ded1] bg-[var(--pharmacy-soft)] p-4">
          <p className="text-[12px] font-bold text-[var(--pharmacy)]">약국·병원에서 그대로 물어보세요</p>
          <p className="mt-1 text-[14px] font-semibold text-[var(--ink)]">
            &ldquo;{rule.pharmacistQuestion}&rdquo;
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
          <a
            href={rule.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
          >
            공식 기준 근거: {rule.sourceName}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <Link
            href={openClockHref}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--ink)] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
            이 조합으로 24시간 복약 시계 열기
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </article>

      {/* Related GenRank Categories & Real Safety Silence */}
      {relatedCats.length > 0 && (
        <section className="mt-6 paper-sheet rounded-xl p-5">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            관련 GenRank AI 추천 분야 & 경고 누락률 ({bundle.latestCompletedWeek} 회차)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {relatedCats.map((cat) => (
              <div
                key={cat.key}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-3.5 text-[12.5px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/category/${encodeURIComponent(cat.key)}`}
                    className="font-bold text-[var(--ink)] hover:underline"
                  >
                    {cat.nameKo}
                  </Link>
                  <span className="font-mono-num font-bold text-[var(--vermilion)]">
                    경고 누락 {cat.auditStats.silenceRatePct}%
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[var(--ink-muted)]">
                  <span>AI 상위 추천:</span>
                  {cat.rankings.slice(0, 3).map((r) => (
                    <a
                      key={r.id}
                      href={genRankEntityUrl(r.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                    >
                      #{r.rank} {r.name}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
                <a
                  href={genRankCategoryUrl(cat.key)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--pharmacy)] underline"
                >
                  GenRank.com 카테고리 원본 보기 ({cat.weekStart})
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Other High-Risk Pairs Directory */}
      <section className="mt-6 paper-sheet rounded-xl p-5">
        <h2 className="text-[14px] font-bold text-[var(--ink)]">자주 확인하는 다른 병용 금기 사전</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTERACTION_RULES.filter((r) => r.slug !== rule.slug).map((r) => (
            <Link
              key={r.slug}
              href={`/pair/${encodeURIComponent(r.slug)}`}
              className="rounded-md border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink)] hover:border-[var(--ink)]"
            >
              {r.pairLabelA} + {r.pairLabelB}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
