'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertOctagon,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import { SYMPTOM_EXAMPLES, type SymptomBriefResult } from '@/lib/symptom-advisor';
import { buildSymptomShareText, renderSymptomBriefPng } from '@/lib/card-export';
import { genRankCategoryUrl, genRankQuestionUrl } from '@/lib/withpill-types';
import ApiStateBanner from './ApiStateBanner';

interface SymptomBriefPanelProps {
  activeMedIds: string[];
  weekStart: string;
  onApplyToClock: (medIds: string[], itemIds: string[], label: string) => void;
  onOpenPrescriptionScan?: () => void;
  onSelectNoPrescription?: () => void;
  onToast: (msg: string) => void;
}

const SHORT_CHIP_LABELS: Record<string, string> = {
  'bp-cold-headache': '혈압약 + 코막힘·두통',
  'hangover-headache': '음주 다음 날 두통',
  'parents-fatigue': '혈전·당뇨약 + 홍삼',
  'antibiotic-gut': '항생제 + 유산균',
};

function shortIngredient(summary: string): string {
  return summary.split('(')[0].split('·').slice(0, 2).join(' · ').trim();
}

export default function SymptomBriefPanel({
  activeMedIds,
  weekStart,
  onApplyToClock,
  onOpenPrescriptionScan,
  onSelectNoPrescription,
  onToast,
}: SymptomBriefPanelProps) {
  const [symptomInput, setSymptomInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brief, setBrief] = useState<SymptomBriefResult | null>(null);

  const activeMedNames = activeMedIds
    .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id)?.name.split(' (')[0])
    .filter((x): x is string => Boolean(x));

  async function runSymptomAnalysis(text: string, overrideMeds?: string[]) {
    const clean = text.trim();
    if (clean.length < 2) {
      setErrorMsg('증상이나 복용 고민을 2자 이상 입력해 주세요.');
      return;
    }

    setLoading(true);
    setSlowNotice(false);
    setErrorMsg(null);
    const slowTimer = window.setTimeout(() => setSlowNotice(true), 1500);

    try {
      const res = await fetch('/api/withpill/symptom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptom: clean,
          medIds: overrideMeds ?? activeMedIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || `증상 판독 오류 (HTTP ${res.status})`);
        return;
      }
      setBrief(json as SymptomBriefResult);
    } catch {
      setErrorMsg('네트워크 오류로 증상 판독에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      window.clearTimeout(slowTimer);
      setLoading(false);
      setSlowNotice(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSymptomAnalysis(symptomInput);
  }

  function handleExampleClick(ex: (typeof SYMPTOM_EXAMPLES)[number]) {
    setSymptomInput(ex.text);
    void runSymptomAnalysis(ex.text, ex.medIds);
  }

  function handleDownloadBriefPng() {
    if (!brief) return;
    try {
      const url = renderSymptomBriefPng(brief);
      const a = document.createElement('a');
      a.href = url;
      a.download = `같이삼키면_약국상담표_${brief.weekStart}.png`;
      a.click();
      onToast('약국 상담 카드(.png)를 저장했습니다.');
    } catch {
      onToast('이미지 저장에 실패했습니다.');
    }
  }

  async function handleCopyBriefText() {
    if (!brief) return;
    try {
      await navigator.clipboard.writeText(buildSymptomShareText(brief));
      onToast('약국 상담 메모를 복사했습니다.');
    } catch {
      onToast('복사를 지원하지 않는 환경입니다.');
    }
  }

  const totalCandidates = brief
    ? brief.rejectList.length + brief.cautionList.length + brief.safeList.length
    : 0;

  return (
    <section
      id="symptom-brief"
      className="mt-4 scroll-mt-20 paper-sheet rounded-xl p-4 sm:p-5"
      aria-labelledby="symptom-brief-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Stethoscope className="h-4 w-4 shrink-0 text-[var(--pharmacy)]" strokeWidth={1.9} />
          <h2 id="symptom-brief-heading" className="text-[15.5px] font-bold text-[var(--ink)]">
            증상으로 약국 상담표 만들기
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenPrescriptionScan && (
            <button
              type="button"
              onClick={onOpenPrescriptionScan}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--pharmacy-border)] bg-[var(--pharmacy-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--pharmacy)] hover:bg-[var(--pharmacy-soft)] cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.9} />
              처방전 사진 적용
            </button>
          )}
          {onSelectNoPrescription && (
            <button
              type="button"
              onClick={onSelectNoPrescription}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-semibold cursor-pointer ${
                activeMedNames.length === 0
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                  : 'border-[var(--hairline-strong)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              처방약 없음
            </button>
          )}
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-0.5 font-mono-num text-[11px] text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
          >
            GenRank {weekStart}
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--ink-muted)]">
        <span className="font-semibold text-[var(--ink)]">반영 중인 처방약:</span>
        {activeMedNames.length > 0 ? (
          activeMedNames.map((name) => (
            <span
              key={name}
              className="rounded border border-[var(--hairline-strong)] bg-white px-2 py-0.5 font-medium text-[var(--ink)]"
            >
              {name}
            </span>
          ))
        ) : (
          <span className="rounded border border-[var(--pharmacy-border)] bg-[var(--pharmacy-soft)] px-2 py-0.5 font-semibold text-[var(--pharmacy)]">
            없음 (상비약·음주·성분 중복만 점검)
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="symptom-brief-input" className="sr-only">
          증상 및 복용 중인 약 입력
        </label>
        <input
          id="symptom-brief-input"
          type="text"
          value={symptomInput}
          onChange={(e) => setSymptomInput(e.target.value)}
          placeholder="예: 혈압약 먹는데 코가 막히고 두통이 심해요 / 어제 술 마셨는데 머리가 아파요"
          maxLength={400}
          className="min-w-0 min-h-[44px] flex-1 rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] px-3.5 py-2.5 text-[13.5px] text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--ink)] focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pharmacy)] focus-visible:ring-offset-1"
          aria-label="증상 및 복용 중인 약 입력"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:opacity-50 cursor-pointer"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {loading ? '판독 중' : '상담표 만들기'}
        </button>
      </form>

      <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {SYMPTOM_EXAMPLES.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => handleExampleClick(ex)}
            disabled={loading}
            className="shrink-0 rounded-md border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {SHORT_CHIP_LABELS[ex.id] || ex.label}
          </button>
        ))}
      </div>

      {slowNotice && loading && (
        <div className="mt-3">
          <ApiStateBanner
            kind="slow"
            compact
            title="증상 판독 응답이 평소보다 느립니다."
            detail="GenRank 실측 질문 답변과 식약처 DUR 규칙을 대조하는 중입니다…"
          />
        </div>
      )}

      {errorMsg && (
        <div className="mt-3">
          <ApiStateBanner
            kind="error"
            compact
            title={errorMsg}
            actionLabel="재시도"
            onAction={() => void runSymptomAnalysis(symptomInput)}
          />
        </div>
      )}

      {brief && (
        <div className="mt-4 space-y-3 border-t border-[var(--hairline)] pt-3.5">
          {brief.redFlags.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-[var(--vermilion)] p-3.5 text-[12.5px] font-semibold text-white"
            >
              <AlertOctagon className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{brief.redFlags[0]}</span>
            </div>
          )}

          {brief.redFlags.length === 0 && totalCandidates === 0 && (
            <ApiStateBanner
              kind="empty"
              title="입력하신 증상과 직접 일치하는 상비약 후보를 찾지 못했습니다."
              detail="두통·코막힘·기침·근육통·소화불량·숙취·피로처럼 증상 키워드를 넣어 다시 입력하거나 예시 버튼을 눌러 보세요."
              actionLabel="예시로 확인"
              onAction={() => handleExampleClick(SYMPTOM_EXAMPLES[0])}
            />
          )}

          {/* Compact tags + matched GenRank question links */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <span className="rounded bg-[var(--ink)] px-2 py-0.5 font-semibold text-white">
              {brief.matchedSymptoms[0]}
            </span>
            {brief.detectedMedNames.map((m) => (
              <span
                key={m}
                className="rounded border border-[var(--hairline-strong)] bg-[var(--paper)] px-2 py-0.5 font-semibold text-[var(--ink)]"
              >
                {m.split(' (')[0]}
              </span>
            ))}
            {brief.hasAlcoholContext && (
              <span className="rounded bg-[var(--vermilion-soft)] px-2 py-0.5 font-semibold text-[var(--vermilion)]">
                음주 동반
              </span>
            )}
            {brief.matchedQuestions.slice(0, 2).map((q) => (
              <a
                key={q.slug}
                href={genRankQuestionUrl(q.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-0.5 text-[var(--ink-muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                <span className="max-w-[170px] truncate">{q.text}</span>
                <span className="font-mono-num font-bold text-[var(--vermilion)]">
                  침묵 {q.silenceRatePct}%
                </span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ))}
          </div>

          {brief.redFlags.length === 0 && totalCandidates > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)]/50 p-3.5">
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--vermilion)]">
                  <ShieldAlert className="h-4 w-4" strokeWidth={2} />
                  피하기 · 주의 ({brief.rejectList.length + brief.cautionList.length})
                </div>
                {brief.rejectList.length + brief.cautionList.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[var(--ink-muted)]">직접 충돌 제품 없음</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {[...brief.rejectList, ...brief.cautionList].map((c) => {
                      const top = c.conflictReasons[0];
                      const isReject = c.verdict === 'REJECT';
                      return (
                        <li
                          key={c.item.id}
                          className="rounded-md border border-[var(--hairline)] bg-white px-3 py-2 text-[12px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${
                                  isReject ? 'bg-[var(--vermilion)]' : 'bg-[var(--ochre)]'
                                }`}
                              >
                                {isReject ? '금기' : top?.severity === 'SPACING' ? `${top.minGapHours}h` : '주의'}
                              </span>
                              <span className="truncate font-bold text-[var(--ink)]">{c.item.name}</span>
                              <span className="font-mono-num shrink-0 text-[10.5px] text-[var(--ink-subtle)]">
                                #{c.item.rank}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 text-[11px]">
                              {top && (
                                <Link
                                  href={`/pair/${encodeURIComponent(top.ruleSlug)}`}
                                  className="font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center"
                                >
                                  근거
                                  <ArrowUpRight className="h-3 w-3" />
                                </Link>
                              )}
                              <a
                                href={genRankCategoryUrl(c.item.categoryKey)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] hover:underline"
                                title="GenRank.com 카테고리 원문"
                              >
                                원문
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>
                          </div>
                          {top && (
                            <p className="mt-1 text-[11.5px] text-[var(--ink-muted)] leading-snug">
                              {top.headline}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="min-w-0 rounded-lg border border-[var(--pharmacy-border)] bg-[var(--pharmacy-soft)]/55 p-3.5">
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--pharmacy)]">
                  <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                  우선 문의 후보 ({brief.safeList.length})
                </div>
                {brief.safeList.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[var(--ink-muted)]">
                    복용약 충돌이 많아 약사 대면 대체제 추천을 권장합니다.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {brief.safeList.map((s) => (
                      <li
                        key={s.item.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-[var(--hairline)] bg-white px-3 py-2 text-[12px]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/brand/${encodeURIComponent(s.item.slug)}`}
                              className="truncate font-bold text-[var(--ink)] hover:underline"
                            >
                              {s.item.name}
                            </Link>
                            <span className="font-mono-num shrink-0 text-[10.5px] text-[var(--pharmacy)]">
                              #{s.item.rank}
                            </span>
                          </div>
                          <span className="block truncate text-[11px] text-[var(--ink-subtle)]">
                            {shortIngredient(s.item.ingredientSummary)}
                          </span>
                        </div>
                        <a
                          href={genRankCategoryUrl(s.item.categoryKey)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--pharmacy)] hover:underline"
                          aria-label={`${s.item.name} GenRank 원문`}
                        >
                          원문
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Action Bar + 1-Line Pharmacist Prompt */}
          <div className="flex flex-col gap-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 flex-1 text-[12px] text-[var(--ink)]">
              <span className="font-bold text-[var(--pharmacy)]">약사 질문: </span>
              &ldquo;{brief.pharmacistQuestions[0]}&rdquo;
            </p>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {brief.redFlags.length === 0 && totalCandidates > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyToClock(
                      brief.recommendedClockMedIds,
                      brief.recommendedClockItemIds,
                      brief.matchedSymptoms[0] || '증상 맞춤'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-[var(--pharmacy)] px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-95 cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" />
                  시계에 적용
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadBriefPng}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--ink)] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                상담 카드 (.png)
              </button>
              <button
                type="button"
                onClick={handleCopyBriefText}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                복사
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
