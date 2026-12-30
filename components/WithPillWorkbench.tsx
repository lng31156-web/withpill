'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Minus,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import PillClockDial from './PillClockDial';
import SymptomBriefPanel from './SymptomBriefPanel';
import PrescriptionScannerCard, { type ScanResultPayload } from './PrescriptionScannerCard';
import CrossCountryDiscoveryCard from './CrossCountryDiscoveryCard';
import CabinetProductPicker from './CabinetProductPicker';
import ApiStateBanner from './ApiStateBanner';
import { PRESCRIPTION_MEDS, SCENARIO_PRESETS } from '@/lib/dur-rules';
import {
  autoSpaceSchedule,
  buildClockEntries,
  buildPharmacistShareText,
  computeActiveDoseSummary,
  DEFAULT_RHYTHM,
  evaluateConflicts,
  formatHour,
  generateDailyPillIcs,
} from '@/lib/pill-clock';
import { renderPharmacistCardPng } from '@/lib/card-export';
import { findMfdsRecordByQuery } from '@/lib/mfds-dosage';
import {
  genRankCategoryUrl,
  genRankQuestionUrl,
  type CategoryAuditBundle,
  type CoMentionMinefield,
  type CrossCountryDiscovery,
  type DailyRhythm,
  type EvaluatedConflict,
  type GenRankRankedBrand,
  type SavedCabinet,
  type WithPillDataBundle,
} from '@/lib/withpill-types';

type WorkbenchTab = 'clock' | 'symptom' | 'picker' | 'global';

function resolvePresetItemIds(keywords: string[], allItems: GenRankRankedBrand[]): string[] {
  const picked: string[] = [];
  for (const kw of keywords) {
    const clean = kw.toLowerCase();
    const hit =
      allItems.find((i) => i.name.toLowerCase() === clean) ||
      allItems.find((i) => i.name.toLowerCase().includes(clean));
    if (hit && !picked.includes(hit.id)) picked.push(hit.id);
  }
  return picked;
}

function getNextSundayCountdown(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const day = kst.getUTCDay();
  const days = day === 0 ? 7 : 7 - day;
  return `D-${days}`;
}

