'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Bookmark,
  Copy,
  ExternalLink,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import ApiStateBanner from './ApiStateBanner';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  genRankQuestionUrl,
  type ActiveDoseSummary,
  type CategoryAuditBundle,
  type EvaluatedConflict,
  type GenRankRankedBrand,
} from '@/lib/withpill-types';

interface ConflictVerdictCardProps {
  entriesCount: number;
  dedupedConflicts: EvaluatedConflict[];
  dose: ActiveDoseSummary;
  categories: Record<string, Omit<CategoryAuditBundle, 'historySeries'>>;
  itemMap: Map<string, GenRankRankedBrand>;
  liveWeek: string;
  onSaveCabinet: () => void;
  onCopySummary: () => void;
  onCopyShareLink: () => void;
  onClearCabinet: () => void;
  onOpenPicker: () => void;
  onLoadDefaultPreset: () => void;
  onExcludeItem?: (itemId: string, itemName: string) => void;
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

function findConflictGenRankBrand(
  conflict: EvaluatedConflict,
  itemMap: Map<string, GenRankRankedBrand>
): GenRankRankedBrand | null {
  if (conflict.itemBKind === 'genrank') return itemMap.get(conflict.itemBId) || null;
  if (conflict.itemAKind === 'genrank') return itemMap.get(conflict.itemAId) || null;
  return null;
}

/**
 * Right Pane inside the Pharmacy Envelope:
 * Clean 1px ink hairline prescription conflict ledger (zero nested rounded-box clutter)
 * with direct GenRank brand (/e/), category (/c/), and question (/q/) source links + 1-tap safe removal + dynamic ingredient totals.
 */
export default function ConflictVerdictCard({
  entriesCount,
  dedupedConflicts,
  dose,
  categories,
  itemMap,
  liveWeek,
  onSaveCabinet,
  onCopySummary,
  onCopyShareLink,
  onClearCabinet,
  onOpenPicker,
  onLoadDefaultPreset,
  onExcludeItem,
}: ConflictVerdictCardProps) {
  return (
    <div className="min-w-0 space-y-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <h3 className="text-[12.5px] font-extrabold tracking-tight text-[var(--ink)]">
            2. 병용 검수 내역 · GenRank 원문 직결
          </h3>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSaveCabinet}
              disabled={entriesCount === 0}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[var(--hairline-strong)] bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3 w-3 text-[var(--pharmacy)]" />
              저장
            </button>
            <button
              type="button"
              onClick={onCopySummary}
              disabled={entriesCount === 0}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[var(--hairline)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-tint)] disabled:opacity-40 cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              복사
            </button>
            <button
              type="button"
              onClick={onCopyShareLink}
              disabled={entriesCount === 0}
              className="inline-flex min-h-[34px] items-center justify-center rounded-[3px] border border-[var(--hairline)] bg-white px-2 text-[var(--ink-muted)] hover:bg-[var(--surface-tint)] disabled:opacity-40 cursor-pointer"
              aria-label="공유 링크 복사"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
            {entriesCount > 0 && (
              <button
                type="button"
                onClick={onClearCabinet}
                className="inline-flex min-h-[34px] items-center justify-center rounded-[3px] border border-[var(--hairline)] bg-white px-2 text-[var(--ink-subtle)] hover:bg-[var(--vermilion-soft)] hover:text-[var(--vermilion)] cursor-pointer"
                aria-label="약통 비우기"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {entriesCount === 0 ? (
          <ApiStateBanner
            kind="empty"
            title="선택된 약이 없습니다."
            detail="처방전을 촬영하거나 위에서 복용 중인 처방약·상비약을 바로 골라 주세요."
            actionLabel="약·영양제 직접 고르기"
            onAction={onOpenPicker}
            secondaryLabel="감기약 예시 불러오기"
            onSecondaryAction={onLoadDefaultPreset}
          />
        ) : dedupedConflicts.length === 0 ? (
          <div className="flex items-center gap-2 border-y-[1.5px] border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-3.5 py-3.5 text-[13px] font-bold text-[var(--pharmacy)]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            현재 선택된 약 간 주요 병용 금기·간격 충돌이 없습니다.
          </div>
        ) : (
          <ul className="rx-rule-list">
            {dedupedConflicts.map((c) => {
              const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
              const resolvedByTime = !c.isTimeOverlap && c.rule.minGapHours < 24;
              const badgeText = resolvedByTime
                ? `간격 확보 ${c.currentGapHours}h`
                : c.rule.severity === 'DANGER'
                  ? '병용 금기'
                  : c.rule.severity === 'DUPLICATE'
                    ? '성분 중복'
                    : c.rule.severity === 'SPACING'
                      ? `${c.rule.minGapHours}h 띄우기`
                      : '복용 주의';
              const badgeBg = resolvedByTime
                ? 'bg-[var(--pharmacy)] text-white'
                : isDanger
                  ? 'bg-[var(--vermilion)] text-white'
                  : 'bg-[var(--ochre)] text-white';

              const relatedQ = findRelatedQuestionSlug(c, categories);
              const relatedBrand = findConflictGenRankBrand(c, itemMap);

              return (
                <li
                  key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
                  className={`py-3 ${
                    resolvedByTime
                      ? 'bg-[var(--pharmacy-soft)]/35 -mx-1 px-1'
                      : isDanger
                        ? 'bg-[var(--vermilion-soft)]/45 -mx-1 px-1'
                        : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono-num shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10.5px] font-extrabold ${badgeBg}`}
                      >
                        {badgeText}
                      </span>
                      <span className="truncate text-[14px] font-extrabold text-[var(--ink)]">
                        {c.itemAName.split(' (')[0]} + {c.itemBName.split(' (')[0]}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isDanger && c.isTimeOverlap && relatedBrand && onExcludeItem && (
                        <button
                          type="button"
                          onClick={() => onExcludeItem(relatedBrand.id, relatedBrand.name)}
                          className="rounded-[3px] border border-[var(--vermilion-border)] bg-white px-2 py-0.5 text-[11px] font-bold text-[var(--vermilion)] hover:bg-[var(--vermilion)] hover:text-white transition-colors cursor-pointer"
                        >
                          {relatedBrand.name} 제외
                        </button>
                      )}
                      <Link
                        href={`/pair/${c.rule.slug}`}
                        className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--ink)] hover:underline"
                      >
                        상세 근거
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>

                  <p className="mt-1 text-[12.5px] leading-snug text-[var(--ink-muted)]">
                    {c.rule.headline}
                  </p>

                  {/* Direct 3-way GenRank Source Links (/e/ brand, /c/ category, /q/ question) + Official Guideline */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    {relatedBrand && (
                      <a
                        href={genRankEntityUrl(relatedBrand.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-bold text-[var(--pharmacy)] underline underline-offset-2"
                      >
                        GenRank 브랜드 ({relatedBrand.name})
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                    {typeof c.genRankSilencePct === 'number' && c.genRankCategoryKey && (
                      <a
                        href={genRankCategoryUrl(c.genRankCategoryKey)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-num inline-flex items-center gap-0.5 font-bold text-[var(--vermilion)] underline underline-offset-2"
                      >
                        GenRank 분야 · AI 누락 {c.genRankSilencePct}% ({liveWeek})
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                    {relatedQ && (
                      <a
                        href={genRankQuestionUrl(relatedQ.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] underline underline-offset-2"
                        title={relatedQ.text}
                      >
                        GenRank 질문 원문
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                    <a
                      href={c.rule.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                    >
                      {c.rule.sourceName.split(' ')[0]} 기준
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Compact Hairline Dynamic Ingredient Totals (omits 0mg/absent ingredients; hidden when empty) */}
      {entriesCount > 0 && dose.meters.length > 0 && (
        <div data-testid="active-ingredient-meters">
          <div className="flex items-center justify-between border-b border-[var(--ink)] pb-1.5 text-[12px]">
            <h3 className="font-extrabold text-[var(--ink)]">선택 약품 성분 합산</h3>
            <span className="font-mono-num text-[11px] font-semibold text-[var(--ink-subtle)]">
              {dose.meters.length}개 활성 성분
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[var(--hairline)] border-b border-[var(--hairline-strong)] sm:grid-cols-2 sm:divide-y-0">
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
                  className="py-2.5 sm:px-2.5 sm:border-b sm:border-[var(--hairline)] sm:odd:border-r sm:odd:border-[var(--hairline)] sm:odd:pl-0 sm:even:pr-0"
                >
                  <div className="flex items-baseline justify-between gap-2 text-[12px]">
                    <span className="truncate font-bold text-[var(--ink)]">{meter.label}</span>
                    <span className={`font-mono-num shrink-0 font-extrabold ${valueColor}`}>
                      {meter.valueText}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[var(--parchment)]">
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
    </div>
  );
}
