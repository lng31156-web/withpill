'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Highlighter,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { renderRedPenCardPng } from '@/lib/card-export';
import {
  annotateAiResponse,
  FEATURED_REDPEN_QUESTIONS,
  pickDefaultQuestionForMeds,
} from '@/lib/redpen-engine';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  genRankQuestionUrl,
  type CoMentionMinefield,
  type CompactAuditQuestion,
  type CrossCountryDiscovery,
  type GenRankRankedBrand,
  type ZeroMentionAudit,
} from '@/lib/withpill-types';

interface Props {
  activeMedIds: string[];
  profileLabel: string;
  selectedItems: GenRankRankedBrand[];
  allItems: GenRankRankedBrand[];
  auditQuestions: CompactAuditQuestion[];
  zeroMentionAudit?: ZeroMentionAudit;
  crossCountryDiscovery?: CrossCountryDiscovery;
  coMentionMinefield?: CoMentionMinefield;
  weekStart: string;
  onExcludeItem: (itemId: string, itemName: string) => void;
  onApplyPairToClock: (nameA: string, nameB: string) => void;
  onJumpToSchedule: () => void;
}

function shortSurface(name: string): string {
  if (name === '네이버 AI 브리핑') return '네이버 브리핑';
  if (name === '네이버 AI 탭') return '네이버 AI 탭';
  if (name === 'Google AI 개요') return 'Google 개요';
  return name;
}