function cleanQuoteExcerpt(text: string): string {
  return text
    .replace(/\|[-:\s|]+\|/g, ' ')
    .replace(/\|/g, ' · ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface HomeClientPayload {
  latestCompletedWeek: string;
  latestRunWeek: string;
  latestRunStatus: string;
  dataSource: 'live_api' | 'synced_snapshot';
  generatedAt: string;
  overallAudit: WithPillDataBundle['overallAudit'];
  crossCountryDiscovery?: CrossCountryDiscovery;
  coMentionMinefield?: CoMentionMinefield;
  categories: Record<string, Omit<CategoryAuditBundle, 'historySeries'>>;
  categoryOrder: string[];
  allItems: GenRankRankedBrand[];
  freshness: {
    liveKeyConfigured: boolean;
    lastRunsCheckedAt: string | null;
    lastRunsCheckStatus: string;
  };
}

interface WithPillWorkbenchProps {
  data: HomeClientPayload;
  initialMedIds?: string[];
  initialItemIds?: string[];
}

const STORAGE_KEY = 'withpill_saved_cabinet_v1';

export default function WithPillWorkbench({
  data,
  initialMedIds,
  initialItemIds,
}: WithPillWorkbenchProps) {
  const defaultPreset = SCENARIO_PRESETS[0];
  const defaultItemIds = useMemo(
    () => resolvePresetItemIds(defaultPreset.matchKeywords, data.allItems),
    [defaultPreset.matchKeywords, data.allItems]
  );

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('clock');
  const [medIds, setMedIds] = useState<string[]>(
    initialMedIds?.length ? initialMedIds : defaultPreset.medIds
  );
  const [itemIds, setItemIds] = useState<string[]>(
    initialItemIds?.length ? initialItemIds : defaultItemIds
  );
  const [liveAddedItems, setLiveAddedItems] = useState<GenRankRankedBrand[]>([]);
  const [rhythm, setRhythm] = useState<DailyRhythm>(DEFAULT_RHYTHM);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [customHours, setCustomHours] = useState<Record<string, number>>({});
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [mfdsExpandedId, setMfdsExpandedId] = useState<string | null>(null);
  const [autoSpacedBanner, setAutoSpacedBanner] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  // Weekly revisit & /runs freshness state (kept ultra-compact in top bar)
  const [savedCabinet, setSavedCabinet] = useState<SavedCabinet | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [syncChecking, setSyncChecking] = useState(false);
  const [syncSlow, setSyncSlow] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [liveWeek, setLiveWeek] = useState(data.latestCompletedWeek);
  const countdown = useMemo(() => getNextSundayCountdown(), []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedCabinet;
        if (parsed && Array.isArray(parsed.medIds) && Array.isArray(parsed.itemIds)) {
          setSavedCabinet(parsed);
        }
      }
    } catch {
      // ignore localStorage restrictions
    }
  }, []);

  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  const itemMap = useMemo(() => {
    const map = new Map<string, GenRankRankedBrand>();
    for (const item of data.allItems) map.set(item.id, item);
    for (const item of liveAddedItems) map.set(item.id, item);
    return map;
  }, [data.allItems, liveAddedItems]);

  const itemIndex = useMemo(
    () => data.allItems.map((i) => ({ id: i.id, name: i.name })),
    [data.allItems]
  );

  const selectedItems = useMemo(
    () => itemIds.map((id) => itemMap.get(id)).filter((x): x is GenRankRankedBrand => Boolean(x)),
    [itemIds, itemMap]
  );

  const bundleLite = useMemo(
    () => ({ categories: data.categories }) as unknown as WithPillDataBundle,
    [data.categories]
  );

  const entries = useMemo(
    () => buildClockEntries(medIds, selectedItems, rhythm, customHours),
    [medIds, selectedItems, rhythm, customHours]
  );

  const conflicts = useMemo(() => evaluateConflicts(entries, bundleLite), [entries, bundleLite]);

  // Deduplicate conflicts per drug pair (keep highest-severity rule so same pair never spams 2 cards)
  const dedupedConflicts = useMemo(() => {
    const seen = new Set<string>();
    const out: EvaluatedConflict[] = [];
    for (const c of conflicts) {
      const pairKey = [c.itemAId, c.itemBId].sort().join('::');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);
      out.push(c);
    }
    return out;
  }, [conflicts]);

  const dose = useMemo(() => computeActiveDoseSummary(entries), [entries]);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.hour - b.hour),
    [entries]
  );

  // Per-entry actionable schedule status ("뭘 언제 먹을지" at a glance)
  const entryStatusMap = useMemo(() => {
    const map = new Map<string, { kind: 'danger' | 'spacing' | 'safe'; label: string }>();
    for (const e of entries) {
      const related = dedupedConflicts.filter(
        (c) => (c.itemAId === e.id || c.itemBId === e.id) && c.isTimeOverlap
      );
      const hasDanger = related.some((c) => c.rule.severity === 'DANGER');
      const hasDuplicate = related.some((c) => c.rule.severity === 'DUPLICATE');
      const spacingRule = related.find((c) => c.rule.severity === 'SPACING');
      if (hasDanger) {
        map.set(e.id, {
          kind: 'danger',
          label: e.kind === 'rx' ? '병용 확인' : '오늘 제외',
        });
      } else if (hasDuplicate) {
        map.set(e.id, {
          kind: 'danger',
          label: '중복 주의',
        });
      } else if (spacingRule) {
        map.set(e.id, {
          kind: 'spacing',
          label: `${spacingRule.rule.minGapHours}h 띄우기`,
        });
      } else {
        map.set(e.id, { kind: 'safe', label: '복용 가능' });
      }
    }
    return map;
  }, [entries, dedupedConflicts]);

  const activeConflicts = dedupedConflicts.filter((c) => c.isTimeOverlap);
  const dangerCount = activeConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;
  const spacingCount = activeConflicts.filter((c) => c.rule.severity === 'SPACING').length;

  function switchTab(nextTab: WorkbenchTab, scrollToTabs = false) {
    setActiveTab(nextTab);
    if (scrollToTabs) {
      window.setTimeout(() => {
        document.getElementById('workbench-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    }
  }

  function applyPreset(presetId: string) {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMedIds(preset.medIds);
    setItemIds(resolvePresetItemIds(preset.matchKeywords, data.allItems));
    setCustomHours({});
    setAutoSpacedBanner(null);
    setSelectedEntryId(null);
    setActiveTab('clock');
  }

  function handleSelectNoPrescription() {
    setMedIds([]);
    setScanOpen(false);
    setAutoSpacedBanner(null);
    showToast('처방약 없음으로 설정했습니다. 상비약·영양제·음주 충돌만 점검합니다.');
  }

  function toggleMed(id: string) {
    setAutoSpacedBanner(null);
    setMedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleItem(item: GenRankRankedBrand) {
    setAutoSpacedBanner(null);
    if (item.isLiveSearch && !liveAddedItems.some((x) => x.id === item.id)) {
      setLiveAddedItems((prev) => [...prev, item]);
    }
    setItemIds((prev) => (prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]));
  }

  function handleApplyScanDetected(payload: ScanResultPayload, replaceExisting: boolean) {
    const foundMedIds = payload.detectedMeds.map((m) => m.medId);
    const foundItemIds = payload.detectedItems.map((i) => i.itemId);
    if (foundMedIds.length > 0) {
      setMedIds((prev) =>
        replaceExisting ? foundMedIds : Array.from(new Set([...prev, ...foundMedIds]))
      );
      setCustomHours((prev) => {
        const next = { ...prev };
        for (const m of payload.detectedMeds) next[m.medId] = m.suggestedHour;
        return next;
      });
    }
    if (foundItemIds.length > 0) {
      setItemIds((prev) => Array.from(new Set([...prev, ...foundItemIds])));
    }
    setAutoSpacedBanner(null);
    const parts: string[] = [];
    if (foundMedIds.length > 0) parts.push(`처방약 ${foundMedIds.length}종`);
    if (foundItemIds.length > 0) parts.push(`제품 ${foundItemIds.length}종`);
    showToast(`${parts.join(' · ')} · 식약처 용법 적용 완료`);
  }

  function handleTestCoMentionPair(brandA: string, brandB: string) {
    const findBrand = (q: string) =>
      data.allItems.find((i) => i.name === q) ||
      data.allItems.find((i) => i.name.includes(q.slice(0, 3)) || q.includes(i.name.slice(0, 3)));
    const a = findBrand(brandA);
    const b = findBrand(brandB);
    const ids = [a?.id, b?.id].filter((x): x is string => Boolean(x));
    if (ids.length === 0) return;
    setMedIds([]);
    setItemIds(Array.from(new Set(ids)));
    setCustomHours({});
    setAutoSpacedBanner(null);
    showToast(`${brandA} + ${brandB} 조합을 복약 시계에 올렸습니다.`);
    switchTab('clock', true);
  }

  function adjustEntryHour(entryId: string, delta: number) {
    const entry = entries.find((e) => e.id === entryId);
    if (!entry) return;
    const next = ((entry.hour + delta) % 24 + 24) % 24;
    setCustomHours((prev) => ({ ...prev, [entryId]: next }));
    setAutoSpacedBanner(null);
  }

  function handleAutoSpace() {
    const res = autoSpaceSchedule(entries, rhythm, bundleLite);
    const nextMap: Record<string, number> = {};
    for (const e of res.entries) nextMap[e.id] = e.hour;
    setCustomHours(nextMap);
    if (res.shiftedCount > 0) {
      setAutoSpacedBanner(
        `${res.shiftedCount}개 항목의 복용 시각을 안전 간격으로 띄웠습니다.${
          res.unresolvedDangerCount > 0 ? ` (빨간 '오늘 제외' 항목은 약사 상담 필요)` : ''
        }`
      );
    } else if (res.unresolvedDangerCount > 0) {
      setAutoSpacedBanner(`현재 경고 ${res.unresolvedDangerCount}건은 시간 이동이 아니라 같은 날 병용 금기입니다.`);
    } else {
      setAutoSpacedBanner('이미 충돌 없는 24시간 안전 시간표입니다.');
    }
  }

  function handleDownloadIcs() {
    if (entries.length === 0) return showToast('먼저 약을 1개 이상 선택해 주세요.');
    const ics = generateDailyPillIcs(entries, dedupedConflicts, liveWeek);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `같이삼키면_복약알람_${liveWeek}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('매일 복약 알람(.ics)을 저장했습니다.');
  }

  function handleDownloadCardPng() {
    if (entries.length === 0) return showToast('먼저 약통에 항목을 담아 주세요.');
    try {
      const dataUrl = renderPharmacistCardPng(entries, dedupedConflicts, dose, liveWeek);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `같이삼키면_약사카드_${liveWeek}.png`;
      a.click();
      showToast('약사·가족 전달용 카드(.png)를 저장했습니다.');
    } catch {
      showToast('이미지 생성에 실패했습니다.');
    }
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(buildPharmacistShareText(entries, dedupedConflicts, dose, liveWeek));
      showToast('복약 시간표와 약사 질문을 복사했습니다.');
    } catch {
      showToast('복사를 지원하지 않는 환경입니다.');
    }
  }

  function handleSaveCabinet() {
    const next: SavedCabinet = {
      medIds,
      itemIds,
      rhythm,
      savedAt: new Date().toISOString(),
      savedWeek: liveWeek,
      label:
        medIds.length > 0
          ? `${PRESCRIPTION_MEDS.find((m) => m.id === medIds[0])?.name.split(' (')[0] || '내 약통'} 외 ${
              medIds.length + itemIds.length - 1
            }건`
          : `처방약 없음 (${itemIds.length}건)`,
    };
    setSavedCabinet(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      showToast('내 약통을 저장했습니다. 다음 회차에도 바로 불러올 수 있습니다.');
    } catch {
      showToast('저장소에 기록하지 못했습니다.');
    }
  }

  function handleRestoreSavedCabinet() {
    if (!savedCabinet) return;
    setMedIds(savedCabinet.medIds);
    setItemIds(savedCabinet.itemIds);
    setRhythm(savedCabinet.rhythm || DEFAULT_RHYTHM);
    setCustomHours({});
    setActiveTab('clock');
    showToast(`저장된 약통(${savedCabinet.label})을 불러왔습니다.`);
  }

  async function handleCopyShareLink() {
    const params = new URLSearchParams();
    if (medIds.length) params.set('meds', medIds.join(','));
    if (itemIds.length) params.set('items', itemIds.join(','));
    const shareUrl = `${window.location.origin}/?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('가족 공유 링크를 복사했습니다.');
    } catch {
      showToast(shareUrl);
    }
  }

  async function handleCheckFreshness() {
    setSyncChecking(true);
    setSyncSlow(false);
    setSyncError(null);
    const slowTimer = window.setTimeout(() => setSyncSlow(true), 1500);
    try {
      const res = await fetch('/api/cron/sync');
      const json = await res.json();
      if (!res.ok) {
        setSyncError(json.error || `회차 확인 오류 (HTTP ${res.status})`);
      } else {
        setLiveWeek(json.latestCompletedWeek || data.latestCompletedWeek);
        showToast(`GenRank 최신 회차 확인 완료 (${json.latestCompletedWeek})`);
      }
    } catch {
      setSyncError('네트워크 오류로 GenRank 최신 회차를 확인하지 못했습니다.');
    } finally {
      window.clearTimeout(slowTimer);
      setSyncChecking(false);
      setSyncSlow(false);
    }
  }

  const relevantSilentQuotes = useMemo(() => {
    const selectedCats = Array.from(new Set(selectedItems.map((i) => i.categoryKey)));
    const quotes = [];
    for (const ck of selectedCats) {
      const cat = data.categories[ck];
      if (!cat || cat.group === 'drink_alcohol') continue;
      for (const q of cat.sampleSilentQuotes) {
        if (quotes.length >= 2) break;
        quotes.push(q);
      }
    }
    if (quotes.length === 0) {
      const otc = data.categories['products-health-otc'];
      if (otc) quotes.push(...otc.sampleSilentQuotes.slice(0, 2));
    }
    return quotes.slice(0, 2);
  }, [selectedItems, data.categories]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6 md:pb-12">
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-center text-[12.5px] font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}

      {/* ULTRA-CLEAN COMPACT HERO: 2 Actions + Whisper-Thin Weekly Freshness Line */}
      <section className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--ink-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num font-semibold text-[var(--ink-muted)]">
              GENRANK {liveWeek}
            </span>
            <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[var(--pharmacy)] border border-[var(--hairline)]">
              다음 회차 {countdown}
            </span>
            <button
              type="button"
              onClick={() => void handleCheckFreshness()}
              disabled={syncChecking}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${syncChecking ? 'animate-spin' : ''}`} />
              새 회차 확인
            </button>
          </div>
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] hover:underline"
          >
            출처: GenRank.com
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <h1 className="mt-2 break-keep text-[23px] font-extrabold leading-[1.24] tracking-[-0.025em] text-[var(--ink)] sm:text-[31px]">
          AI 추천 약·영양제, 지금 먹는 약과 같이 삼켜도 될까요?
        </h1>

        <p className="mt-1.5 text-[13.5px] text-[var(--ink-muted)] sm:text-[14.5px]">
          건강 AI 답변{' '}
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-num font-bold text-[var(--vermilion)] underline decoration-[#e4b6ae] underline-offset-2"
          >
            {data.overallAudit.healthOnlySilenceRatePct}%
          </a>
          가 처방약 병용 경고를 빠뜨립니다 · 처방전을 찍거나 약을 골라 3초 만에 확인하세요.
        </p>

        {/* Clean 2-Button Entry Only (plus subtle Saved Cabinet restore if user saved one) */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScanOpen((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--pharmacy)] px-3.5 py-2 text-[12.5px] font-bold text-white shadow-xs hover:bg-[#144f3a] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={2} />
            처방전·약봉투 촬영
          </button>

          <button
            type="button"
            onClick={handleSelectNoPrescription}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer ${
              medIds.length === 0
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--parchment)]'
            }`}
          >
            <CheckCircle2 className={`h-3.5 w-3.5 ${medIds.length === 0 ? 'text-[#86efac]' : 'text-[var(--pharmacy)]'}`} />
            처방약 없음 · 건너뛰기
          </button>

          {savedCabinet && (
            <button
              type="button"
              onClick={handleRestoreSavedCabinet}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-white/80 px-3 py-2 text-[12px] font-semibold text-[var(--ink-muted)] hover:bg-white hover:text-[var(--ink)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              저장 약통 ({savedCabinet.label})
            </button>
          )}
        </div>

        {syncSlow && (
          <div className="mt-2.5">
            <ApiStateBanner
              kind="slow"
              compact
              title="GenRank 최신 회차(/runs) 응답이 평소보다 느립니다."
              detail="응답 전까지 동기화된 최신 회차 데이터를 그대로 사용하실 수 있습니다."
            />
          </div>
        )}

        {syncError && (
          <div className="mt-2.5">
            <ApiStateBanner
              kind="error"
              compact
              title={syncError}
              actionLabel="다시 확인"
              onAction={() => void handleCheckFreshness()}
            />
          </div>
        )}

        {scanOpen && (
          <PrescriptionScannerCard
            itemIndex={itemIndex}
            onClose={() => setScanOpen(false)}
            onApplyDetected={handleApplyScanDetected}
            onRemoveDetectedMed={(id) => setMedIds((prev) => prev.filter((x) => x !== id))}
            onRemoveDetectedItem={(id) => setItemIds((prev) => prev.filter((x) => x !== id))}
            onSelectNoPrescription={handleSelectNoPrescription}
            onViewClock={() => {
              setScanOpen(false);
              switchTab('clock', true);
            }}
          />
        )}
      </section>

      {/* CRISP ATTACHED FOLDER TAB BAR — High-contrast separation from white content cards below */}
      <nav
        id="workbench-tabs"
        role="tablist"
        aria-label="같이 삼키면 작업 탭"
        className="mt-2 scroll-mt-16 grid grid-cols-2 gap-1.5 border-b-2 border-[var(--ink)] pb-2 sm:grid-cols-4 sm:gap-2 sm:pb-0"
      >
        {(
          [
            {
              id: 'clock' as const,
              label: '24시간 시계',
              icon: Clock,
              badge:
                entries.length === 0
                  ? '0'
                  : dangerCount > 0
                    ? `경고 ${dangerCount}`
                    : spacingCount > 0
                      ? `간격 ${spacingCount}`
                      : '안전',
              badgeTone:
                entries.length === 0
                  ? 'neutral'
                  : dangerCount > 0
                    ? 'danger'
                    : spacingCount > 0
                      ? 'caution'
                      : 'safe',
            },
            {
              id: 'symptom' as const,
              label: '증상 상담표',
              icon: Stethoscope,
              badge: medIds.length > 0 ? `처방 ${medIds.length}` : '없음',
              badgeTone: 'neutral' as const,
            },
            {
              id: 'picker' as const,
              label: '약·영양제 추가',
              icon: Pill,
              badge: `${entries.length}`,
              badgeTone: 'neutral' as const,
            },
            {
              id: 'global' as const,
              label: '한·미·일 비교',
              icon: Globe2,
              badge: '3개국',
              badgeTone: 'neutral' as const,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg sm:rounded-b-none sm:rounded-t-lg px-3 py-2.5 text-left text-[12.5px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--ink)] text-white shadow-xs'
                  : 'bg-white/75 text-[var(--ink-muted)] border border-[var(--hairline)] sm:border-b-0 hover:bg-white hover:text-[var(--ink)]'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap">
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#86efac]' : 'text-[var(--pharmacy)]'}`} />
                <span>{tab.label}</span>
              </span>
              <span
                className={`font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? tab.badgeTone === 'danger'
                      ? 'bg-[var(--vermilion)] text-white'
                      : tab.badgeTone === 'safe'
                        ? 'bg-[var(--pharmacy)] text-white'
                        : 'bg-white/20 text-white'
                    : tab.badgeTone === 'danger'
                      ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                      : tab.badgeTone === 'caution'
                        ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                        : tab.badgeTone === 'safe'
                          ? 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                          : 'bg-[var(--parchment)] text-[var(--ink-muted)]'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </nav>

      {/* TAB 2 PANEL: Symptom -> GenRank DUR Reverse Filter (SSR-preserved) */}
      <div
        id="panel-symptom"
        role="tabpanel"
        aria-labelledby="tab-symptom"
        hidden={activeTab !== 'symptom'}
        className={activeTab === 'symptom' ? 'block' : 'hidden'}
      >
        <SymptomBriefPanel
          activeMedIds={medIds}
          weekStart={liveWeek}
          onOpenPrescriptionScan={() => {
            setScanOpen(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectNoPrescription={handleSelectNoPrescription}
          onToast={showToast}
          onApplyToClock={(nextMeds, nextItems, symptomLabel) => {
            setMedIds(nextMeds);
            setItemIds(nextItems);
            const resolved = nextItems
              .map((id) => itemMap.get(id))
              .filter((x): x is GenRankRankedBrand => Boolean(x));
            const freshEntries = buildClockEntries(nextMeds, resolved, rhythm, {});
            const spaced = autoSpaceSchedule(freshEntries, rhythm, bundleLite);
            const nextHourMap: Record<string, number> = {};
            for (const e of spaced.entries) nextHourMap[e.id] = e.hour;
            setCustomHours(nextHourMap);
            setSelectedEntryId(null);
            setAutoSpacedBanner(`'${symptomLabel}' 안전 후보만 시간표에 배치했습니다.`);
            showToast('안전 후보를 24시간 시계에 적용했습니다.');
            switchTab('clock', true);
          }}
        />
      </div>

      {/* TAB 1 PANEL: 24H CLOCK + CLEAR ACTIONABLE SCHEDULE ("뭘 언제 먹을지") + CONCISE VERDICTS */}
      <div
        id="panel-clock"
        role="tabpanel"
        aria-labelledby="tab-clock"
        hidden={activeTab !== 'clock'}
        className={activeTab === 'clock' ? 'block' : 'hidden'}
      >
        <section id="clock-workbench" className="mt-4 scroll-mt-20 grid gap-4 lg:grid-cols-[430px_1fr]">
          {/* LEFT: Labeled 24h Clock + Clear "오늘의 복약 시간표 (뭘 언제 먹을지)" */}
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
                      onClick={() => {
                        setCustomHours({});
                        setAutoSpacedBanner(null);
                      }}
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
                        onChange={(e) => {
                          setRhythm((prev) => ({ ...prev, [field]: Number(e.target.value) }));
                          setCustomHours({});
                        }}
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
                  onSelectEntry={(id) => setSelectedEntryId(id)}
                />
              </div>

              {/* CRYSTAL-CLEAR CHRONOLOGICAL SCHEDULE LIST: Tells the user WHAT to take and WHEN at 1 glance */}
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
                            onClick={() => setSelectedEntryId(entry.id)}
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
                              onClick={() => adjustEntryHour(entry.id, -1)}
                              className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                              aria-label={`${entry.shortLabel} 1시간 앞당기기`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustEntryHour(entry.id, 1)}
                              className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                              aria-label={`${entry.shortLabel} 1시간 늦추기`}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                entry.kind === 'rx'
                                  ? toggleMed(entry.id)
                                  : setItemIds((prev) => prev.filter((x) => x !== entry.id))
                              }
                              className="rounded p-1 text-[var(--ink-subtle)] hover:bg-white hover:text-[var(--vermilion)] cursor-pointer"
                              aria-label={`${entry.label} 제거`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Collapsible 1-line official MFDS dosage link (zero wall of text by default) */}
                        {mfds && (
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--hairline)]/70 pt-1 text-[10.5px]">
                            <button
                              type="button"
                              onClick={() => setMfdsExpandedId(mfdsOpen ? null : entry.id)}
                              className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] hover:underline cursor-pointer"
                            >
                              식약처 허가 용법 ({mfds.itemName.split('(')[0]})
                              <ChevronDown className={`h-3 w-3 transition-transform ${mfdsOpen ? 'rotate-180' : ''}`} />
                            </button>
                            <a
                              href={mfds.nedrugUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono-num inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:underline"
                            >
                              #{mfds.itemSeq}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                            {mfdsOpen && mfds.officialDosageSummary && (
                              <p className="w-full pt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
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
                  onClick={handleAutoSpace}
                  disabled={entries.length < 2}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-3 py-2.5 text-[12.5px] font-bold text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#86efac]" />
                  안전 시간표로 자동 띄우기
                </button>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => switchTab('picker', true)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-2 py-2 text-[11.5px] font-bold text-[var(--pharmacy)] hover:bg-[#dceee4] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    약 추가
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    disabled={entries.length === 0}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--hairline-strong)] bg-white px-2 py-2 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                    알람 .ics
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCardPng}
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

          {/* RIGHT: Deduplicated Concise Conflict Verdicts + Compact Dynamic Ingredient Totals */}
          <div className="min-w-0 space-y-4">
            <div className="paper-sheet rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-[var(--ink)]">충돌 판독</h2>
                  {entries.length > 0 && (
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        dangerCount > 0
                          ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                          : spacingCount > 0
                            ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                            : 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                      }`}
                    >
                      {dangerCount > 0 ? `경고 ${dangerCount}건` : spacingCount > 0 ? `간격 ${spacingCount}건` : '충돌 없음'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSaveCabinet}
                    disabled={entries.length === 0}
                    className="inline-flex items-center gap-1 rounded border border-[var(--hairline-strong)] bg-white px-2 py-1 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                  >
                    <Bookmark className="h-3 w-3 text-[var(--pharmacy)]" />
                    저장
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    disabled={entries.length === 0}
                    className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    복사
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    disabled={entries.length === 0}
                    className="rounded border border-[var(--hairline)] bg-white p-1.5 text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                    aria-label="공유 링크 복사"
                  >
                    <Share2 className="h-3 w-3" />
                  </button>
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMedIds([]);
                        setItemIds([]);
                        setCustomHours({});
                        setAutoSpacedBanner(null);
                      }}
                      className="rounded border border-[var(--hairline)] p-1.5 text-[var(--ink-subtle)] hover:bg-[var(--vermilion-soft)] hover:text-[var(--vermilion)] cursor-pointer"
                      aria-label="약통 비우기"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {entries.length === 0 ? (
                <div className="mt-3">
                  <ApiStateBanner
                    kind="empty"
                    title="선택된 약이 없습니다."
                    detail="처방전을 촬영하거나 '약·영양제 추가' 탭에서 복용 중인 약을 골라 주세요."
                    actionLabel="약·영양제 직접 고르기"
                    onAction={() => switchTab('picker', true)}
                    secondaryLabel="감기약 예시 불러오기"
                    onSecondaryAction={() => applyPreset(SCENARIO_PRESETS[0].id)}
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

                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px]">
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

            {/* COMPACT 2-COL DYNAMIC INGREDIENT TOTALS (only actual present ingredients; hidden when empty) */}
            {entries.length > 0 && dose.meters.length > 0 && (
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
          </div>
        </section>
      </div>

      {/* TAB 3 PANEL: 180-PRODUCT CATALOG & LIVE SEARCH (expanded by default inside tab) */}
      <div
        id="panel-picker"
        role="tabpanel"
        aria-labelledby="tab-picker"
        hidden={activeTab !== 'picker'}
        className={activeTab === 'picker' ? 'block' : 'hidden'}
      >
        <CabinetProductPicker
          categories={data.categories}
          categoryOrder={data.categoryOrder}
          medIds={medIds}
          itemIds={itemIds}
          liveWeek={liveWeek}
          defaultOpen
          onViewClock={() => switchTab('clock', true)}
          onToggleMed={toggleMed}
          onClearMeds={handleSelectNoPrescription}
          onToggleItem={toggleItem}
        />
      </div>

      {/* TAB 4 PANEL: 3-Country (ko/en/ja) Gap + /graph Co-Mention + Verbatim Silent AI Quotes */}
      <div
        id="panel-global"
        role="tabpanel"
        aria-labelledby="tab-global"
        hidden={activeTab !== 'global'}
        className={activeTab === 'global' ? 'block' : 'hidden'}
      >
        <CrossCountryDiscoveryCard
          crossCountry={data.crossCountryDiscovery}
          coMention={data.coMentionMinefield}
          liveWeek={liveWeek}
          compact
          onTestPairInClock={handleTestCoMentionPair}
        />

        {relevantSilentQuotes.length > 0 && (
          <div className="mt-4 paper-sheet rounded-xl p-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--hairline)]">
              <h3 className="text-[13.5px] font-bold text-[var(--ink)]">
                처방약 경고가 빠진 실제 AI 답변 ({liveWeek})
              </h3>
              <Link
                href="/audit"
                className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[var(--ink)] hover:underline"
              >
                전체 감사
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-3 grid gap-2.5 md:grid-cols-2">
              {relevantSilentQuotes.map((q) => (
                <div
                  key={`${q.questionSlug}-${q.modelId}`}
                  className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/50 p-3 text-[12px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink)] border border-[var(--hairline)]">
                        {q.surfaceName}
                      </span>
                      <Link
                        href={`/question/${encodeURIComponent(q.questionSlug)}`}
                        className="truncate font-semibold text-[var(--ink)] hover:underline"
                      >
                        &ldquo;{q.questionText}&rdquo;
                      </Link>
                    </div>
                    <a
                      href={genRankQuestionUrl(q.questionSlug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--pharmacy)] hover:underline"
                    >
                      GenRank 원문
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                    &ldquo;{cleanQuoteExcerpt(q.excerpt)}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MOBILE STICKY BOTTOM DOCK */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--hairline-strong)] bg-white/95 px-4 py-2.5 shadow-[0_-2px_10px_rgba(23,25,22,0.06)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <div className="min-w-0">
            <div
              className={`text-[12.5px] font-bold ${
                entries.length === 0
                  ? 'text-[var(--ink-muted)]'
                  : dangerCount > 0
                    ? 'text-[var(--vermilion)]'
                    : spacingCount > 0
                      ? 'text-[var(--ochre)]'
                      : 'text-[var(--pharmacy)]'
              }`}
            >
              {entries.length === 0
                ? '약통 비어 있음'
                : dangerCount > 0
                  ? `병용 경고 ${dangerCount}건`
                  : spacingCount > 0
                    ? `시간 띄우기 ${spacingCount}건`
                    : '충돌 없음'}
            </div>
            <div className="font-mono-num truncate text-[10.5px] text-[var(--ink-muted)]">
              {entries.length === 0
                ? '약을 선택하면 성분을 자동 합산합니다'
                : dose.meters.length > 0
                  ? dose.meters
                      .slice(0, 2)
                      .map((m) => m.compactText)
                      .join(' · ')
                  : `선택 ${entries.length}건 · 누적 주의 성분 없음`}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'clock') switchTab('clock', true);
                else handleAutoSpace();
              }}
              className="rounded-md bg-[var(--ink)] px-3 py-1.5 text-[11.5px] font-semibold text-white cursor-pointer"
            >
              {activeTab !== 'clock' ? '시계 보기' : '자동 띄우기'}
            </button>
            <button
              type="button"
              onClick={handleDownloadIcs}
              disabled={entries.length === 0}
              className="rounded-md border border-[var(--ink)] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink)] disabled:opacity-40 cursor-pointer"
            >
              .ics
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
