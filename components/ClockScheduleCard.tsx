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
  type ClockEntry,
  type DailyRhythm,
  type EvaluatedConflict,
  type GenRankRankedBrand,
} from '@/lib/withpill-types';

interface EntryStatus {
  kind: 'danger' | 'spacing' | 'safe';
  label: string;
}

interface ClockScheduleCardProps {
  entries: ClockEntry[];
  sortedEntries: ClockEntry[];
  dedupedConflicts: EvaluatedConflict[];
  entryStatusMap: Map<string, EntryStatus>;
  itemMap: Map<string, GenRankRankedBrand>;
  rhythm: DailyRhythm;
  customHours: Record<string, number>;
  selectedEntryId: string | null;
  autoSpacedBanner: string | null;
  liveWeek: string;
  onChangeRhythm: (field: keyof DailyRhythm, value: number) => void;
  onResetCustomHours: () => void;
  onSelectEntry: (id: string) => void;
  onAdjustHour: (entryId: string, delta: number) => void;
  onRemoveEntry: (entry: ClockEntry) => void;
  onAutoSpace: () => void;
  onOpenPicker: () => void;
  onDownloadIcs: () => void;
  onDownloadCardPng: () => void;
}

export default function ClockScheduleCard({
  entries,
  sortedEntries,
  dedupedConflicts,
  entryStatusMap,
  itemMap,
  rhythm,
  customHours,
  selectedEntryId,
  autoSpacedBanner,
  liveWeek,
  onChangeRhythm,
  onResetCustomHours,
  onSelectEntry,
  onAdjustHour,
  onRemoveEntry,
  onAutoSpace,
  onOpenPicker,
  onDownloadIcs,
  onDownloadCardPng,
}: ClockScheduleCardProps) {
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [mfdsExpandedId, setMfdsExpandedId] = useState<string | null>(null);

  return (
    <div className="min-w-0 space-y-4">
      <div className="paper-sheet rounded-xl p-4">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2.5">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">오늘의 복약 시간표</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRhythmOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-[var(--hairline-strong)] bg-[var(--paper)]/60 px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
            >
              <span className="font-mono-num">
                {formatHour(rhythm.wakeHour)}~{formatHour(rhythm.sleepHour)}
              </span>
              <ChevronDown className={`h-3 w-3 transition-transform ${rhythmOpen ? 'rotate-180' : ''}`} />
            </button>
            {Object.keys(customHours).length > 0 && (
              <button
                type="button"
                onClick={onResetCustomHours}
                className="rounded border border-[var(--hairline)] p-1 text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
                aria-label="시각 초기화"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {rhythmOpen && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/60 p-2.5 text-[11.5px]">
            {(
              [
                ['wakeHour', '기상'],
                ['breakfastHour', '아침'],
                ['lunchHour', '점심'],
                ['dinnerHour', '저녁'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex items-center justify-between">
                <span className="text-[var(--ink-muted)]">{label}</span>
                <select
                  value={rhythm[field]}
                  onChange={(e) => onChangeRhythm(field, Number(e.target.value))}
                  className="font-mono-num rounded border border-[var(--hairline)] bg-white px-1.5 py-0.5 font-semibold text-[var(--ink)] cursor-pointer"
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

        <div className="mt-2">
          <PillClockDial
            entries={entries}
            conflicts={dedupedConflicts}
            rhythm={rhythm}
            selectedEntryId={selectedEntryId}
            onSelectEntry={onSelectEntry}
          />
        </div>

        {/* Chronological Schedule List with Direct Inline GenRank & MFDS Source Links */}
        {sortedEntries.length > 0 && (
          <div className="mt-3 border-t border-[var(--hairline)] pt-3 space-y-1.5" data-testid="schedule-timeline">
            {sortedEntries.map((entry) => {
              const status = entryStatusMap.get(entry.id) || { kind: 'safe' as const, label: '복용 가능' };
              const isSelected = selectedEntryId === entry.id;
              const mfds = findMfdsRecordByQuery(
                entry.shortLabel,
                entry.kind === 'rx' ? entry.id : null
              );
              const mfdsOpen = mfdsExpandedId === entry.id;
              const brandItem = entry.kind === 'genrank' ? itemMap.get(entry.id) : undefined;

              return (
                <div
                  key={entry.id}
                  className={`rounded-lg border px-2.5 py-2 transition-colors ${
                    status.kind === 'danger'
                      ? 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/55'
                      : status.kind === 'spacing'
                        ? 'border-[#e4cfa8] bg-[var(--ochre-soft)]/50'
                        : isSelected
                          ? 'border-[var(--ink)] bg-[var(--paper)]/60'
                          : 'border-[var(--hairline)] bg-[var(--paper)]/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="font-mono-num shrink-0 rounded bg-white px-1.5 py-0.5 text-[11.5px] font-bold text-[var(--ink)] border border-[var(--hairline)]">
                        {formatHour(entry.hour)}
                      </span>
                      <span className="truncate text-[13px] font-bold text-[var(--ink)]">
                        {entry.shortLabel}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          status.kind === 'danger'
                            ? 'bg-[var(--vermilion)] text-white'
                            : status.kind === 'spacing'
                              ? 'bg-[var(--ochre)] text-white'
                              : 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                        }`}
                      >
                        {status.label}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onAdjustHour(entry.id, -1)}
                        className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                        aria-label={`${entry.shortLabel} 1시간 앞당기기`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustHour(entry.id, 1)}
                        className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                        aria-label={`${entry.shortLabel} 1시간 늦추기`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveEntry(entry)}
                        className="rounded p-1 text-[var(--ink-subtle)] hover:bg-white hover:text-[var(--vermilion)] cursor-pointer"
                        aria-label={`${entry.label} 제거`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Direct Inline Source Row: GenRank Category/Brand Links + Collapsible MFDS Label */}
                  {(mfds || brandItem) && (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-[var(--hairline)]/70 pt-1 text-[10.5px]">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {mfds && (
                          <button
                            type="button"
                            onClick={() => setMfdsExpandedId(mfdsOpen ? null : entry.id)}
                            className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] hover:underline cursor-pointer"
                          >
                            식약처 용법
                            <ChevronDown className={`h-3 w-3 transition-transform ${mfdsOpen ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                        {brandItem && (
                          <a
                            href={genRankCategoryUrl(brandItem.categoryKey)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-num inline-flex items-center gap-0.5 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline"
                          >
                            GenRank #{brandItem.rank} ({liveWeek})
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {brandItem && (
                          <Link
                            href={`/brand/${encodeURIComponent(brandItem.slug)}`}
                            className="text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                          >
                            제품 상세
                          </Link>
                        )}
                        {mfds && (
                          <a
                            href={mfds.nedrugUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-num inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                          >
                            #{mfds.itemSeq}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>

                      {mfds && mfdsOpen && mfds.officialDosageSummary && (
                        <p className="w-full pt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                          <strong className="text-[var(--ink)]">{mfds.itemName.split('(')[0]}:</strong>{' '}
                          {mfds.officialDosageSummary}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Primary Action Controls */}
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={onAutoSpace}
            disabled={entries.length < 2}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-3 py-2.5 text-[12.5px] font-bold text-white hover:bg-black disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#86efac]" />
            안전 시간표로 자동 띄우기
          </button>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onOpenPicker}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-2 py-2 text-[11.5px] font-bold text-[var(--pharmacy)] hover:bg-[#dceee4] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              약 추가
            </button>
            <button
              type="button"
              onClick={onDownloadIcs}
              disabled={entries.length === 0}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--hairline-strong)] bg-white px-2 py-2 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
              알람 .ics
            </button>
            <button
              type="button"
              onClick={onDownloadCardPng}
              disabled={entries.length === 0}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--hairline-strong)] bg-white px-2 py-2 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              카드 .png
            </button>
          </div>
        </div>

        {autoSpacedBanner && (
          <p className="mt-2.5 rounded-md bg-[var(--pharmacy-soft)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--pharmacy)]">
            {autoSpacedBanner}
          </p>
        )}
      </div>
    </div>
  );
}
