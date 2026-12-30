'use client';

import { Bookmark, CalendarClock, ExternalLink, RefreshCw, RotateCcw } from 'lucide-react';
import {
  genRankCategoryUrl,
  type GenRankRankedBrand,
  type SavedCabinet,
} from '@/lib/withpill-types';
import ApiStateBanner from './ApiStateBanner';

interface WeeklyWatchBarProps {
  liveWeek: string;
  savedCabinet: SavedCabinet | null;
  savedCabinetItems: GenRankRankedBrand[];
  canSaveCurrent: boolean;
  syncChecking: boolean;
  syncSlow: boolean;
  syncError: string | null;
  onSaveCabinet: () => void;
  onRestoreCabinet: () => void;
  onCheckFreshness: () => void;
}

function getNextSundayCountdownLabel(): string {
  const now = new Date();
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  const day = kst.getUTCDay(); // 0=Sun..6=Sat
  const daysUntilSun = day === 0 ? 7 : 7 - day;
  return `다음 일요일 회차 D-${daysUntilSun}`;
}

export default function WeeklyWatchBar({
  liveWeek,
  savedCabinet,
  savedCabinetItems,
  canSaveCurrent,
  syncChecking,
  syncSlow,
  syncError,
  onSaveCabinet,
  onRestoreCabinet,
  onCheckFreshness,
}: WeeklyWatchBarProps) {
  const countdown = getNextSundayCountdownLabel();

  return (
    <section
      id="saved-cabinet"
      aria-label="주간 복약 안전 추적"
      className="mt-3 rounded-xl border border-[var(--hairline-strong)] bg-white px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0 text-[12px]">
          <span className="inline-flex items-center gap-1 rounded bg-[var(--pharmacy-soft)] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[var(--pharmacy)]">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
            {countdown}
          </span>
          {savedCabinet ? (
            <span className="text-[var(--ink)]">
              <strong className="font-bold">저장된 내 약통:</strong> {savedCabinet.label}{' '}
              <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">
                ({savedCabinet.savedWeek} 저장 · 현재 {liveWeek})
              </span>
            </span>
          ) : (
            <span className="text-[var(--ink-muted)]">
              <strong className="font-semibold text-[var(--ink)]">내 약통을 저장</strong>해 두면 매주 일요일 00:00 GenRank 새 회차마다 AI 추천 순위·경고 변동을 바로 확인합니다.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {savedCabinet ? (
            <button
              type="button"
              onClick={onRestoreCabinet}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--ink)] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-black cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              내 약통 불러오기
            </button>
          ) : (
            <button
              type="button"
              onClick={onSaveCabinet}
              disabled={!canSaveCurrent}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--ink)] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3 w-3 text-[var(--pharmacy)]" />
              내 약통 저장
            </button>
          )}
          <button
            type="button"
            onClick={onCheckFreshness}
            disabled={syncChecking}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-[var(--paper)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
            title="GenRank /runs 최신 완료 회차 확인"
          >
            <RefreshCw className={`h-3 w-3 ${syncChecking ? 'animate-spin' : ''}`} />
            새 회차 확인
          </button>
        </div>
      </div>

      {savedCabinet && savedCabinetItems.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[var(--hairline)] pt-2">
          {savedCabinetItems.slice(0, 6).map((item) => {
            const delta =
              typeof item.previousRank === 'number' ? item.previousRank - item.rank : null;
            return (
              <a
                key={item.id}
                href={genRankCategoryUrl(item.categoryKey)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-[var(--paper)] px-2 py-0.5 text-[11px] hover:border-[var(--ink)]"
              >
                <span className="font-semibold text-[var(--ink)]">{item.name}</span>
                <span className="font-mono-num font-bold text-[var(--pharmacy)]">#{item.rank}</span>
                {delta !== null && delta !== 0 && (
                  <span
                    className={`font-mono-num text-[10px] font-bold ${
                      delta > 0 ? 'text-[var(--pharmacy)]' : 'text-[var(--vermilion)]'
                    }`}
                  >
                    {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                  </span>
                )}
                <ExternalLink className="h-2.5 w-2.5 text-[var(--ink-subtle)]" />
              </a>
            );
          })}
        </div>
      )}

      {syncSlow && (
        <div className="mt-2">
          <ApiStateBanner
            kind="slow"
            compact
            title="GenRank 최신 회차(/runs) 응답이 평소보다 느립니다."
            detail="잠시만 기다려 주세요. 응답 전까지 동기화된 최신 회차 데이터를 그대로 사용하실 수 있습니다."
          />
        </div>
      )}

      {syncError && (
        <div className="mt-2">
          <ApiStateBanner
            kind="error"
            compact
            title={syncError}
            actionLabel="다시 확인"
            onAction={onCheckFreshness}
          />
        </div>
      )}
    </section>
  );
}
