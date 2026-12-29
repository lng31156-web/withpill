'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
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
import { SYMPTOM_EXAMPLES, type SymptomBriefResult } from '@/lib/symptom-advisor';
import { buildSymptomShareText, renderSymptomBriefPng } from '@/lib/card-export';
import { genRankCategoryUrl, genRankQuestionUrl } from '@/lib/withpill-types';

interface SymptomBriefPanelProps {
  activeMedIds: string[];
  weekStart: string;
  onApplyToClock: (medIds: string[], itemIds: string[], label: string) => void;
  onToast: (msg: string) => void;
}

export default function SymptomBriefPanel({
  activeMedIds,
  weekStart,
  onApplyToClock,
  onToast,
}: SymptomBriefPanelProps) {
  const [symptomInput, setSymptomInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brief, setBrief] = useState<SymptomBriefResult | null>(null);

  async function runSymptomAnalysis(text: string, overrideMeds?: string[]) {
    const clean = text.trim();
    if (clean.length < 2) {
      setErrorMsg('현재 증상이나 복용 고민을 2자 이상 입력해 주세요.');
      return;
    }

    setLoading(true);
    setSlowNotice(false);
    setErrorMsg(null);
    const slowTimer = window.setTimeout(() => setSlowNotice(true), 1600);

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
        setErrorMsg(json.error || '증상 판독에 실패했습니다. 잠시 후 다시 시도해 주세요.');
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
      a.download = `같이삼키면_약국상담브리프_${brief.weekStart}.png`;
      a.click();
      onToast('약국 카운터 제시용 상담 브리프(PNG)를 저장했습니다.');
    } catch {
      onToast('이미지 저장에 실패했습니다. 텍스트 복사를 이용해 주세요.');
    }
  }

  async function handleCopyBriefText() {
    if (!brief) return;
    try {
      await navigator.clipboard.writeText(buildSymptomShareText(brief));
      onToast('약국 상담 메모와 약사 질문을 클립보드에 복사했습니다.');
    } catch {
      onToast('클립보드 복사를 지원하지 않는 환경입니다.');
    }
  }

  return (
    <section
      id="symptom-brief"
      className="mt-6 scroll-mt-20 paper-sheet rounded-xl p-4 sm:p-5"
      aria-labelledby="symptom-brief-heading"
    >
      <div className="flex flex-col gap-1 border-b border-[var(--hairline)] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--pharmacy)]">
            <Stethoscope className="h-3.5 w-3.5" strokeWidth={1.9} />
            <span className="font-mono-num">SYMPTOM → GENRANK DUR FILTER · {weekStart} 회차</span>
          </div>
          <h2 id="symptom-brief-heading" className="mt-1 text-[17px] font-extrabold text-[var(--ink)] sm:text-[18px]">
            내 증상을 말하면, AI 추천 약을 내 처방약 기준으로 걸러 약국 상담표를 만들어 드립니다
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
            지금 아픈 증상과 먹는 약·음주 여부를 편하게 적어 주세요. GenRank 실측 AI 추천 제품 중{' '}
            <strong className="text-[var(--vermilion)]">피해야 할 약</strong>과{' '}
            <strong className="text-[var(--pharmacy)]">우선 문의할 안전 후보</strong>를 가려 24시간 시계와
            약국 상담 카드(.png)로 뽑아 드립니다.
          </p>
        </div>
      </div>

      {/* Symptom Input Form */}
      <form onSubmit={handleSubmit} className="mt-3.5 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={symptomInput}
          onChange={(e) => setSymptomInput(e.target.value)}
          placeholder="예: 혈압약 먹는데 어제부터 코가 막히고 두통이 심해요. 약국에서 뭘 사야 안전한가요?"
          maxLength={400}
          className="flex-1 rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] px-3.5 py-2.5 text-[13.5px] text-[var(--ink)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--ink)] focus:bg-white focus:outline-none"
          aria-label="내 증상 및 복용 중인 약 설명"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-black disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              판독 중…
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" strokeWidth={2} />
              약국 상담표 만들기
            </>
          )}
        </button>
      </form>

      {/* 1-Tap Realistic Symptom Examples */}
      <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <span className="shrink-0 text-[11.5px] font-medium text-[var(--ink-subtle)]">빠른 예시:</span>
        {SYMPTOM_EXAMPLES.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => handleExampleClick(ex)}
            disabled={loading}
            className="shrink-0 rounded-md border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Slow & Error States */}
      {slowNotice && loading && (
        <p className="mt-3 rounded-lg border border-[var(--hairline)] bg-[var(--parchment)] px-3 py-2 text-[12px] text-[var(--ink-muted)]">
          GenRank 증상 질문 답변과 식약처 DUR 병용 규칙을 교차 분석하는 중입니다…
        </p>
      )}
      {errorMsg && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e4b6ae] bg-[var(--vermilion-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--vermilion)]">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void runSymptomAnalysis(symptomInput)}
            className="rounded bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] cursor-pointer"
          >
            다시 시도
          </button>
        </div>
      )}

      {/* Structured Symptom Deliverable Output */}
      {brief && (
        <div className="mt-4 space-y-4 border-t border-[var(--hairline)] pt-4">
          {/* Emergency Red-Flag Triage */}
          {brief.redFlags.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--vermilion)] bg-[var(--vermilion)] p-4 text-white"
            >
              <div className="flex items-start gap-2.5">
                <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[14px] font-extrabold">상비약 대신 즉시 의료기관 진료가 필요한 신호</p>
                  <ul className="mt-1 space-y-1 text-[12.5px] leading-relaxed">
                    {brief.redFlags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Matched GenRank Questions + Pharmacist Counter Summary */}
          <div className="rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                <span className="rounded bg-[var(--ink)] px-2 py-0.5 font-semibold text-white">
                  인식 증상: {brief.matchedSymptoms.join(' · ')}
                </span>
                {brief.detectedMedNames.map((m) => (
                  <span
                    key={m}
                    className="rounded border border-[var(--hairline-strong)] bg-white px-2 py-0.5 font-semibold text-[var(--ink)]"
                  >
                    복용약: {m.split(' (')[0]}
                  </span>
                ))}
                {brief.hasAlcoholContext && (
                  <span className="rounded bg-[var(--vermilion-soft)] px-2 py-0.5 font-semibold text-[var(--vermilion)]">
                    음주·숙취 동반
                  </span>
                )}
              </div>
              <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
                GenRank {brief.weekStart} · 식약처 DUR 교차 판독
              </span>
            </div>

            <p className="mt-2.5 text-[13.5px] leading-relaxed font-medium text-[var(--ink)]">
              {brief.pharmacistSummary}
            </p>

            {/* Matched GenRank Source Questions */}
            {brief.matchedQuestions.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--hairline)] pt-2.5 text-[11.5px]">
                <span className="font-semibold text-[var(--ink-subtle)]">대조한 GenRank 실측 질문:</span>
                {brief.matchedQuestions.map((q) => (
                  <a
                    key={q.slug}
                    href={genRankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-0.5 text-[var(--ink)] hover:border-[var(--ink)]"
                  >
                    <span>&ldquo;{q.text}&rdquo;</span>
                    <span className="font-mono-num font-bold text-[var(--vermilion)]">
                      침묵 {q.silenceRatePct}%
                    </span>
                    <ExternalLink className="h-2.5 w-2.5 text-[var(--ink-subtle)]" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* 2-Column AI Recommendation Cross-Filter: REJECT vs SAFE CANDIDATE */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Column A: AI Recommended BUT Rejected / Caution by DUR */}
            <div className="rounded-lg border border-[#e4b6ae] bg-[var(--vermilion-soft)]/50 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#e4b6ae]/70 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-[var(--vermilion)]" strokeWidth={2} />
                  <h3 className="text-[13.5px] font-bold text-[var(--vermilion)]">
                    AI가 추천했지만 피하거나 띄워야 할 제품 ({brief.rejectList.length + brief.cautionList.length}건)
                  </h3>
                </div>
              </div>

              {brief.rejectList.length === 0 && brief.cautionList.length === 0 ? (
                <p className="mt-3 text-[12.5px] text-[var(--ink-muted)]">
                  입력하신 조건과 직접 충돌하는 AI 상위 추천 제품은 확인되지 않았습니다. 복용 중인 처방약이 더
                  있다면 아래 약통에서 체크해 보세요.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {[...brief.rejectList, ...brief.cautionList].map((c) => {
                    const top = c.conflictReasons[0];
                    const isReject = c.verdict === 'REJECT';
                    return (
                      <div
                        key={c.item.id}
                        className="rounded-md border border-[var(--hairline)] bg-white p-3 text-[12.5px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${
                                isReject ? 'bg-[var(--vermilion)]' : 'bg-[var(--ochre)]'
                              }`}
                            >
                              {isReject
                                ? '피하기'
                                : top?.severity === 'SPACING'
                                  ? `${top.minGapHours}시간 띄우기`
                                  : '복용 주의'}
                            </span>
                            <span className="font-bold text-[var(--ink)]">{c.item.name}</span>
                            <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
                              GenRank #{c.item.rank}
                            </span>
                          </div>
                          {top && (
                            <Link
                              href={`/pair/${encodeURIComponent(top.ruleSlug)}`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--ink)] underline"
                            >
                              근거
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                        {top && (
                          <p className="mt-1.5 text-[12px] leading-snug text-[var(--ink-muted)]">
                            <strong className="text-[var(--ink)]">{top.againstName} 충돌:</strong> {top.headline}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Column B: Relative Safe Candidates to Ask Pharmacist */}
            <div className="rounded-lg border border-[#b9dbc9] bg-[var(--pharmacy-soft)]/60 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#b9dbc9]/80 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--pharmacy)]" strokeWidth={2} />
                  <h3 className="text-[13.5px] font-bold text-[var(--pharmacy)]">
                    약국에서 우선 문의할 상대적 안전 후보 ({brief.safeList.length}건)
                  </h3>
                </div>
              </div>

              {brief.safeList.length === 0 ? (
                <div className="mt-3 flex items-start gap-2 text-[12.5px] text-[var(--ink-muted)]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--ochre)] mt-0.5" />
                  <p>
                    현재 처방약·음주 조건과 겹치는 항목이 많아 자가 선택보다 아래 약국 상담 카드를 약사에게
                    보여주고 단일 성분 대안을 안내받는 것이 가장 안전합니다.
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {brief.safeList.map((s) => (
                    <div
                      key={s.item.id}
                      className="rounded-md border border-[var(--hairline)] bg-white p-3 text-[12.5px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-[var(--pharmacy)] px-1.5 py-0.5 text-[10.5px] font-bold text-white">
                            우선 문의
                          </span>
                          <Link
                            href={`/brand/${encodeURIComponent(s.item.slug)}`}
                            className="font-bold text-[var(--ink)] hover:underline"
                          >
                            {s.item.name}
                          </Link>
                          <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
                            GenRank #{s.item.rank}
                          </span>
                        </div>
                        <a
                          href={genRankCategoryUrl(s.item.categoryKey)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                        >
                          GenRank
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">{s.item.ingredientSummary}</p>
                      <p className="mt-1 text-[11.5px] text-[var(--pharmacy)]">{s.safeReason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pharmacist Counter Checklist + 3 Immediate Action Deliverables */}
          <div className="flex flex-col gap-3 rounded-lg border border-[var(--hairline)] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-bold text-[var(--ink-subtle)]">
                약국 카운터에서 그대로 읽어 주세요
              </p>
              <ul className="mt-1 space-y-1 text-[12.5px] font-semibold text-[var(--ink)]">
                {brief.pharmacistQuestions.map((q) => (
                  <li key={q}>&ldquo;{q}&rdquo;</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onApplyToClock(
                    brief.recommendedClockMedIds,
                    brief.recommendedClockItemIds,
                    brief.matchedSymptoms[0] || '증상 맞춤'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pharmacy)] px-3.5 py-2 text-[12px] font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" />
                안전 후보 24시간 시계에 적용
              </button>
              <button
                type="button"
                onClick={handleDownloadBriefPng}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ink)] bg-white px-3 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                약국 상담 카드 (.png)
              </button>
              <button
                type="button"
                onClick={handleCopyBriefText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[12px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                상담 메모 복사
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[var(--ink-subtle)]">
            ※ 본 약국 상담표는 GenRank.com({brief.weekStart} 회차) 실측 추천 데이터와 식약처 DUR·약학정보원 기준을
            교차한 참고 결과물이며, 의학적 진단이나 처방을 대신하지 않습니다.
          </p>
        </div>
      )}
    </section>
  );
}
