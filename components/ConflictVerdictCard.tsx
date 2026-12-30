'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import ApiStateBanner from './ApiStateBanner';
import {
  genRankCategoryUrl,
  genRankQuestionUrl,
  type ActiveDoseSummary,
  type CategoryAuditBundle,
  type EvaluatedConflict,
} from '@/lib/withpill-types';

interface ConflictVerdictCardProps {
  entriesCount: number;
  dangerCount: number;
  spacingCount: number;
  dedupedConflicts: EvaluatedConflict[];
  dose: ActiveDoseSummary;
  categories: Record<string, Omit<CategoryAuditBundle, 'historySeries'>>;
  liveWeek: string;
  onSaveCabinet: () => void;
  onCopySummary: () => void;
  onCopyShareLink: () => void;
  onClearCabinet: () => void;
  onOpenPicker: () => void;
  onLoadDefaultPreset: () => void;
}

function findRelatedQuestionSlug(
  conflict: EvaluatedConflict,
  categories: Record<string, Omit<CategoryAuditBundle, 'historySeries'>>
): { slug: string; text: string } | null {
  if (!conflict.genRankCategoryKey) return null;
  const cat = categories[conflict.genRankCategoryKey];
  if (!cat || cat.questions.length === 0) return null;

  const targetNames = [conflict.itemAName, conflict.itemBName].map((s) =>
    s.split(' (')[0].toLowerCase()
  );
  const directHit = cat.questions.find((q) =>
    q.topBrands.some((b) =>
      targetNames.some((n) => b.toLowerCase().includes(n) || n.includes(b.toLowerCase()))
    )
  );
  const chosen = directHit || cat.questions[0];
  return chosen ? { slug: chosen.slug, text: chosen.text } : null;
}

