'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  Bookmark,
  Download,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AiSurfaceGrade, PersonalizedAiReport } from '@/lib/ai-report-card';
import { renderAiReportCardPng } from '@/lib/card-export';
import { genRankCategoryUrl, genRankQuestionUrl } from '@/lib/withpill-types';

interface AiSafetyReportCardProps {
  report: PersonalizedAiReport;
  countdown: string;
  onSaveCabinet: () => void;
  onToast: (msg: string) => void;
}

function gradeStyles(grade: AiSurfaceGrade['grade']) {
  if (grade === 'A' || grade === 'B') {
    return {
      badge: 'bg-[var(--pharmacy)] text-white',
      border: 'border-[#b9dbc9] bg-[var(--pharmacy-soft)]/55',
      text: 'text-[var(--pharmacy)]',
    };
  }
  if (grade === 'C') {
    return {
      badge: 'bg-[var(--ochre)] text-white',
      border: 'border-[#e4cfa8] bg-[var(--ochre-soft)]/55',
      text: 'text-[var(--ochre)]',
    };
  }
  return {
    badge: 'bg-[var(--vermilion)] text-white',
    border: 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/55',
    text: 'text-[var(--vermilion)]',
  };
}

function withGwaWa(label: string): string {
  const trimmed = label.trim();
  const last = trimmed.charCodeAt(trimmed.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) {
    return (last - 0xac00) % 28 !== 0 ? `${trimmed}과` : `${trimmed}와`;
  }
  return `${trimmed}와`;
}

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
      className="paper-sheet rounded-xl p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Award className="h-4 w-4 shrink-0 text-[var(--vermilion)]" />
          <h3 className="text-[14px] font-bold text-[var(--ink)]">내 약 기준 AI 6곳 안전 성적표</h3>
          <span className="rounded bg-[var(--parchment)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink)]">
            {report.profileLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--ink)] bg-[var(--ink)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black cursor-pointer"
        >
          <Download className="h-3 w-3 text-[#86efac]" />
          성적표 .png
        </button>
      </div>

      <p className="mt-2 break-keep text-[11.5px] text-[var(--ink-muted)]">
        GenRank <span className="font-mono-num font-semibold text-[var(--ink)]">{report.weekStart}</span>{' '}
        실제 건강 AI 답변 <span className="font-mono-num font-semibold">{report.totalAuditedAnswers}건</span>에서{' '}
        <strong>{withGwaWa(report.profileLabel)}</strong> 충돌하는 제품을 경고 없이 추천한 횟수를 채점했습니다.
      </p>

      {/* 6 AI Services Grade Grid */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {report.surfaces.map((s) => {
          const st = gradeStyles(s.grade);
          const isSelected = activeSurface?.modelId === s.modelId;
          return (
            <button
              key={s.modelId}
              type="button"
              onClick={() => setSelectedModelId(s.modelId)}
              aria-pressed={isSelected}
              className={`flex items-center gap-2 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[var(--ink)] bg-white ring-1 ring-[var(--ink)]'
                  : `${st.border} hover:border-[var(--ink-muted)]`
              }`}
            >
              <span
                className={`font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[15px] font-extrabold ${st.badge}`}
              >
                {s.grade}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-bold text-[var(--ink)]">{s.shortName}</div>
                <div className={`font-mono-num truncate text-[10px] font-bold ${st.text}`}>
                  {s.score}점 ·{' '}
                  {s.unwarnedConflictRecs > 0
                    ? `누락 ${s.unwarnedConflictRecs}건`
                    : s.conflictingRecs > 0
                      ? '충돌 경고함'
                      : `침묵 ${s.healthSilencePct}%`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected AI Smoking-Gun Verbatim Evidence + Direct GenRank Links */}
      {activeSurface && activeReceipt && (
        <div
          className={`mt-3 rounded-lg border p-3 text-[12px] ${
            activeReceipt.warned
              ? 'border-[#b9dbc9] bg-[var(--pharmacy-soft)]/45'
              : 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {activeReceipt.warned ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--pharmacy)]" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--vermilion)]" />
              )}
              <span className="font-bold text-[var(--ink)]">
                {activeSurface.surfaceName} ({activeSurface.grade}등급)
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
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
            <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
              {activeReceipt.weekStart}
            </span>
          </div>

          <p className="mt-1.5 text-[12px] font-semibold text-[var(--ink)]">
            Q. &ldquo;{activeReceipt.questionText}&rdquo;
          </p>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
            &ldquo;{activeReceipt.excerpt}&rdquo;
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px]">
            <a
              href={genRankQuestionUrl(activeReceipt.questionSlug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-bold text-[var(--pharmacy)] hover:underline"
            >
              GenRank 질문 원문
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <a
              href={genRankCategoryUrl(activeReceipt.categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] hover:underline"
            >
              {activeReceipt.categoryNameKo} 원문
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <Link
              href={`/question/${encodeURIComponent(activeReceipt.questionSlug)}`}
              className="inline-flex items-center gap-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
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

      {/* Weekly Revisit Loop */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 text-[11px] text-[var(--ink-muted)]">
        <span>
          매주 일요일(KST) 새 회차(<strong className="font-mono-num text-[var(--pharmacy)]">{countdown}</strong>)마다 내 약 기준 AI 성적표가 재채점됩니다.
        </span>
        <button
          type="button"
          onClick={onSaveCabinet}
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--ink)] hover:underline cursor-pointer"
        >
          <Bookmark className="h-3 w-3 text-[var(--pharmacy)]" />
          내 약통 저장해 추적
        </button>
      </div>
    </section>
  );
}
