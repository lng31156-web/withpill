'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bookmark,
  Download,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AiSurfaceGrade, PersonalizedAiReport } from '@/lib/ai-report-card';
import { renderAiReportCardPng } from '@/lib/card-export';
import { genRankCategoryUrl, genRankEntityUrl, genRankQuestionUrl } from '@/lib/withpill-types';

interface AiSafetyReportCardProps {
  report: PersonalizedAiReport;
  countdown: string;
  onSaveCabinet: () => void;
  onToast: (msg: string) => void;
}

function gradeToneColor(grade: AiSurfaceGrade['grade']): string {
  if (grade === 'A' || grade === 'B') return 'text-[var(--pharmacy)]';
  if (grade === 'C') return 'text-[var(--ochre)]';
  return 'text-[var(--vermilion)]';
}

function withGwaWa(label: string): string {
  const trimmed = label.trim();
  const last = trimmed.charCodeAt(trimmed.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return (last - 0xac00) % 28 !== 0 ? `${trimmed}과` : `${trimmed}와`;
  }
  return `${trimmed}와`;
}

/**
 * Tear-Off Bottom Section of the Pharmacy Envelope (.rx-tear):
 * Editorial 6-column hairline grade strip + left-accented verbatim smoking-gun receipt
 * with direct GenRank /q/, /e/, /c/ source links and 1-click shareable PNG export.
 */