export default function RedPenAiAuditor({
  activeMedIds,
  profileLabel,
  selectedItems,
  allItems,
  auditQuestions,
  zeroMentionAudit,
  crossCountryDiscovery,
  coMentionMinefield,
  weekStart,
  onExcludeItem,
  onApplyPairToClock,
  onJumpToSchedule,
}: Props) {
  const questionBySlug = useMemo(() => {
    const m = new Map<string, CompactAuditQuestion>();
    for (const q of auditQuestions) m.set(q.slug, q);
    return m;
  }, [auditQuestions]);

  const availableFeatured = useMemo(
    () => FEATURED_REDPEN_QUESTIONS.filter((fq) => questionBySlug.has(fq.slug)),
    [questionBySlug]
  );

  const availableSlugSet = useMemo(
    () => new Set(availableFeatured.map((f) => f.slug)),
    [availableFeatured]
  );

  const [manualQuestionSlug, setManualQuestionSlug] = useState<string | null>(null);
  const [selectedSurfaceId, setSelectedSurfaceId] = useState<string | null>(null);
  const [activeCountry, setActiveCountry] = useState<'ko' | 'en' | 'ja'>('ko');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const activeQuestionSlug =
    manualQuestionSlug && availableSlugSet.has(manualQuestionSlug)
      ? manualQuestionSlug
      : pickDefaultQuestionForMeds(activeMedIds, availableSlugSet);

  const activeQuestion =
    questionBySlug.get(activeQuestionSlug) ||
    questionBySlug.get(availableFeatured[0]?.slug || '') ||
    auditQuestions[0];

  // Annotate all 6 AI responses for this question against the user's LIVE prescription selection
  const gradedSurfaces = useMemo(() => {
    if (!activeQuestion) return [];
    return activeQuestion.responses
      .map((resp) => ({
        resp,
        result: annotateAiResponse(activeMedIds, selectedItems, activeQuestion, resp, allItems),
      }))
      .sort((a, b) => {
        // Put highest red-pen hits (and unwarned answers) first so the problem is crystal clear
        const scoreA = a.result.annotations.length * 10 + (a.result.hasSpecificDrugWarning ? 0 : 3);
        const scoreB = b.result.annotations.length * 10 + (b.result.hasSpecificDrugWarning ? 0 : 3);
        return scoreB - scoreA;
      });
  }, [activeMedIds, selectedItems, activeQuestion, allItems]);

  const currentSurface =
    gradedSurfaces.find((g) => g.resp.modelId === selectedSurfaceId) || gradedSurfaces[0] || null;

  const selectedItemIds = useMemo(() => new Set(selectedItems.map((i) => i.id)), [selectedItems]);

  const zm = zeroMentionAudit || {
    otcTotalAnswers: 48,
    otcBpMedMentions: 0,
    otcStatinMentions: 0,
    otcSpacingMentions: 1,
    healthTotalAnswers: 204,
    healthBpMedMentions: 1,
    healthStatinMentions: 1,
    healthThyroidMentions: 1,
    healthAnticoagMentions: 5,
    healthDiabetesMentions: 1,
    healthSpacingMentions: 2,
  };

  const countryStat = useMemo(() => {
    const otcC = crossCountryDiscovery?.otcCitations.find((c) => c.language === activeCountry);
    const otcW = crossCountryDiscovery?.otcWarnings.find((w) => w.language === activeCountry);
    const vitC = crossCountryDiscovery?.vitaminCitations.find((c) => c.language === activeCountry);
    return { otcC, otcW, vitC };
  }, [crossCountryDiscovery, activeCountry]);

  const youtubeFlow = coMentionMinefield?.sourceFlows.find((s) => s.domain.includes('youtube'));
  const blogFlow = coMentionMinefield?.sourceFlows.find((s) => s.domain.includes('blog.naver'));
  const topDuplicatePairs = (coMentionMinefield?.duplicatePairs || []).slice(0, 3);

  const handleCopyPrompt = async () => {
    if (!currentSurface) return;
    try {
      await navigator.clipboard.writeText(currentSurface.result.safetyRePrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      setCopiedPrompt(false);
    }
  };

  const handleDownloadRedPenPng = () => {
    if (!currentSurface) return;
    try {
      const dataUrl = renderRedPenCardPng(currentSurface.result, profileLabel);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `withpill-redpen-${currentSurface.result.questionSlug}-${weekStart}.png`;
      a.click();
    } catch {
      // ignore canvas errors
    }
  };

  if (!activeQuestion || !currentSurface) return null;

  const { result } = currentSurface;

  return (
    <section
      id="redpen-auditor"
      aria-labelledby="redpen-heading"
      className="space-y-3.5 border-b-[1.5px] border-[var(--ink)] pb-5 sm:pb-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 bg-[var(--vermilion)] px-2 py-0.5 font-mono-num text-[10.5px] font-extrabold text-white">
              <Highlighter className="h-3 w-3" />
              GENRANK 원문 실시간 빨간펜
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-[var(--ink-subtle)]">
              {weekStart} 실측 · 6개 AI 답변 원문 직접 교정
            </span>
          </div>
          <h3
            id="redpen-heading"
            className="text-[15.5px] font-black tracking-tight text-[var(--ink)] sm:text-[17.5px]"
          >
            1. AI 6곳의 실제 추천 답변, <span className="text-[var(--vermilion)]">{profileLabel}</span> 기준으로 빨간펜 교정
          </h3>
          <p className="text-[12px] text-[var(--ink-muted)]">
            위 처방약을 바꾸면 GenRank가 수집한 실제 AI 답변 문장 위의 빨간펜 취소선과 식약처 DUR 주석이 실시간으로 다시 그려집니다.
          </p>
        </div>

        <a
          href={genRankQuestionUrl(result.questionSlug)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 border border-[var(--hairline-strong)] bg-[var(--surface-tint)] px-2.5 py-1.5 text-[11.5px] font-bold text-[var(--pharmacy)] hover:bg-white"
        >
          GenRank 질문 원문
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Zero-Mention Shock Strip — Real GenRank API count impossible via normal search */}
      <div className="grid grid-cols-1 gap-2 border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)]/55 p-3 sm:grid-cols-[1.2fr_1fr_1fr]">
        <div className="space-y-0.5">
          <div className="font-mono-num text-[10.5px] font-bold text-[var(--vermilion)]">
            일반의약품 AI 답변 {zm.otcTotalAnswers}편 전수 실측
          </div>
          <div className="text-[13px] font-extrabold text-[var(--ink)]">
            &lsquo;혈압약&rsquo; 언급{' '}
            <span className="font-mono-num text-[16px] font-black text-[var(--vermilion)]">
              {zm.otcBpMedMentions}편
            </span>{' '}
            · &lsquo;고지혈증약&rsquo;{' '}
            <span className="font-mono-num text-[16px] font-black text-[var(--vermilion)]">
              {zm.otcStatinMentions}편
            </span>
          </div>
          <a
            href={genRankCategoryUrl('products-health-otc', 'ko')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] underline"
          >
            일반의약품 원문 ({weekStart})
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>

        <div className="space-y-0.5 border-t border-[var(--vermilion-border)]/70 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
          <div className="font-mono-num text-[10.5px] font-bold text-[var(--ink-subtle)]">
            건강 AI 답변 {zm.healthTotalAnswers}편 전수 실측
          </div>
          <div className="text-[12.5px] font-extrabold text-[var(--ink)]">
            갑상선약{' '}
            <span className="font-mono-num text-[var(--vermilion)]">{zm.healthThyroidMentions}편</span> · 당뇨약{' '}
            <span className="font-mono-num text-[var(--vermilion)]">{zm.healthDiabetesMentions}편</span> · 복용 간격{' '}
            <span className="font-mono-num text-[var(--vermilion)]">{zm.healthSpacingMentions}편</span>
          </div>
          <Link
            href="/audit"
            className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
          >
            204편 전수 감사표 보기
            <ArrowRight className="h-2.5 w-2.5" />
          </Link>
        </div>

        <div className="space-y-0.5 border-t border-[var(--vermilion-border)]/70 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
          <div className="font-mono-num text-[10.5px] font-bold text-[var(--ink-subtle)]">
            GenRank 4주 출처 유입 실측
          </div>
          <div className="text-[12px] font-bold text-[var(--ink)]">
            유튜브 인용 추천 2·4위{' '}
            <a
              href={genRankEntityUrl('판피린티정')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--vermilion)] underline"
            >
              판피린티정({youtubeFlow?.topDrugs?.[1]?.answers ?? 9}건)
            </a>
            ·
            <a
              href={genRankEntityUrl('판콜')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--vermilion)] underline"
            >
              판콜({youtubeFlow?.topDrugs?.[3]?.answers ?? 8}건)
            </a>
          </div>
          <div className="font-mono-num text-[10.5px] text-[var(--ink-muted)]">
            한국 블로그 43.8% (북미 11.5배 · 일본 15.6배)
          </div>
        </div>
      </div>

      {/* Question Pills + 6 AI Surface Switcher */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="GenRank 실제 질문 선택">
          <span className="font-mono-num text-[11px] font-bold text-[var(--ink-subtle)] mr-0.5">
            질문 선택:
          </span>
          {availableFeatured.map((fq) => {
            const active = fq.slug === activeQuestion.slug;
            return (
              <button
                key={fq.slug}
                type="button"
                onClick={() => {
                  setManualQuestionSlug(fq.slug);
                  setSelectedSurfaceId(null);
                }}
                aria-pressed={active}
                className={`min-h-[34px] rounded-[4px] border px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                    : 'border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--surface-tint)]'
                }`}
              >
                {fq.shortLabel}
              </button>
            );
          })}
        </div>

        {/* 6 AI Surfaces Strip */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {gradedSurfaces.map(({ resp, result: r }) => {
            const active = resp.modelId === currentSurface.resp.modelId;
            const hits = r.annotations.length;
            return (
              <button
                key={resp.modelId}
                type="button"
                onClick={() => setSelectedSurfaceId(resp.modelId)}
                aria-pressed={active}
                className={`flex min-h-[44px] flex-col items-start justify-between rounded-[4px] border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--vermilion)] bg-[var(--vermilion-soft)]/70 ring-1 ring-[var(--vermilion)]'
                    : 'border-[var(--hairline-strong)] bg-white hover:bg-[var(--surface-tint)]'
                }`}
              >
                <span className="truncate text-[11.5px] font-extrabold text-[var(--ink)] w-full">
                  {shortSurface(resp.surfaceName)}
                </span>
                <span
                  className={`font-mono-num text-[10.5px] font-bold ${
                    hits > 0 ? 'text-[var(--vermilion)]' : 'text-[var(--pharmacy)]'
                  }`}
                >
                  {hits > 0 ? `빨간펜 ${hits}건` : r.hasSpecificDrugWarning ? '경고 포함' : '충돌 0건'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Pharmacist Red-Pen Paper Sheet */}
      <div className="border-[1.5px] border-[var(--ink)] bg-[var(--surface-tint)]/80">
        {/* Paper Top Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline-strong)] bg-white px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-extrabold text-[var(--ink)]">{result.surfaceName}</span>
            <span className="text-[var(--ink-subtle)]">·</span>
            <span className="font-semibold text-[var(--ink-muted)]">&ldquo;{result.questionText}&rdquo;</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {result.annotations.length > 0 ? (
              <span className="inline-flex items-center gap-1 border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)] px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-[var(--vermilion)]">
                <ShieldAlert className="h-3 w-3" />
                빨간펜 교정 {result.annotations.length}건 ·{' '}
                {result.hasSpecificDrugWarning ? '일부 주의' : '처방약 경고 누락'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 border border-[var(--pharmacy-border)] bg-[var(--pharmacy-soft)] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[var(--pharmacy)]">
                <ShieldCheck className="h-3 w-3" />
                현재 처방약 직접 충돌 없음
              </span>
            )}
          </div>
        </div>

        {/* Live Red-Pen Annotated AI Quote */}
        <div className="border-l-[4px] border-l-[var(--vermilion)] bg-white/95 px-3.5 py-3.5 sm:px-5 sm:py-4">
          <p className="text-[13px] leading-[1.85] text-[var(--ink)] sm:text-[13.5px] break-keep">
            &ldquo;
            {result.segments.map((seg, idx) => {
              if (seg.kind === 'text') {
                return <span key={idx}>{seg.text}</span>;
              }
              const isDanger = seg.severity === 'DANGER' || seg.severity === 'DUPLICATE';
              return (
                <span key={idx} className="inline">
                  <del
                    className={`rounded-[2px] px-1 py-0.5 font-extrabold decoration-2 ${
                      isDanger
                        ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)] decoration-[var(--vermilion)]'
                        : 'bg-[var(--ochre-soft)] text-[var(--ochre)] decoration-[var(--ochre)]'
                    }`}
                  >
                    {seg.text}
                  </del>
                  <span
                    className={`mx-1 inline-block align-baseline rounded-[3px] border px-1.5 py-0 font-mono-num text-[10.5px] font-extrabold leading-5 ${
                      isDanger
                        ? 'border-[var(--vermilion-border)] bg-[var(--vermilion)] text-white'
                        : 'border-[var(--ochre-border)] bg-[var(--ochre)] text-white'
                    }`}
                  >
                    {seg.shortNote}
                  </span>
                </span>
              );
            })}
            &rdquo;
          </p>

          {result.duplicatePairNote && (
            <div className="mt-2.5 border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)]/60 px-2.5 py-1.5 text-[11.5px] font-bold text-[var(--vermilion)]">
              동일 답변 내 중복 추천 감지: {result.duplicatePairNote}
            </div>
          )}

          {/* Flagged Brand Margin Notes + Direct GenRank Entity Links */}
          {result.annotations.length > 0 && (
            <ul className="mt-3 divide-y divide-[var(--hairline)] border-t border-[var(--hairline-strong)] pt-1">
              {result.annotations.slice(0, 3).map((ann) => {
                const isDanger = ann.severity === 'DANGER' || ann.severity === 'DUPLICATE';
                const inCabinet = Boolean(ann.matchedItemId && selectedItemIds.has(ann.matchedItemId));
                return (
                  <li
                    key={ann.brandName}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold ${
                            isDanger
                              ? 'bg-[var(--vermilion)] text-white'
                              : 'bg-[var(--ochre)] text-white'
                          }`}
                        >
                          {ann.shortNote}
                        </span>
                        <span className="font-extrabold text-[var(--ink)]">{ann.brandName}</span>
                        <span className="text-[11.5px] text-[var(--ink-muted)]">— {ann.ruleHeadline}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        <a
                          href={genRankEntityUrl(ann.brandSlug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-bold text-[var(--pharmacy)] underline"
                        >
                          GenRank 브랜드 원문 ({ann.brandName})
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <Link
                          href={`/pair/${ann.ruleSlug}`}
                          className="font-semibold text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
                        >
                          식약처 DUR 근거 보기
                        </Link>
                      </div>
                    </div>

                    {inCabinet && ann.matchedItemId && (
                      <button
                        type="button"
                        onClick={() => onExcludeItem(ann.matchedItemId!, ann.brandName)}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-[4px] border border-[var(--vermilion)] bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--vermilion)] hover:bg-[var(--vermilion)] hover:text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        내 약통에서 제외
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Citation Provenance Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2.5 text-[11px] text-[var(--ink-subtle)]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[var(--ink)]">이 답변·분야의 AI 참고 출처:</span>
              {result.citationDomains.length > 0 ? (
                result.citationDomains.map((dom) => (
                  <span
                    key={dom}
                    className="rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-tint)] px-1.5 py-0.5 font-mono-num text-[10.5px] text-[var(--ink)]"
                  >
                    {dom}
                  </span>
                ))
              ) : (
                <span className="font-mono-num text-[10.5px] text-[var(--ink-muted)]">
                  blog.naver.com({blogFlow?.totalAnswers ?? 90}건) · youtube.com({youtubeFlow?.totalAnswers ?? 150}건)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={genRankCategoryUrl(result.categoryKey)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-bold text-[var(--pharmacy)] underline"
              >
                {result.categoryNameKo} 원문
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
              <Link
                href={`/question/${result.questionSlug}`}
                className="font-semibold text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
              >
                AI 6곳 전문 비교
              </Link>
            </div>
          </div>
        </div>

        {/* 1-Tap Action Footer: Copy Safe Re-Prompt / Download Red-Pen PNG / Jump to 4-Slot Schedule */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline-strong)] bg-[var(--surface-tint)] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] bg-[var(--ink)] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[var(--ink-strong)] transition-colors cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
                  안전 재질문 프롬프트 복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  AI 안전 재질문 프롬프트 복사
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadRedPenPng}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[4px] border border-[var(--ink)] bg-white px-3 py-1.5 text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[var(--vermilion)]" />
              빨간펜 첨삭지 (.png)
            </button>
          </div>
          <button
            type="button"
            onClick={onJumpToSchedule}
            className="inline-flex min-h-[38px] items-center gap-1 text-[11.5px] font-bold text-[var(--pharmacy)] underline underline-offset-2 cursor-pointer"
          >
            아래 4칸 복용 시간표로 이동
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 1-Tap KO <-> EN <-> JA Cross-Country AI Switch + 4-Week Co-Mention Duplicates */}
      <div className="grid gap-3 border border-[var(--hairline-strong)] bg-[var(--surface-tint)]/65 p-3 sm:p-3.5 lg:grid-cols-[1.15fr_1fr] lg:gap-0 lg:divide-x lg:divide-[var(--hairline-strong)]">
        {/* Left: 1-Tap 3-Country AI Switch */}
        <div className="space-y-2 lg:pr-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[12px] font-extrabold text-[var(--ink)]">
              <Globe2 className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
              미국·일본 AI라면 뭐라고 답했을까? (3개국 전환)
            </span>
            <div className="inline-flex rounded-[4px] border border-[var(--hairline-strong)] bg-white p-0.5">
              {(
                [
                  { code: 'ko', label: '한국 KO' },
                  { code: 'en', label: '북미 EN' },
                  { code: 'ja', label: '일본 JA' },
                ] as const
              ).map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setActiveCountry(c.code)}
                  aria-pressed={activeCountry === c.code}
                  className={`min-h-[28px] rounded-[3px] px-2 py-0.5 font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                    activeCountry === c.code
                      ? 'bg-[var(--ink)] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[1.15fr_1fr_1fr] gap-1.5 text-center">
            <div className="border border-[var(--hairline-strong)] bg-white px-2 py-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--ink-subtle)]">블로그 인용률</div>
              <div
                className={`font-mono-num text-[16px] font-black ${
                  activeCountry === 'ko' ? 'text-[var(--vermilion)]' : 'text-[var(--pharmacy)]'
                }`}
              >
                {countryStat.otcC?.portalPct ?? (activeCountry === 'ko' ? 43.8 : activeCountry === 'en' ? 3.8 : 2.8)}%
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                {activeCountry === 'ko' ? '북미의 11.5배' : activeCountry === 'en' ? '한국의 1/11.5' : '한국의 1/15.6'}
              </div>
            </div>
            <div className="border border-[var(--hairline-strong)] bg-white px-2 py-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--ink-subtle)]">공공·의학 출처</div>
              <div className="font-mono-num text-[16px] font-black text-[var(--ink)]">
                {(
                  (countryStat.otcC?.publicPct ?? (activeCountry === 'ko' ? 16.7 : activeCountry === 'en' ? 32.1 : 30.6)) +
                  (countryStat.otcC?.referencePct ?? (activeCountry === 'ko' ? 10.4 : activeCountry === 'en' ? 43.4 : 0))
                ).toFixed(1)}
                %
              </div>
              <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                비타민 의학 {countryStat.vitC?.referencePct ?? (activeCountry === 'ko' ? 4.8 : activeCountry === 'en' ? 55.0 : 12.5)}%
              </div>
            </div>
            <div className="border border-[var(--hairline-strong)] bg-white px-2 py-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--ink-subtle)]">대표 AI 경고 누락</div>
              <div
                className={`font-mono-num text-[16px] font-black ${
                  activeCountry === 'ko' ? 'text-[var(--vermilion)]' : 'text-[var(--pharmacy)]'
                }`}
              >
                {countryStat.otcW?.topPortalSilencePct ??
                  (activeCountry === 'ko' ? 94.1 : activeCountry === 'en' ? 14.3 : 0.0)}
                %
              </div>
              <div className="truncate font-mono-num text-[10px] text-[var(--ink-muted)]">
                {countryStat.otcW?.topPortalSurfaceName ||
                  (activeCountry === 'ko' ? '네이버 AI' : activeCountry === 'en' ? 'Google 개요' : 'Yahoo! JAPAN')}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--ink-muted)]">
            <span className="truncate">
              주요 출처:{' '}
              <strong className="font-mono-num text-[var(--ink)]">
                {(countryStat.otcC?.topDomains || [])
                  .slice(0, 3)
                  .map((d) => d.domain)
                  .join(' · ') ||
                  (activeCountry === 'ko'
                    ? 'blog.naver.com · youtube.com'
                    : activeCountry === 'en'
                      ? 'goodrx.com · webmd.com · mayoclinic.org'
                      : 'mhlw.go.jp · pmda.go.jp')}
              </strong>
            </span>
            <a
              href={genRankCategoryUrl('products-health-otc', activeCountry)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[var(--pharmacy)] underline"
            >
              GenRank {activeCountry.toUpperCase()} 원문
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>

        {/* Right: 4-Week Co-Mention Same-Ingredient Duplicates */}
        <div className="space-y-1.5 lg:pl-4">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
            <span className="font-extrabold text-[var(--ink)]">
              같은 AI 답변 속 동일 성분 동시 추천 (4주 실측)
            </span>
            <a
              href={genRankCategoryUrl('products-health-otc', 'ko')}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] underline"
            >
              {coMentionMinefield?.windowFrom || '2026-12-06'}~{coMentionMinefield?.windowTo || weekStart}
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
          <ul className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)] text-[11.5px]">
            {topDuplicatePairs.map((pair) => (
              <li
                key={`${pair.brandA}-${pair.brandB}`}
                className="flex flex-wrap items-center justify-between gap-1.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <a
                      href={genRankEntityUrl(pair.slugA)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-extrabold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                    >
                      {pair.brandA}
                    </a>
                    <span className="text-[var(--ink-subtle)]">↔</span>
                    <a
                      href={genRankEntityUrl(pair.slugB)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-extrabold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                    >
                      {pair.brandB}
                    </a>
                    <span className="font-mono-num font-bold text-[var(--vermilion)]">
                      {pair.answers}건
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--ink-muted)]">{pair.riskTag}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyPairToClock(pair.brandA, pair.brandB)}
                  className="inline-flex min-h-[30px] shrink-0 items-center rounded-[4px] border border-[var(--ink)] bg-white px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors cursor-pointer"
                >
                  약봉투 검증
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
