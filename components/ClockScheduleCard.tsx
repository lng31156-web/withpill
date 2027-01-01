'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  ChevronDown,
  Download,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import PillClockDial from './PillClockDial';
import { formatHour } from '@/lib/pill-clock';
import { findMfdsRecordByQuery } from '@/lib/mfds-dosage';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  type ClockEntry,
  type DailyRhythm,
  type EvaluatedConflict,
  type GenRankRankedBrand,
} from '@/lib/withpill-types';

export interface EntryStatus {
  kind: 'danger' | 'spacing' | 'safe';
  label: string;
}

interface PillBagSlotGridProps {
  sortedEntries: ClockEntry[];
  entryStatusMap: Map<string, EntryStatus>;
  itemMap: Map<string, GenRankRankedBrand>;
  rhythm: DailyRhythm;
  customHours: Record<string, number>;
  selectedEntryId: string | null;
  liveWeek: string;
  onChangeRhythm: (field: keyof DailyRhythm, value: number) => void;
  onResetCustomHours: () => void;
  onSelectEntry: (id: string) => void;
  onAdjustHour: (entryId: string, delta: number) => void;
  onRemoveEntry: (entry: ClockEntry) => void;
}

const SLOTS = [
  { id: 'morning', label: '아침', range: '05:00~10:59', match: (h: number) => h >= 5 && h < 11 },
  { id: 'lunch', label: '점심', range: '11:00~15:59', match: (h: number) => h >= 11 && h < 16 },
  { id: 'dinner', label: '저녁', range: '16:00~20:59', match: (h: number) => h >= 16 && h < 21 },
  { id: 'bedtime', label: '취침', range: '21:00~04:59', match: (h: number) => h >= 21 || h < 5 },
] as const;

/**
 * Iconic Korean Pharmacy Pill Bag 4-Slot Chart ([아침 · 점심 · 저녁 · 취침])
 * Tells the user at one glance WHAT to take and WHEN, with inline GenRank (/e/, /c/) & MFDS links.
 */