export default function AiSafetyReportCard({
  report,
  countdown,
  onSaveCabinet,
  onToast,
}: AiSafetyReportCardProps) {
  const defaultFocusModelId = useMemo(() => {
    const worstUnwarned = [...report.surfaces]
      .reverse()
      .find((s) => s.unwarnedConflictRecs > 0 && s.worstReceipt);
    return worstUnwarned?.modelId || report.riskiestSurface?.modelId || report.surfaces[0]?.modelId || '';
  }, [report]);

  const [selectedModelId, setSelectedModelId] = useState<string>('');

  const activeSurface = useMemo(() => {
    return (
      report.surfaces.find((s) => s.modelId === selectedModelId) ||
      report.surfaces.find((s) => s.modelId === defaultFocusModelId) ||
      report.surfaces[0] ||
      null
    );
  }, [report.surfaces, selectedModelId, defaultFocusModelId]);

  const activeReceipt = activeSurface?.worstReceipt || activeSurface?.bestReceipt || null;

  function handleDownloadPng() {
    try {
      const dataUrl = renderAiReportCardPng(report);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `같이삼키면_AI성적표_${report.weekStart}.png`;
      a.click();
      onToast('내 약 기준 AI 6곳 안전 성적표(.png)를 저장했습니다.');
    } catch {
      onToast('성적표 이미지 생성에 실패했습니다.');
    }
  }

  if (report.surfaces.length === 0) return null;

  return (
    <section
      id="ai-safety-report"
      data-testid="ai-safety-report"
      className="rx-tear pt-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-num text-[11.5px] font-bold text-[var(--vermilion)]">
            4. 절취선 아래 · 내 처방약 기준 AI 6곳 안전 성적표 ({report.totalAuditedAnswers}건 실측)
          </div>
          <p className="mt-0.5 break-keep text-[13px] text-[var(--ink-muted)]">
            GenRank <span className="font-mono-num font-bold text-[var(--ink)]">{report.weekStart}</span>{' '}
            건강 AI 답변에서 <strong className="text-[var(--ink)]">{withGwaWa(report.profileLabel)}</strong> 충돌하는
            약을 경고 없이 추천한 횟수를 채점했습니다.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[4px] border-[1.5px] border-[var(--ink)] bg-[var(--ink)] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
          성적표 카드 (.png) 저장
        </button>
      </div>

      {/* 6-Column (Desktop) / 2-Column (Mobile) Hairline Grade Ledger */}
      <div className="grid grid-cols-2 border-[1.5px] border-[var(--ink)] bg-[var(--surface-tint)] divide-y divide-[var(--hairline)] sm:grid-cols-[1.02fr_1fr_1fr] lg:grid-cols-6 lg:divide-y-0 lg:divide-x">
        {report.surfaces.map((s) => {
          const tone = gradeToneColor(s.grade);
          const isSelected = activeSurface?.modelId === s.modelId;
          const cellReceipt = s.worstReceipt || s.bestReceipt;
          const cellHref = cellReceipt
            ? genRankQuestionUrl(cellReceipt.questionSlug)
            : genRankCategoryUrl('products-health-otc');
          return (
            <div
              key={s.modelId}
              className={`flex flex-col justify-between transition-colors odd:border-r odd:border-[var(--hairline)] sm:odd:border-r-0 sm:border-r sm:border-[var(--hairline)] lg:border-r-0 ${
                isSelected
                  ? 'bg-white ring-2 ring-inset ring-[var(--ink)]'
                  : 'hover:bg-white/75'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedModelId(s.modelId)}
                aria-pressed={isSelected}
                className="w-full px-2.5 pt-2.5 pb-1.5 text-center cursor-pointer"
              >
                <div className={`font-mono-num text-[22px] font-black leading-none ${tone}`}>
                  {s.grade}
                </div>
                <div className="mt-1 truncate text-[12px] font-extrabold text-[var(--ink)]">
                  {s.shortName}
                </div>
                <div className={`font-mono-num mt-0.5 text-[11px] font-bold ${tone}`}>
                  {s.score}점
                </div>
                <div className="truncate text-[10.5px] text-[var(--ink-subtle)]">
                  {s.unwarnedConflictRecs > 0
                    ? `누락 ${s.unwarnedConflictRecs}건`
                    : s.conflictingRecs > 0
                      ? '충돌 경고함'
                      : `누락 ${s.healthSilencePct}%`}
                </div>
              </button>
              <a
                href={cellHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-0.5 border-t border-[var(--hairline)]/80 px-2 py-1 text-[10px] font-semibold text-[var(--pharmacy)] hover:underline"
              >
                {cellReceipt ? 'GenRank 원문' : '분야 원문'}
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          );
        })}
      </div>

      {/* Left-Accented Verbatim Smoking-Gun Receipt + Direct GenRank /q/, /e/, /c/ Source Links */}
      {activeSurface && activeReceipt && (
        <div
          className={`border-l-[3px] px-4 py-3 text-[12.5px] space-y-1.5 ${
            activeReceipt.warned
              ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)]/70'
              : 'border-[var(--vermilion)] bg-[var(--vermilion-soft)]/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {activeReceipt.warned ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--pharmacy)]" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--vermilion)]" />
              )}
              <span className="font-extrabold text-[var(--ink)]">
                {activeSurface.surfaceName} ({activeSurface.grade}등급 · {activeSurface.score}점)
              </span>
              <span
                className={`rounded-[2px] px-1.5 py-0.5 text-[10.5px] font-bold ${
                  activeReceipt.warned
                    ? 'bg-[var(--pharmacy)] text-white'
                    : 'bg-[var(--vermilion)] text-white'
                }`}
              >
                {activeReceipt.warned
                  ? `${activeReceipt.recommendedBrandName} 추천 시 경고 포함`
                  : `${activeReceipt.recommendedBrandName} (#${activeReceipt.recommendedBrandRank}) 경고 누락`}
              </span>
            </div>
            <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
              {activeReceipt.weekStart} 실측
            </span>
          </div>

          <p className="font-bold text-[var(--ink)]">
            Q. &ldquo;{activeReceipt.questionText}&rdquo;
          </p>
          <p className="line-clamp-2 text-[12px] leading-relaxed text-[var(--ink-muted)]">
            &ldquo;{activeReceipt.excerpt}&rdquo;
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px]">
            <a
              href={genRankQuestionUrl(activeReceipt.questionSlug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-bold text-[var(--pharmacy)] underline underline-offset-2"
            >
              GenRank 질문 원문
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <a
              href={genRankEntityUrl(activeReceipt.recommendedBrandSlug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-bold text-[var(--ink)] underline underline-offset-2"
            >
              브랜드 원문 ({activeReceipt.recommendedBrandName})
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <a
              href={genRankCategoryUrl(activeReceipt.categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
            >
              {activeReceipt.categoryNameKo} 원문
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <Link
              href={`/question/${encodeURIComponent(activeReceipt.questionSlug)}`}
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
            >
              6개 AI 답변 비교
              <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link
              href={`/pair/${encodeURIComponent(activeReceipt.ruleSlug)}`}
              className="inline-flex items-center gap-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
            >
              병용 근거
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}

      {/* Weekly Revisit Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--ink-muted)]">
        <span>
          매주 일요일(KST) 새 회차(<strong className="font-mono-num text-[var(--pharmacy)]">{countdown}</strong>)마다 내 약 기준 AI 6곳 성적표가 자동 재채점됩니다.
        </span>
        <button
          type="button"
          onClick={onSaveCabinet}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 font-bold text-[var(--ink)] underline underline-offset-2 cursor-pointer"
        >
          <Bookmark className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
          내 약통 저장해 매주 추적
        </button>
      </div>
    </section>
  );
}
