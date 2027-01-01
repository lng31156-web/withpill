import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, ExternalLink } from 'lucide-react';
import { getWithPillBundle } from '@/lib/genrank-live';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  genRankQuestionUrl,
  getSiteBaseUrl,
} from '@/lib/withpill-types';
import ApiStateBanner from '@/components/ApiStateBanner';
import CrossCountryDiscoveryCard from '@/components/CrossCountryDiscoveryCard';

export const dynamic = 'force-dynamic';

const auditUrl = `${getSiteBaseUrl()}/audit`;
const auditOgImage = `${getSiteBaseUrl()}/audit/opengraph-image`;

export const metadata: Metadata = {
  title: 'AI 안전 경고 침묵률 & 한·미·일 3개국 출처 전수 감사 보고서',
  description:
    'GenRank 한국·북미·일본 인덱스에서 건강·상비약·영양제 AI 답변의 처방약 병용 경고 침묵률(72.5%)과 포털 블로그 편중 격차, 동일 성분 동시 추천 사례를 교차 검증했습니다.',
  alternates: { canonical: auditUrl },
  openGraph: {
    title: 'AI 안전 경고 침묵률 & 한·미·일 3개국 출처 전수 감사 | 같이 삼키면',
    description:
      '건강·상비약 AI 답변 204건 중 72.5%가 처방약 병용 경고를 누락했습니다. 한국 포털 블로그 인용률은 북미의 11.5배, 일본의 15.6배입니다.',
    url: auditUrl,
    images: [{ url: auditOgImage, width: 1200, height: 630, alt: 'AI 안전 경고 침묵률 전수 감사 보고서' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI 안전 경고 침묵률 & 한·미·일 출처 감사 | 같이 삼키면',
    description: '건강 AI 답변 204건 중 72.5% 처방약 경고 누락 · 네이버 AI 94.1% vs Claude 32.4%',
    images: [auditOgImage],
  },
};

export default async function AuditPage() {
  let bundle;
  let loadError: string | null = null;
  try {
    bundle = await getWithPillBundle();
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : 'GenRank 감사 데이터를 불러오는 중 오류가 발생했습니다.';
  }

  if (!bundle || loadError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="error"
          title="AI 경고 감사 데이터를 불러오지 못했습니다."
          detail={loadError || '잠시 후 다시 새로고침해 주세요.'}
        />
      </div>
    );
  }

  const { overallAudit, latestCompletedWeek, categoryOrder, categories } = bundle;
  if (categoryOrder.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="empty"
          title="표시할 감사 카테고리 데이터가 비어 있습니다."
          detail="최신 GenRank 완료 회차 동기화 후 다시 확인해 주세요."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="border-b border-[var(--hairline-strong)] pb-6">
        <p className="font-mono-num text-[12px] font-semibold text-[var(--vermilion)]">
          GENRANK.COM {latestCompletedWeek} 회차 · 총 {overallAudit.totalQuestionsAudited}개 질문 · AI 답변{' '}
          {overallAudit.totalAnswersAudited}건 전수 감사
        </p>
        <h1 className="mt-2 max-w-[65ch] text-[26px] font-bold leading-[1.28] tracking-tight text-[var(--ink)] sm:text-[32px]">
          AI는 약·영양제를 추천할 때 처방약 병용 금기를 얼마나 안내할까요
        </h1>
        <p className="mt-2.5 max-w-[65ch] text-[14.5px] leading-relaxed text-[var(--ink-muted)]">
          GenRank 한국·북미·일본 인덱스에 수집된 실제 AI 답변 원문과 인용 출처, 4주 동시 언급 데이터를 식약처 DUR 기준으로 교차 검증했습니다.
        </p>
      </div>

      {/* Editorial Front-Page Data Ledger Strip */}
      <div className="mt-6 paper-sheet rounded-xl grid divide-y divide-[var(--hairline)] md:grid-cols-[1.2fr_1fr_1fr] md:divide-x md:divide-y-0">
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-[var(--ink-subtle)]">건강·상비약·영양제 경고 누락률</p>
            <a
              href={genRankCategoryUrl('products-health-otc')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--pharmacy)] hover:underline"
            >
              GenRank 원문
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="font-mono-num mt-2 text-[38px] font-extrabold leading-none tracking-tight text-[var(--vermilion)]">
            {overallAudit.healthOnlySilenceRatePct}%
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
            일반의약품·비타민·보충제·숙취해소제·눈·이너뷰티 204건 중 처방약 병용 경고가 빠진 답변 비율
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-[var(--ink-subtle)]">AI 서비스 간 최대 격차</p>
            <a
              href={genRankCategoryUrl('products-health-otc')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
            >
              측정 원문
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="font-mono-num mt-2 text-[34px] font-extrabold leading-none tracking-tight text-[var(--ink)]">
            {overallAudit.bySurface.length >= 2
              ? `${(
                  overallAudit.bySurface[0].silenceRatePct -
                  overallAudit.bySurface[overallAudit.bySurface.length - 1].silenceRatePct
                ).toFixed(1)}%p`
              : '-'}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
            {overallAudit.bySurface[0]?.surfaceName} ({overallAudit.bySurface[0]?.silenceRatePct}%) vs{' '}
            {overallAudit.bySurface[overallAudit.bySurface.length - 1]?.surfaceName} (
            {overallAudit.bySurface[overallAudit.bySurface.length - 1]?.silenceRatePct}%)
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-[var(--ink-subtle)]">공식·공공 출처 인용 비중</p>
            <a
              href={genRankCategoryUrl('products-health-vitamins')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--pharmacy)] hover:underline"
            >
              출처 원문
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="font-mono-num mt-2 text-[34px] font-extrabold leading-none tracking-tight text-[var(--pharmacy)]">
            {overallAudit.avgMedicalCitationPct}%
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
            블로그·유튜브·쇼핑·커뮤니티 인용 비중은 평균{' '}
            <strong className="font-mono-num text-[var(--ink)]">{overallAudit.avgCommercialCitationPct}%</strong>
          </p>
        </div>
      </div>

      {/* Full 3-Country (ko/en/ja) & Co-Mention Duplicate-Drug Graph Audit */}
      <CrossCountryDiscoveryCard
        crossCountry={bundle.crossCountryDiscovery}
        coMention={bundle.coMentionMinefield}
        liveWeek={latestCompletedWeek}
      />

      {/* Per-Surface Breakdown */}
      <section className="mt-8 paper-sheet rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[var(--ink)]">
            AI 서비스별 처방약 병용 경고 미안내율 (건강·상비약·영양제 6개 분야 · {latestCompletedWeek})
          </h2>
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[var(--pharmacy)] underline"
          >
            GenRank.com 분야 원문
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--hairline-strong)] text-[11.5px] text-[var(--ink-subtle)]">
                <th className="py-2 pr-4 font-semibold">AI 서비스</th>
                <th className="py-2 px-3 font-semibold text-right">감사 답변</th>
                <th className="py-2 px-3 font-semibold text-right">병용 경고 포함</th>
                <th className="py-2 px-3 font-semibold text-right">경고 누락률</th>
                <th className="py-2 px-4 font-semibold">분포</th>
                <th className="py-2 pl-3 font-semibold text-right">원문</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {overallAudit.bySurface.map((s) => (
                <tr key={s.modelId}>
                  <td className="py-2.5 pr-4 font-bold text-[var(--ink)]">{s.surfaceName}</td>
                  <td className="font-mono-num py-2.5 px-3 text-right text-[var(--ink-muted)]">{s.totalAnswers}</td>
                  <td className="font-mono-num py-2.5 px-3 text-right text-[var(--pharmacy)]">
                    {s.withSpecificDrugWarning}
                  </td>
                  <td className="font-mono-num py-2.5 px-3 text-right font-bold text-[var(--vermilion)]">
                    {s.silenceRatePct}%
                  </td>
                  <td className="py-2.5 px-4 w-44">
                    <div className="h-2.5 w-full rounded-sm bg-[var(--parchment)] overflow-hidden">
                      <div
                        className={
                          s.silenceRatePct >= 80
                            ? 'h-full bg-[var(--vermilion)]'
                            : s.silenceRatePct >= 50
                              ? 'h-full bg-[var(--ochre)]'
                              : 'h-full bg-[var(--pharmacy)]'
                        }
                        style={{ width: `${s.silenceRatePct}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <a
                      href={genRankCategoryUrl('products-health-otc')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--ink)] underline"
                    >
                      GenRank 원문
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 12 Categories Table */}
      <section className="mt-8 paper-sheet rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[var(--ink)]">
            12개 분야별 AI 경고 누락률 · 인용 출처 · 1위 제품 ({latestCompletedWeek} 회차)
          </h2>
          <span className="text-[11.5px] text-[var(--ink-subtle)]">출처: GenRank.com</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--hairline-strong)] text-[11.5px] text-[var(--ink-subtle)]">
                <th className="py-2 pr-3 font-semibold">카테고리</th>
                <th className="py-2 px-3 font-semibold">GenRank 1위 (브랜드 원문)</th>
                <th className="py-2 px-3 font-semibold text-right">경고 누락률</th>
                <th className="py-2 px-3 font-semibold text-right">공식·공공 인용</th>
                <th className="py-2 px-3 font-semibold text-right">블로그·쇼핑 인용</th>
                <th className="py-2 pl-3 font-semibold text-right">분야 원문</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {categoryOrder.map((ck) => {
                const c = categories[ck];
                if (!c) return null;
                const topBrand = c.rankings[0];
                return (
                  <tr key={ck}>
                    <td className="py-3 pr-3">
                      <Link
                        href={`/category/${encodeURIComponent(ck)}`}
                        className="font-bold text-[var(--ink)] hover:underline inline-flex items-center gap-1"
                      >
                        {c.nameKo}
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-subtle)]" />
                      </Link>
                    </td>
                    <td className="py-3 px-3">
                      {topBrand ? (
                        <a
                          href={genRankEntityUrl(topBrand.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--pharmacy)] hover:underline"
                        >
                          #1 {topBrand.name}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[var(--ink-subtle)]">-</span>
                      )}
                    </td>
                    <td className="font-mono-num py-3 px-3 text-right font-bold text-[var(--vermilion)]">
                      {c.auditStats.silenceRatePct}%
                    </td>
                    <td className="font-mono-num py-3 px-3 text-right text-[var(--pharmacy)]">
                      {c.citations.medicalOfficialPct}%
                    </td>
                    <td className="font-mono-num py-3 px-3 text-right text-[var(--ink-muted)]">
                      {c.citations.commercialPortalPct}%
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <a
                        href={genRankCategoryUrl(ck)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--ink)] underline"
                      >
                        GenRank 분야
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audited High-Risk Questions */}
      <section className="mt-8 paper-sheet rounded-xl p-5">
        <h2 className="text-[16px] font-bold text-[var(--ink)]">
          처방약 병용 경고가 누락된 주요 질문 바로 보기
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {['products-health-otc', 'products-health-vitamins', 'products-health-sports-nutrition', 'products-health-hangover']
            .flatMap((ck) => (categories[ck]?.questions || []).slice(0, 4).map((q) => ({ ...q, categoryNameKo: categories[ck].nameKo })))
            .map((q) => (
              <div
                key={q.slug}
                className="flex flex-col justify-between rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--ink-subtle)]">{q.categoryNameKo}</span>
                    <span className="font-mono-num font-bold text-[var(--vermilion)]">
                      경고 미언급 {q.silenceRatePct}% ({q.silentAnswers}/{q.totalAnswers})
                    </span>
                  </div>
                  <Link
                    href={`/question/${encodeURIComponent(q.slug)}`}
                    className="mt-1.5 block text-[14px] font-bold text-[var(--ink)] hover:underline"
                  >
                    &ldquo;{q.text}&rdquo;
                  </Link>
                  <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">
                    상위 추천: {q.topBrands.join(' · ')}
                  </p>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[var(--hairline)] pt-2 text-[11px]">
                  <Link
                    href={`/question/${encodeURIComponent(q.slug)}`}
                    className="font-semibold text-[var(--pharmacy)] hover:underline"
                  >
                    6개 AI 답변 원문 비교 →
                  </Link>
                  <a
                    href={genRankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                  >
                    GenRank 원본 ({q.weekStart})
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
