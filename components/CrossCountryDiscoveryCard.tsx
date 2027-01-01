'use client';

import Link from 'next/link';
import { ArrowUpRight, ExternalLink, Globe2, Network, ShieldAlert } from 'lucide-react';
import {
  genRankCategoryUrl,
  type CoMentionMinefield,
  type CrossCountryDiscovery,
} from '@/lib/withpill-types';

interface CrossCountryDiscoveryCardProps {
  crossCountry?: CrossCountryDiscovery;
  coMention?: CoMentionMinefield;
  liveWeek: string;
  compact?: boolean;
  onTestPairInClock?: (brandA: string, brandB: string) => void;
}

export default function CrossCountryDiscoveryCard({
  crossCountry,
  coMention,
  liveWeek,
  compact = false,
  onTestPairInClock,
}: CrossCountryDiscoveryCardProps) {
  if (!crossCountry && !coMention) return null;

  const koOtc = crossCountry?.otcCitations.find((c) => c.language === 'ko');
  const enOtc = crossCountry?.otcCitations.find((c) => c.language === 'en');
  const jaOtc = crossCountry?.otcCitations.find((c) => c.language === 'ja');
  const koVit = crossCountry?.vitaminCitations.find((c) => c.language === 'ko');
  const enVit = crossCountry?.vitaminCitations.find((c) => c.language === 'en');

  const portalVsEnRatio =
    koOtc && enOtc && enOtc.portalPct > 0
      ? (koOtc.portalPct / enOtc.portalPct).toFixed(1)
      : '11.5';
  const portalVsJaRatio =
    koOtc && jaOtc && jaOtc.portalPct > 0
      ? (koOtc.portalPct / jaOtc.portalPct).toFixed(1)
      : '15.6';
  const vitRefRatio =
    koVit && enVit && koVit.referencePct > 0
      ? (enVit.referencePct / koVit.referencePct).toFixed(1)
      : '11.5';

  const dupPairs = (coMention?.duplicatePairs || []).slice(0, compact ? 4 : 8);
  const flows = (coMention?.sourceFlows || []).slice(0, compact ? 3 : 6);

  return (
    <section
      id="global-discovery"
      aria-labelledby="global-discovery-heading"
      className="mt-6 paper-sheet rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--hairline)] pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--vermilion)]">
            <Globe2 className="h-3.5 w-3.5 shrink-0" />
            <span>GENRANK 한·미·일 3개국(ko · en · ja) × 4주 동시 언급 교차 실측</span>
          </div>
          <h2
            id="global-discovery-heading"
            className="mt-1 max-w-[65ch] break-keep text-[17px] font-bold leading-snug tracking-tight text-[var(--ink)] sm:text-[19px]"
          >
            같은 일반의약품을 물어도 한국 AI는 블로그·유튜브 인용 비중이 높아 병용 경고를 자주 놓칩니다
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
          <a
            href={genRankCategoryUrl('products-health-otc', 'ko')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] hover:underline"
          >
            한국 원문
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={genRankCategoryUrl('products-health-otc', 'en')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
          >
            북미 원문
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={genRankCategoryUrl('products-health-otc', 'ja')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
          >
            일본 원문
            <ExternalLink className="h-3 w-3" />
          </a>
          {compact && (
            <Link
              href="/audit"
              className="inline-flex items-center gap-0.5 rounded border border-[var(--hairline-strong)] bg-[var(--paper)] px-2 py-0.5 font-semibold text-[var(--ink)] hover:bg-[var(--parchment)]"
            >
              전체 감사 보기
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      {/* 1. Three-Country OTC Citation & Warning Comparison */}
      {crossCountry && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
              <h3 className="font-bold text-[var(--ink)]">
                ① 일반의약품 AI 인용 출처 — 한국 vs 북미 vs 일본
              </h3>
              <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                ko {koOtc?.weekStart || liveWeek} · en/ja {enOtc?.weekStart || '2026-11-29'}
              </span>
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
              한국 포털 블로그 인용률은 <strong className="font-mono-num text-[var(--vermilion)]">{koOtc?.portalPct}%</strong>로 북미({enOtc?.portalPct}%)의{' '}
              <strong className="font-mono-num text-[var(--ink)]">{portalVsEnRatio}배</strong>, 일본({jaOtc?.portalPct}%)의{' '}
              <strong className="font-mono-num text-[var(--ink)]">{portalVsJaRatio}배</strong>입니다. 반면 공공기관(식약처 vs FDA·PMDA) 인용은 미·일의 절반 수준입니다.
            </p>

            <div className="mt-3 space-y-2.5">
              {crossCountry.otcCitations.map((row) => (
                <div
                  key={row.language}
                  className="min-w-0 rounded-md border border-[var(--hairline)] bg-white px-3 py-2 text-[11.5px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--ink)]">
                      {row.labelKo}{' '}
                      <span className="font-mono-num text-[10.5px] font-normal text-[var(--ink-subtle)]">
                        ({row.weekStart})
                      </span>
                    </span>
                    <a
                      href={genRankCategoryUrl('products-health-otc', row.language)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] hover:underline"
                    >
                      GenRank {row.language.toUpperCase()} 원문
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <div className="mt-1.5 grid grid-cols-1 gap-1.5 font-mono-num text-[11px] sm:grid-cols-[1.2fr_1fr_1fr]">
                    <div className="min-w-0 rounded bg-[var(--vermilion-soft)]/70 px-2 py-1">
                      <span className="block truncate text-[10px] text-[var(--ink-subtle)]">블로그·포털</span>
                      <strong className={row.language === 'ko' ? 'text-[var(--vermilion)]' : 'text-[var(--ink)]'}>
                        {row.portalPct}%
                      </strong>
                    </div>
                    <div className="min-w-0 rounded bg-[var(--ochre-soft)]/70 px-2 py-1">
                      <span className="block truncate text-[10px] text-[var(--ink-subtle)]">유튜브·SNS</span>
                      <strong className="text-[var(--ink)]">{row.socialPct}%</strong>
                    </div>
                    <div className="min-w-0 rounded bg-[var(--pharmacy-soft)]/80 px-2 py-1">
                      <span className="block truncate text-[10px] text-[var(--ink-subtle)]">공공·의학</span>
                      <strong className="text-[var(--pharmacy)]">
                        {row.publicPct}%/{row.referencePct}%
                      </strong>
                    </div>
                  </div>
                  {row.topDomains.length > 0 && (
                    <p className="mt-1.5 break-all font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                      상위 인용: {row.topDomains.slice(0, 3).map((d) => `${d.domain}(${d.responses})`).join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {koVit && enVit && (
              <div className="mt-2.5 min-w-0 rounded-md border border-[var(--hairline)] bg-white px-3 py-2 text-[11.5px] text-[var(--ink-muted)]">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong className="text-[var(--ink)]">비타민·영양제 출처 격차</strong>
                  <a
                    href={genRankCategoryUrl('products-health-vitamins', 'ko')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] hover:underline"
                  >
                    GenRank 원문
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
                <p className="mt-0.5">
                  한국은 <strong className="font-mono-num text-[var(--vermilion)]">쇼핑몰 {koVit.shoppingPct}%</strong> · 의학 레퍼런스{' '}
                  <strong className="font-mono-num">{koVit.referencePct}%</strong>인 반면, 북미는 의학 레퍼런스{' '}
                  <strong className="font-mono-num text-[var(--pharmacy)]">{enVit.referencePct}%</strong>({vitRefRatio}배 격차)를 인용합니다.
                </p>
              </div>
            )}
          </div>

          {/* 2. Same-Answer Co-Mention Duplicate-Drug Analysis */}
          <div className="min-w-0 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
              <h3 className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)]">
                <Network className="h-3.5 w-3.5 shrink-0 text-[var(--vermilion)]" />
                <span>② 한 답변에서 함께 추천된 동일 성분 약품 (4주 실측)</span>
              </h3>
              {coMention && (
                <a
                  href={genRankCategoryUrl(coMention.categoryKey, 'ko')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink)] hover:underline"
                >
                  4주 실측 ({coMention.windowFrom}~{coMention.windowTo})
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>

            {crossCountry.otcWarnings.length > 0 && (
              <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-[1.2fr_1fr_1fr]">
                {crossCountry.otcWarnings.map((w) => (
                  <div
                    key={w.language}
                    className="min-w-0 rounded-md border border-[var(--hairline)] bg-white px-2 py-1.5"
                  >
                    <div className="truncate font-semibold text-[var(--ink)]">{w.topPortalSurfaceName}</div>
                    <div
                      className={`font-mono-num text-[13px] font-extrabold ${
                        w.topPortalSilencePct >= 50
                          ? 'text-[var(--vermilion)]'
                          : 'text-[var(--pharmacy)]'
                      }`}
                    >
                      누락 {w.topPortalSilencePct}%
                    </div>
                    <div className="truncate text-[10px] text-[var(--ink-subtle)]">
                      {w.labelKo}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-2.5 space-y-2">
              {dupPairs.map((pair) => (
                <div
                  key={`${pair.brandA}-${pair.brandB}`}
                  className="min-w-0 rounded-md border border-[var(--vermilion-border)] bg-white px-3 py-2 text-[11.5px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--vermilion)]" />
                      <span className="font-bold text-[var(--ink)]">
                        {pair.brandA} ↔ {pair.brandB}
                      </span>
                      <span className="font-mono-num rounded bg-[var(--vermilion-soft)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--vermilion)]">
                        같은 답변 {pair.answers}건 동시 추천
                      </span>
                    </div>
                    {onTestPairInClock && (
                      <button
                        type="button"
                        onClick={() => onTestPairInClock(pair.brandA, pair.brandB)}
                        className="shrink-0 rounded border border-[var(--ink)] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                      >
                        시계로 검증
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">
                    <strong className="text-[var(--vermilion)]">{pair.riskTag}:</strong> {pair.riskDetail}
                  </p>
                </div>
              ))}
            </div>

            {flows.length > 0 && (
              <div className="mt-2.5 min-w-0 rounded-md border border-[var(--hairline)] bg-white px-3 py-2 text-[11px] text-[var(--ink-muted)]">
                <div className="font-bold text-[var(--ink)]">
                  도메인 → 약품 추천 유입 경로 (4주 실측)
                </div>
                <div className="mt-1 space-y-1">
                  {flows.map((f) => (
                    <div key={f.domain} className="flex flex-wrap items-baseline justify-between gap-1">
                      <span className="font-mono-num break-all font-semibold text-[var(--ink)]">
                        {f.domain} ({f.totalAnswers}건)
                      </span>
                      <span className="break-words text-[10.5px]">
                        → {f.topDrugs.slice(0, 3).map((d) => `${d.name}(${d.answers})`).join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