export default function ConflictVerdictCard({
  entriesCount,
  dangerCount,
  spacingCount,
  dedupedConflicts,
  dose,
  categories,
  liveWeek,
  onSaveCabinet,
  onCopySummary,
  onCopyShareLink,
  onClearCabinet,
  onOpenPicker,
  onLoadDefaultPreset,
}: ConflictVerdictCardProps) {
  return (
    <>
      <div className="paper-sheet rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-[var(--ink)]">충돌 판독</h2>
            {entriesCount > 0 && (
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                  dangerCount > 0
                    ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                    : spacingCount > 0
                      ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                      : 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                }`}
              >
                {dangerCount > 0
                  ? `경고 ${dangerCount}건`
                  : spacingCount > 0
                    ? `간격 ${spacingCount}건`
                    : '충돌 없음'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSaveCabinet}
              disabled={entriesCount === 0}
              className="inline-flex items-center gap-1 rounded border border-[var(--hairline-strong)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3 w-3 text-[var(--pharmacy)]" />
              저장
            </button>
            <button
              type="button"
              onClick={onCopySummary}
              disabled={entriesCount === 0}
              className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              복사
            </button>
            <button
              type="button"
              onClick={onCopyShareLink}
              disabled={entriesCount === 0}
              className="rounded border border-[var(--hairline)] bg-white p-1.5 text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
              aria-label="공유 링크 복사"
            >
              <Share2 className="h-3 w-3" />
            </button>
            {entriesCount > 0 && (
              <button
                type="button"
                onClick={onClearCabinet}
                className="rounded border border-[var(--hairline)] p-1.5 text-[var(--ink-subtle)] hover:bg-[var(--vermilion-soft)] hover:text-[var(--vermilion)] cursor-pointer"
                aria-label="약통 비우기"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {entriesCount === 0 ? (
          <div className="mt-3">
            <ApiStateBanner
              kind="empty"
              title="선택된 약이 없습니다."
              detail="처방전을 촬영하거나 '약·영양제 추가' 탭에서 복용 중인 약을 골라 주세요."
              actionLabel="약·영양제 직접 고르기"
              onAction={onOpenPicker}
              secondaryLabel="감기약 예시 불러오기"
              onSecondaryAction={onLoadDefaultPreset}
            />
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {dedupedConflicts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#b9dbc9] bg-[var(--pharmacy-soft)] px-3.5 py-3 text-[13px] font-semibold text-[var(--pharmacy)]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                현재 선택된 약 간 주요 병용 금기·간격 충돌이 없습니다.
              </div>
            ) : (
              dedupedConflicts.map((c) => {
                const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
                const resolvedByTime = !c.isTimeOverlap && c.rule.minGapHours < 24;
                const badgeText = resolvedByTime
                  ? `간격 확보 (${c.currentGapHours}h)`
                  : c.rule.severity === 'DANGER'
                    ? '병용 금기'
                    : c.rule.severity === 'DUPLICATE'
                      ? '성분 중복'
                      : c.rule.severity === 'SPACING'
                        ? `${c.rule.minGapHours}h 띄우기`
                        : '복용 주의';
                const relatedQ = findRelatedQuestionSlug(c, categories);

                return (
                  <article
                    key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
                    className={`rounded-lg border px-3 py-2.5 ${
                      resolvedByTime
                        ? 'border-[#b9dbc9] bg-[var(--pharmacy-soft)]/60'
                        : isDanger
                          ? 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/65'
                          : 'border-[#e4cfa8] bg-[var(--ochre-soft)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {resolvedByTime ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--pharmacy)]" strokeWidth={2.3} />
                        ) : isDanger ? (
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--vermilion)]" strokeWidth={2} />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--ochre)]" strokeWidth={2} />
                        )}
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            resolvedByTime
                              ? 'bg-white text-[var(--pharmacy)]'
                              : isDanger
                                ? 'bg-[var(--vermilion)] text-white'
                                : 'bg-[var(--ochre)] text-white'
                          }`}
                        >
                          {badgeText}
                        </span>
                        <span className="truncate text-[13px] font-bold text-[var(--ink)]">
                          {c.itemAName.split(' (')[0]} + {c.itemBName.split(' (')[0]}
                        </span>
                      </div>

                      <Link
                        href={`/pair/${c.rule.slug}`}
                        className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--ink)] hover:underline"
                      >
                        상세
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>

                    <p className="mt-1 text-[12px] leading-snug text-[var(--ink-muted)]">
                      {c.rule.headline}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px]">
                      {typeof c.genRankSilencePct === 'number' && c.genRankCategoryKey && (
                        <a
                          href={genRankCategoryUrl(c.genRankCategoryKey)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-num inline-flex items-center gap-0.5 font-semibold text-[var(--vermilion)] hover:underline"
                        >
                          GenRank AI 침묵 {c.genRankSilencePct}% ({liveWeek})
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {relatedQ && (
                        <a
                          href={genRankQuestionUrl(relatedQ.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] hover:underline"
                          title={relatedQ.text}
                        >
                          실측 질문 원문
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      <a
                        href={c.rule.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)] underline"
                      >
                        {c.rule.sourceName.split(' ')[0]} 기준
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Dynamic Per-Drug Active Ingredient Summation (omits absent/0mg ingredients; hidden when empty) */}
      {entriesCount > 0 && dose.meters.length > 0 && (
        <div className="paper-sheet rounded-xl p-4" data-testid="active-ingredient-meters">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] pb-2">
            <h3 className="text-[13px] font-bold text-[var(--ink)]">선택 약품 성분 합산</h3>
            <span className="font-mono-num text-[11px] font-semibold text-[var(--ink-subtle)]">
              {dose.meters.length}개 성분
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {dose.meters.map((meter) => {
              const valueColor =
                meter.tone === 'danger'
                  ? 'text-[var(--vermilion)]'
                  : meter.tone === 'caution'
                    ? 'text-[var(--ochre)]'
                    : 'text-[var(--pharmacy)]';
              const barColor =
                meter.tone === 'danger'
                  ? 'bg-[var(--vermilion)]'
                  : meter.tone === 'caution'
                    ? 'bg-[var(--ochre)]'
                    : 'bg-[var(--pharmacy)]';

              return (
                <div
                  key={meter.id}
                  className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/40 px-3 py-2"
                >
                  <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                    <span className="truncate font-bold text-[var(--ink)]">{meter.label}</span>
                    <span className={`font-mono-num shrink-0 font-bold ${valueColor}`}>
                      {meter.valueText}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--parchment)]">
                    <div
                      className={`h-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(10, Math.min(100, meter.ratioPct))}%` }}
                    />
                  </div>
                  <p className="mt-1 truncate text-[10.5px] text-[var(--ink-subtle)]">
                    {meter.sources.join(' · ')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