export function PillBagSlotGrid({
  sortedEntries,
  entryStatusMap,
  itemMap,
  rhythm,
  customHours,
  selectedEntryId,
  liveWeek,
  onChangeRhythm,
  onResetCustomHours,
  onSelectEntry,
  onAdjustHour,
  onRemoveEntry,
}: PillBagSlotGridProps) {
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [mfdsExpandedId, setMfdsExpandedId] = useState<string | null>(null);

  return (
    <div id="pill-schedule-grid" data-testid="schedule-timeline" className="scroll-mt-20">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <h3 className="font-extrabold tracking-tight text-[var(--ink)]">
          2. 약봉투 4칸 복용 시간표 (무엇을 언제 먹을지)
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRhythmOpen((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-tint)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
          >
            <span className="font-mono-num">
              생활 {formatHour(rhythm.wakeHour)}~{formatHour(rhythm.sleepHour)}
            </span>
            <ChevronDown className={`h-3 w-3 transition-transform ${rhythmOpen ? 'rotate-180' : ''}`} />
          </button>
          {Object.keys(customHours).length > 0 && (
            <button
              type="button"
              onClick={onResetCustomHours}
              className="inline-flex min-h-[34px] items-center justify-center rounded-[3px] border border-[var(--hairline-strong)] bg-white px-2 text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
              aria-label="시각 초기화"
              title="시각 초기화"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {rhythmOpen && (
        <div className="mb-2.5 grid grid-cols-2 gap-2 rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-tint)] p-2.5 text-[12px] sm:grid-cols-4">
          {(
            [
              ['wakeHour', '기상'],
              ['breakfastHour', '아침'],
              ['lunchHour', '점심'],
              ['dinnerHour', '저녁'],
            ] as const
          ).map(([field, label]) => (
            <label key={field} htmlFor={`rhythm-${field}`} className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink-muted)]">{label}</span>
              <select
                id={`rhythm-${field}`}
                aria-label={`${label} 시각`}
                value={rhythm[field]}
                onChange={(e) => onChangeRhythm(field, Number(e.target.value))}
                className="font-mono-num min-h-[40px] rounded-[3px] border border-[var(--ink)] bg-white px-2 py-0.5 font-semibold text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pharmacy)] cursor-pointer"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHour(h)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {/* 4-Slot Prescription Bag Table (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-1 border-[1.5px] border-[var(--ink)] bg-[var(--surface-tint)] divide-y divide-[var(--ink)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
        {SLOTS.map((slot) => {
          const slotEntries = sortedEntries.filter((e) => slot.match(e.hour));
          return (
            <div
              key={slot.id}
              className="min-w-0 p-3 sm:odd:border-r sm:odd:border-[var(--ink)] lg:odd:border-r-0"
            >
              <div className="flex items-baseline justify-between border-b border-[var(--hairline-strong)] pb-1.5">
                <span className="text-[13px] font-black text-[var(--ink)]">{slot.label}</span>
                <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                  {slotEntries.length > 0 ? `${slotEntries.length}건` : slot.range}
                </span>
              </div>

              {slotEntries.length === 0 ? (
                <p className="py-3 text-[11.5px] text-[var(--ink-subtle)]">복용 예정 없음</p>
              ) : (
                <ul className="mt-2 divide-y divide-[var(--hairline)]">
                  {slotEntries.map((entry) => {
                    const status = entryStatusMap.get(entry.id) || {
                      kind: 'safe' as const,
                      label: '복용 가능',
                    };
                    const isSelected = selectedEntryId === entry.id;
                    const mfds = findMfdsRecordByQuery(
                      entry.shortLabel,
                      entry.kind === 'rx' ? entry.id : null
                    );
                    const mfdsOpen = mfdsExpandedId === entry.id;
                    const brandItem = entry.kind === 'genrank' ? itemMap.get(entry.id) : undefined;
                    const statusColor =
                      status.kind === 'danger'
                        ? 'text-[var(--vermilion)]'
                        : status.kind === 'spacing'
                          ? 'text-[var(--ochre)]'
                          : 'text-[var(--pharmacy)]';

                    return (
                      <li
                        key={entry.id}
                        className={`py-2 first:pt-0.5 last:pb-0.5 ${
                          isSelected ? 'bg-white/90 -mx-1.5 px-1.5 rounded-[2px]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectEntry(entry.id)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono-num text-[11px] font-bold text-[var(--ink-muted)]">
                                {formatHour(entry.hour)}
                              </span>
                              <span className="truncate text-[13px] font-extrabold text-[var(--ink)]">
                                {entry.shortLabel}
                              </span>
                            </div>
                            <span className={`mt-0.5 inline-block text-[11px] font-bold ${statusColor}`}>
                              ● {status.label}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onAdjustHour(entry.id, -1)}
                              className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-[2px] border border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                              aria-label={`${entry.shortLabel} 1시간 앞당기기`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onAdjustHour(entry.id, 1)}
                              className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-[2px] border border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                              aria-label={`${entry.shortLabel} 1시간 늦추기`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveEntry(entry)}
                              className="inline-flex h-9 w-8 sm:h-8 sm:w-7 items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--vermilion)] cursor-pointer"
                              aria-label={`${entry.label} 제거`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Direct Inline Links: GenRank Brand (/e/), Category (/c/), Brand Detail & MFDS Dosage */}
                        {(mfds || brandItem) && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px]">
                            {brandItem && (
                              <>
                                <a
                                  href={genRankEntityUrl(brandItem.slug)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono-num inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] underline underline-offset-2"
                                  title={`GenRank.com ${brandItem.name} 브랜드 원문`}
                                >
                                  GenRank #{brandItem.rank} 원문
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                                <a
                                  href={genRankCategoryUrl(brandItem.categoryKey)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                                >
                                  분야 원문 ({liveWeek.slice(5)})
                                </a>
                                <Link
                                  href={`/brand/${encodeURIComponent(brandItem.slug)}`}
                                  className="text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                                >
                                  상세
                                </Link>
                              </>
                            )}
                            {mfds && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setMfdsExpandedId(mfdsOpen ? null : entry.id)}
                                  className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                                >
                                  식약처 용법
                                  <ChevronDown
                                    className={`h-2.5 w-2.5 transition-transform ${mfdsOpen ? 'rotate-180' : ''}`}
                                  />
                                </button>
                                <a
                                  href={mfds.nedrugUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono-num inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:underline"
                                >
                                  #{mfds.itemSeq}
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              </>
                            )}
                          </div>
                        )}

                        {mfds && mfdsOpen && mfds.officialDosageSummary && (
                          <p className="mt-1 border-l-2 border-[var(--pharmacy)] bg-white px-2 py-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                            <strong className="text-[var(--ink)]">{mfds.itemName.split('(')[0]}:</strong>{' '}
                            {mfds.officialDosageSummary}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ClockDialPaneProps {
  entries: ClockEntry[];
  dedupedConflicts: EvaluatedConflict[];
  rhythm: DailyRhythm;
  selectedEntryId: string | null;
  autoSpacedBanner: string | null;
  onSelectEntry: (id: string) => void;
  onAutoSpace: () => void;
  onOpenPicker: () => void;
  onDownloadIcs: () => void;
  onDownloadCardPng: () => void;
}

/**
 * Left Pane inside the Pharmacy Envelope: 24h Conflict Dial + 44px+ Tactile Primary Actions
 */
export default function ClockScheduleCard({
  entries,
  dedupedConflicts,
  rhythm,
  selectedEntryId,
  autoSpacedBanner,
  onSelectEntry,
  onAutoSpace,
  onOpenPicker,
  onDownloadIcs,
  onDownloadCardPng,
}: ClockDialPaneProps) {
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-1.5 text-[12px]">
        <span className="font-extrabold text-[var(--ink)]">24시간 충돌 시계</span>
        <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">간격 시각화</span>
      </div>

      <PillClockDial
        entries={entries}
        conflicts={dedupedConflicts}
        rhythm={rhythm}
        selectedEntryId={selectedEntryId}
        onSelectEntry={onSelectEntry}
      />

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onAutoSpace}
          disabled={entries.length < 2}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[4px] bg-[var(--ink)] px-3 py-2 text-[13px] font-bold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:opacity-40 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
          안전 간격으로 재배치
        </button>

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1.15fr_1fr_1fr]">
          <button
            type="button"
            onClick={onOpenPicker}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[4px] border-[1.5px] border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-2 py-2 text-[12px] font-bold text-[var(--pharmacy)] hover:bg-[var(--pharmacy-soft)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            약 추가
          </button>
          <button
            type="button"
            onClick={onDownloadIcs}
            disabled={entries.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[4px] border-[1.5px] border-[var(--ink)] bg-white px-2 py-2 text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
            알람 .ics
          </button>
          <button
            type="button"
            onClick={onDownloadCardPng}
            disabled={entries.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[4px] border-[1.5px] border-[var(--ink)] bg-white px-2 py-2 text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            카드 .png
          </button>
        </div>
      </div>

      {autoSpacedBanner && (
        <p className="border-l-[3px] border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-3 py-2 text-[12px] font-semibold text-[var(--pharmacy)]">
          {autoSpacedBanner}
        </p>
      )}
    </div>
  );
}
