'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bookmark,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Undo2,
} from 'lucide-react';
import ClockScheduleCard, { PillBagSlotGrid } from './ClockScheduleCard';
import ConflictVerdictCard from './ConflictVerdictCard';
import AiSafetyReportCard from './AiSafetyReportCard';
import SymptomBriefPanel from './SymptomBriefPanel';
import PrescriptionScannerCard, { type ScanResultPayload } from './PrescriptionScannerCard';
import CrossCountryDiscoveryCard from './CrossCountryDiscoveryCard';
import CabinetProductPicker from './CabinetProductPicker';
import ApiStateBanner from './ApiStateBanner';
import { PRESCRIPTION_MEDS, SCENARIO_PRESETS } from '@/lib/dur-rules';
import { buildPersonalizedAiReport } from '@/lib/ai-report-card';
import {
  autoSpaceSchedule,
  buildClockEntries,
  buildPharmacistShareText,
  computeActiveDoseSummary,
  DEFAULT_RHYTHM,
  evaluateConflicts,
  generateDailyPillIcs,
} from '@/lib/pill-clock';
import { renderPharmacistCardPng } from '@/lib/card-export';
import {
  genRankCategoryUrl,
  genRankEntityUrl,
  genRankQuestionUrl,
  type CategoryAuditBundle,
  type CoMentionMinefield,
  type CompactAuditQuestion,
  type CrossCountryDiscovery,
  type DailyRhythm,
  type EvaluatedConflict,
  type GenRankRankedBrand,
  type SavedCabinet,
  type WithPillDataBundle,
} from '@/lib/withpill-types';

type WorkbenchTab = 'clock' | 'symptom' | 'picker' | 'global';

const QUICK_RX_IDS = [
  { id: 'rx-bp-ccb', label: '혈압약' },
  { id: 'rx-metformin', label: '당뇨약' },
  { id: 'rx-thyroid', label: '갑상선약' },
  { id: 'rx-antibiotic-fq', label: '항생제' },
  { id: 'rx-warfarin', label: '항응고제' },
  { id: 'rx-statin', label: '고지혈증약' },
] as const;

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
  auditQuestions: CompactAuditQuestion[];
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
  const [customHours, setCustomHours] = useState<Record<string, number>>({});
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [autoSpacedBanner, setAutoSpacedBanner] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  // Weekly revisit & /runs API state (slow >1.5s, error + retry)
  const [savedCabinet, setSavedCabinet] = useState<SavedCabinet | null>(null);
  const [excludedBackup, setExcludedBackup] = useState<{ prevItemIds: string[]; label: string } | null>(null);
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
        map.set(e.id, { kind: 'danger', label: e.kind === 'rx' ? '병용 확인' : '오늘 제외' });
      } else if (hasDuplicate) {
        map.set(e.id, { kind: 'danger', label: '중복 주의' });
      } else if (spacingRule) {
        map.set(e.id, { kind: 'spacing', label: `${spacingRule.rule.minGapHours}h 띄우기` });
      } else {
        map.set(e.id, { kind: 'safe', label: '복용 가능' });
      }
    }
    return map;
  }, [entries, dedupedConflicts]);

  const aiReport = useMemo(
    () =>
      buildPersonalizedAiReport(
        medIds,
        selectedItems,
        data.auditQuestions,
        data.allItems,
        liveWeek
      ),
    [medIds, selectedItems, data.auditQuestions, data.allItems, liveWeek]
  );

  const activeConflicts = dedupedConflicts.filter((c) => c.isTimeOverlap);
  const dangerConflicts = activeConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  );
  const dangerCount = dangerConflicts.length;
  const spacingCount = activeConflicts.filter((c) => c.rule.severity === 'SPACING').length;

  // Determine exact OTC/supplement items to exclude in 1 tap so danger/duplicate conflicts drop to 0
  const dangerTargetItems = useMemo(() => {
    const excludeSet = new Set<string>();
    for (const c of dangerConflicts) {
      if (c.rule.severity === 'DANGER') {
        if (c.itemBKind === 'genrank') excludeSet.add(c.itemBId);
        else if (c.itemAKind === 'genrank') excludeSet.add(c.itemAId);
      }
    }
    for (const c of dangerConflicts) {
      if (c.rule.severity === 'DUPLICATE') {
        if (excludeSet.has(c.itemAId) || excludeSet.has(c.itemBId)) continue;
        if (c.itemBKind === 'genrank') excludeSet.add(c.itemBId);
        else if (c.itemAKind === 'genrank') excludeSet.add(c.itemAId);
      }
    }
    return Array.from(excludeSet)
      .map((id) => itemMap.get(id))
      .filter((x): x is GenRankRankedBrand => Boolean(x));
  }, [dangerConflicts, itemMap]);

  // Concrete weekly revisit rank delta for items currently inside the user's pill bag
  const weeklyRankHighlights = useMemo(() => {
    return selectedItems.slice(0, 3).map((item) => {
      const delta = item.previousRank !== null ? item.previousRank - item.rank : null;
      const trend =
        delta === null ? '신규' : delta > 0 ? `▲${delta}` : delta < 0 ? `▼${Math.abs(delta)}` : '유지';
      return { id: item.id, name: item.name, slug: item.slug, rank: item.rank, trend };
    });
  }, [selectedItems]);

  // Envelope headline & Pharmacist Inspection Stamp state
  const stampState =
    entries.length === 0
      ? {
          key: 'empty',
          color: 'text-[var(--ink-subtle)]',
          main: '약통 비움',
          sub: '약 선택',
          summary: '처방전을 촬영하거나 아래에서 처방약을 1탭으로 고르면 검수 도장이 찍힙니다.',
        }
      : dangerCount > 0
        ? {
            key: `danger-${dangerCount}`,
            color: 'text-[var(--vermilion)]',
            main: `금기 ${dangerCount}건`,
            sub: '약사 확인',
            summary: `현재 약통 ${entries.length}건 중 병용 금기·성분 중복 ${dangerCount}건이 발견되었습니다.`,
          }
        : spacingCount > 0
          ? {
              key: `spacing-${spacingCount}`,
              color: 'text-[var(--ochre)]',
              main: `간격 ${spacingCount}건`,
              sub: '시간 조정',
              summary: `현재 약통 ${entries.length}건 중 흡수 방해 간격 조정 ${spacingCount}건이 필요합니다.`,
            }
          : {
              key: `safe-${entries.length}`,
              color: 'text-[var(--pharmacy)]',
              main: '복용 안전',
              sub: '충돌 0건',
              summary: `현재 약통 ${entries.length}건 간 주요 병용 충돌이 없습니다. 아래 4칸 시간표대로 복용하세요.`,
            };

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
    setExcludedBackup(null);
    setSelectedEntryId(null);
    setActiveTab('clock');
  }

  function handleSelectNoPrescription() {
    setMedIds([]);
    setScanOpen(false);
    setAutoSpacedBanner(null);
    setExcludedBackup(null);
    showToast('처방약 없음으로 설정했습니다. 상비약·영양제·음주 충돌만 점검합니다.');
  }

  function toggleMed(id: string) {
    setAutoSpacedBanner(null);
    setExcludedBackup(null);
    setMedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleItem(item: GenRankRankedBrand) {
    setAutoSpacedBanner(null);
    setExcludedBackup(null);
    if (item.isLiveSearch && !liveAddedItems.some((x) => x.id === item.id)) {
      setLiveAddedItems((prev) => [...prev, item]);
    }
    setItemIds((prev) => (prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]));
  }

  function handleExcludeSingleItem(targetId: string, targetName: string) {
    setExcludedBackup({ prevItemIds: itemIds, label: targetName });
    const nextItemIds = itemIds.filter((id) => id !== targetId);
    setItemIds(nextItemIds);
    const nextItems = nextItemIds
      .map((id) => itemMap.get(id))
      .filter((x): x is GenRankRankedBrand => Boolean(x));
    const nextEntries = buildClockEntries(medIds, nextItems, rhythm, customHours);
    const spaced = autoSpaceSchedule(nextEntries, rhythm, bundleLite);
    if (spaced.shiftedCount > 0) {
      const nextHours: Record<string, number> = {};
      for (const e of spaced.entries) nextHours[e.id] = e.hour;
      setCustomHours(nextHours);
    }
    setAutoSpacedBanner(`${targetName}을(를) 오늘 약봉투에서 제외해 안전 복용표로 전환했습니다.`);
    showToast(`${targetName} 제외 완료 · 안전 복용표로 전환되었습니다.`);
  }

  function handleResolveDangerSafe() {
    if (dangerTargetItems.length === 0) return;
    const names = dangerTargetItems.map((i) => i.name).join('·');
    const excludeIds = new Set(dangerTargetItems.map((i) => i.id));
    setExcludedBackup({ prevItemIds: itemIds, label: names });
    const nextItemIds = itemIds.filter((id) => !excludeIds.has(id));
    setItemIds(nextItemIds);
    const nextItems = nextItemIds
      .map((id) => itemMap.get(id))
      .filter((x): x is GenRankRankedBrand => Boolean(x));
    const nextEntries = buildClockEntries(medIds, nextItems, rhythm, customHours);
    const spaced = autoSpaceSchedule(nextEntries, rhythm, bundleLite);
    const nextHours: Record<string, number> = {};
    for (const e of spaced.entries) nextHours[e.id] = e.hour;
    setCustomHours(nextHours);
    setAutoSpacedBanner(
      `${names}을(를) 오늘 약봉투에서 제외하고 안전 복용표로 정리했습니다. 약사에게 안전한 대체 성분을 문의하세요.`
    );
    showToast(`${names} 제외 · 검수 판정이 안전 복용표로 갱신되었습니다.`);
  }

  function handleUndoSafeSwap() {
    if (!excludedBackup) return;
    setItemIds(excludedBackup.prevItemIds);
    setCustomHours({});
    setAutoSpacedBanner(null);
    setExcludedBackup(null);
    showToast('이전 약봉투 구성으로 되돌렸습니다.');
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
    setExcludedBackup(null);
    const parts: string[] = [];
    if (foundMedIds.length > 0) parts.push(`처방약 ${foundMedIds.length}종`);
    if (foundItemIds.length > 0) parts.push(`제품 ${foundItemIds.length}종`);
    showToast(`${parts.join(' · ')} · 식약처 용법 & 약봉투 검수표 적용 완료`);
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
    setExcludedBackup(null);
    showToast(`${brandA} + ${brandB} 조합을 약봉투 검수표에 올렸습니다.`);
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
      showToast('내 약통을 저장했습니다. 매주 일요일 새 회차마다 변동 사항을 비교할 수 있습니다.');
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

  const tabItems = [
    {
      id: 'clock' as const,
      label: '① 약봉투 검수표',
      badge:
        entries.length === 0
          ? '0'
          : dangerCount > 0
            ? `경고 ${dangerCount}`
            : spacingCount > 0
              ? `간격 ${spacingCount}`
              : '안전',
      badgeColor:
        entries.length === 0
          ? 'text-[var(--ink-subtle)]'
          : dangerCount > 0
            ? 'text-[var(--vermilion)]'
            : spacingCount > 0
              ? 'text-[var(--ochre)]'
              : 'text-[var(--pharmacy)]',
    },
    {
      id: 'symptom' as const,
      label: '② 증상별 상담표',
      badge: medIds.length > 0 ? `처방 ${medIds.length}` : '없음',
      badgeColor: 'text-[var(--ink-subtle)]',
    },
    {
      id: 'picker' as const,
      label: '③ 약·영양제 선택',
      badge: `${entries.length}`,
      badgeColor: 'text-[var(--ink-subtle)]',
    },
    {
      id: 'global' as const,
      label: '④ 한·미·일 출처 비교',
      badge: '3개국',
      badgeColor: 'text-[var(--ink-subtle)]',
    },
  ];

  const koOtc = data.crossCountryDiscovery?.otcCitations.find((c) => c.language === 'ko');
  const enOtc = data.crossCountryDiscovery?.otcCitations.find((c) => c.language === 'en');
  const jaOtc = data.crossCountryDiscovery?.otcCitations.find((c) => c.language === 'ja');
  const koVit = data.crossCountryDiscovery?.vitaminCitations.find((c) => c.language === 'ko');
  const enVit = data.crossCountryDiscovery?.vitaminCitations.find((c) => c.language === 'en');
  const portalVsEnRatio =
    koOtc && enOtc && enOtc.portalPct > 0 ? (koOtc.portalPct / enOtc.portalPct).toFixed(1) : '11.5';
  const portalVsJaRatio =
    koOtc && jaOtc && jaOtc.portalPct > 0 ? (koOtc.portalPct / jaOtc.portalPct).toFixed(1) : '15.6';
  const topCoMentions = (data.coMentionMinefield?.duplicatePairs || []).slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-3 sm:px-6 sm:pt-5 md:pb-14">
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-[4px] bg-[var(--ink)] px-4 py-2.5 text-center text-[12.5px] font-semibold text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}

      {/* TYPOGRAPHY-FIRST EDITORIAL HERO (Compact above-the-fold on 390px mobile) */}
      <section className="pb-3 sm:pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] text-[var(--ink-subtle)]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono-num font-bold text-[var(--pharmacy)]">
              GENRANK {liveWeek} 측정 · 매주 일요일 재채점 ({countdown})
            </span>
            <button
              type="button"
              onClick={() => void handleCheckFreshness()}
              disabled={syncChecking}
              className="inline-flex items-center gap-1 font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${syncChecking ? 'animate-spin' : ''}`} />
              새 회차 확인
            </button>
          </div>
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-bold text-[var(--ink)] underline underline-offset-2"
          >
            출처: GenRank.com
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <h1 className="mt-1.5 break-keep text-[22px] font-bold leading-[1.26] tracking-tight text-[var(--ink)] sm:mt-2.5 sm:text-[34px]">
          AI가 추천한 약·영양제, 지금 드시는 처방약과{' '}
          <span className="rx-blank-pill">같이 삼켜도</span> 될까요?
        </h1>

        <p className="mt-1.5 max-w-[68ch] text-[13.5px] leading-relaxed text-[var(--ink-muted)] sm:mt-2.5 sm:text-[15.5px]">
          건강 AI 답변{' '}
          <a
            href={genRankCategoryUrl('products-health-otc')}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-num font-bold text-[var(--vermilion)] underline underline-offset-2"
          >
            {data.overallAudit.healthOnlySilenceRatePct}%
          </a>
          가 처방약 병용 금기를 빠뜨립니다(한국 블로그 인용{' '}
          <strong className="font-mono-num text-[var(--ink)]">{koOtc?.portalPct ?? 43.8}%</strong> · 북미의{' '}
          <strong className="font-mono-num text-[var(--ink)]">{portalVsEnRatio}배</strong>). 처방전을 찍거나 아래 처방약을 누르면{' '}
          <strong className="text-[var(--ink)]">4칸 조제 약봉투 복용표 · 1탭 금기 교체 · 매일 알람(.ics)</strong>을 바로 만듭니다.
        </p>

        {/* 44px+ Mobile-First Action Strip (2-col on mobile to pull Pill Envelope above the fold) */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => setScanOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] bg-[var(--pharmacy)] px-3 py-2 text-[12.5px] font-bold text-white hover:bg-[var(--pharmacy-hover)] active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 sm:text-[13px] cursor-pointer"
          >
            <Camera className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="truncate">처방전·약봉투 촬영</span>
          </button>

          <button
            type="button"
            onClick={handleSelectNoPrescription}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border-[1.5px] px-3 py-2 text-[12.5px] font-bold transition-colors sm:px-3.5 sm:text-[13px] cursor-pointer ${
              medIds.length === 0
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-[var(--ink)] bg-white text-[var(--ink)] hover:bg-[var(--surface-tint)]'
            }`}
          >
            <CheckCircle2 className={`h-4 w-4 shrink-0 ${medIds.length === 0 ? 'text-[var(--accent-mint)]' : 'text-[var(--pharmacy)]'}`} />
            <span className="truncate">처방약 없이 시작</span>
          </button>

          {savedCabinet ? (
            <button
              type="button"
              onClick={handleRestoreSavedCabinet}
              className="col-span-2 inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--masthead)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--ink)] hover:bg-white sm:col-span-1 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
              저장 약통 ({savedCabinet.label} · {savedCabinet.savedWeek})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveCabinet}
              disabled={entries.length === 0}
              className="hidden sm:inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--masthead)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--ink-muted)] hover:bg-white hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
              내 약통 저장 · 주간 추적
            </button>
          )}
        </div>

        {/* Explicit Slow / Error API State Banners */}
        {syncSlow && (
          <div className="mt-3">
            <ApiStateBanner
              kind="slow"
              compact
              title="GenRank 최신 회차(/runs) 응답이 평소보다 느립니다."
              detail="응답 전까지 동기화된 최신 회차 데이터를 그대로 사용하실 수 있습니다."
            />
          </div>
        )}

        {syncError && (
          <div className="mt-3">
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

      {/* EDITORIAL UNDERLINE 4-TAB BAR (44px+ touch, 320px scroll-safe) */}
      <nav
        id="workbench-tabs"
        role="tablist"
        aria-label="같이 삼키면 작업 탭"
        className="scroll-mt-16 flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b-[1.5px] border-[var(--ink)] no-scrollbar"
      >
        {tabItems.map((tab) => {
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
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border-b-[3px] px-3 py-2 text-[12.5px] transition-colors sm:px-3.5 sm:text-[13px] cursor-pointer ${
                active
                  ? 'border-[var(--ink)] font-black text-[var(--ink)]'
                  : 'border-transparent font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`font-mono-num text-[11px] font-bold ${tab.badgeColor}`}>
                {tab.badge}
              </span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1 PANEL: THE KOREAN PHARMACY PILL ENVELOPE (약국 조제 약봉투 본체) */}
      <div
        id="panel-clock"
        role="tabpanel"
        aria-labelledby="tab-clock"
        hidden={activeTab !== 'clock'}
        className={activeTab === 'clock' ? 'block' : 'hidden'}
      >
        <article id="clock-workbench" className="rx-envelope mt-3 sm:mt-4 scroll-mt-20">
          <div className="p-3.5 sm:p-6 lg:p-7 space-y-5 sm:space-y-6">
            {/* Envelope Top Header + Tilted Animated Pharmacist Inspection Stamp */}
            <header className="border-b-[1.5px] border-[var(--ink)] pb-4 space-y-3">
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono-num text-[11px] font-bold tracking-wide text-[var(--pharmacy)]">
                    WITHPILL 조제 검수 봉투 · GENRANK {liveWeek}
                  </div>
                  <h2 className="text-[18px] font-black tracking-tight text-[var(--ink)] sm:text-[23px]">
                    {aiReport.profileLabel} · 오늘의 조제 검수표
                  </h2>
                  <p className="text-[12.5px] sm:text-[13px] text-[var(--ink-muted)]">{stampState.summary}</p>
                </div>

                <div
                  key={stampState.key}
                  className={`rx-stamp rx-stamp-animate shrink-0 ${stampState.color}`}
                  aria-label={`검수 판정: ${stampState.main}`}
                >
                  <div>
                    <div className="font-mono-num text-[9.5px] font-bold tracking-widest">검수 판정</div>
                    <div className="mt-0.5 text-[15px] font-black">{stampState.main}</div>
                    <div className="font-mono-num text-[9.5px] font-bold">{stampState.sub}</div>
                  </div>
                </div>
              </div>

              {/* Result -> Immediate 1-Tap Action Strip right beside the verdict (zero scrolling needed) */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {dangerCount > 0 && dangerTargetItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleResolveDangerSafe}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[4px] bg-[var(--vermilion)] px-3.5 py-2 text-[12.5px] font-bold text-white hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    금기 약({dangerTargetItems.map((i) => i.name).join('·')}) 제외하고 안전 복용표로 전환
                  </button>
                ) : spacingCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleAutoSpace}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[4px] bg-[var(--ink)] px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-[var(--ink-strong)] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
                    간격 {spacingCount}건 · 안전 간격으로 1탭 재배치
                  </button>
                ) : entries.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleDownloadCardPng}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[4px] bg-[var(--pharmacy)] px-3.5 py-2 text-[12.5px] font-bold text-white hover:bg-[var(--pharmacy-hover)] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    약봉투 처방지 (.png) 저장
                  </button>
                ) : null}

                {entries.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadIcs}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[4px] border-[1.5px] border-[var(--ink)] bg-white px-3 py-1.5 text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--surface-tint)] cursor-pointer"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                      매일 알람 (.ics)
                    </button>
                    {dangerCount > 0 && (
                      <button
                        type="button"
                        onClick={handleDownloadCardPng}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[4px] border border-[var(--hairline-strong)] bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-tint)] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                        약봉투 카드 (.png)
                      </button>
                    )}
                  </>
                )}

                {excludedBackup && (
                  <button
                    type="button"
                    onClick={handleUndoSafeSwap}
                    className="inline-flex min-h-[42px] items-center gap-1 rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--surface-tint)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink)] hover:bg-white cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    {excludedBackup.label} 되돌리기
                  </button>
                )}
              </div>

              {/* Zero-Friction 1-Tap Quick Prescription Strip right on screen 1 (no tabs needed) */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--hairline)] pt-2.5">
                <span className="text-[11px] font-bold text-[var(--ink-subtle)] mr-1">
                  내 처방약 바로 선택:
                </span>
                {QUICK_RX_IDS.map((rx) => {
                  const active = medIds.includes(rx.id);
                  return (
                    <button
                      key={rx.id}
                      type="button"
                      onClick={() => toggleMed(rx.id)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[34px] items-center rounded-[3px] border px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                          : 'border-[var(--hairline-strong)] bg-[var(--surface-tint)] text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white'
                      }`}
                    >
                      {active ? `✓ ${rx.label}` : rx.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => switchTab('picker', true)}
                  className="inline-flex min-h-[34px] items-center gap-0.5 rounded-[3px] border border-dashed border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--pharmacy)] hover:bg-white cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  약·영양제 180종 추가
                </button>
              </div>

              {/* Concrete Weekly Revisit Delta Strip (Live GenRank previous_rank diff) */}
              {weeklyRankHighlights.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-tint)] px-3 py-2 text-[11.5px] text-[var(--ink-muted)] border border-[var(--hairline)]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-mono-num font-bold text-[var(--pharmacy)]">
                      주간 변동 ({liveWeek})
                    </span>
                    {weeklyRankHighlights.map((h) => (
                      <a
                        key={h.id}
                        href={genRankEntityUrl(h.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] hover:underline"
                      >
                        {h.name}{' '}
                        <span className="font-mono-num text-[var(--pharmacy)]">
                          #{h.rank} ({h.trend})
                        </span>
                        <ExternalLink className="h-2.5 w-2.5 text-[var(--ink-subtle)]" />
                      </a>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveCabinet}
                    className="font-semibold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)] cursor-pointer"
                  >
                    일요일({countdown}) 재채점 저장
                  </button>
                </div>
              )}
            </header>

            {/* SECTION 1: 4-Slot Korean Pharmacy Pill Bag Chart ([아침·점심·저녁·취침]) */}
            <PillBagSlotGrid
              sortedEntries={sortedEntries}
              entryStatusMap={entryStatusMap}
              itemMap={itemMap}
              rhythm={rhythm}
              customHours={customHours}
              selectedEntryId={selectedEntryId}
              liveWeek={liveWeek}
              onChangeRhythm={(field, value) => {
                setRhythm((prev) => ({ ...prev, [field]: value }));
                setCustomHours({});
              }}
              onResetCustomHours={() => {
                setCustomHours({});
                setAutoSpacedBanner(null);
              }}
              onSelectEntry={(id) => setSelectedEntryId(id)}
              onAdjustHour={adjustEntryHour}
              onRemoveEntry={(entry) =>
                entry.kind === 'rx'
                  ? toggleMed(entry.id)
                  : setItemIds((prev) => prev.filter((x) => x !== entry.id))
              }
            />

            {/* SECTION 2: 24h Conflict Dial (Left) + Hairline Conflict Ledger & Ingredient Totals (Right) */}
            <div className="grid items-start gap-6 lg:grid-cols-[310px_1fr]">
              <ClockScheduleCard
                entries={entries}
                dedupedConflicts={dedupedConflicts}
                rhythm={rhythm}
                selectedEntryId={selectedEntryId}
                autoSpacedBanner={autoSpacedBanner}
                onSelectEntry={(id) => setSelectedEntryId(id)}
                onAutoSpace={handleAutoSpace}
                onOpenPicker={() => switchTab('picker', true)}
                onDownloadIcs={handleDownloadIcs}
                onDownloadCardPng={handleDownloadCardPng}
              />

              <ConflictVerdictCard
                entriesCount={entries.length}
                dedupedConflicts={dedupedConflicts}
                dose={dose}
                categories={data.categories}
                itemMap={itemMap}
                liveWeek={liveWeek}
                onSaveCabinet={handleSaveCabinet}
                onCopySummary={() => void handleCopySummary()}
                onCopyShareLink={() => void handleCopyShareLink()}
                onClearCabinet={() => {
                  setMedIds([]);
                  setItemIds([]);
                  setCustomHours({});
                  setAutoSpacedBanner(null);
                  setExcludedBackup(null);
                }}
                onOpenPicker={() => switchTab('picker', true)}
                onLoadDefaultPreset={() => applyPreset(SCENARIO_PRESETS[0].id)}
                onExcludeItem={handleExcludeSingleItem}
              />
            </div>

            {/* SECTION 3: Tear-Off Personalized AI 6-Surface Safety Report Card */}
            <AiSafetyReportCard
              report={aiReport}
              countdown={countdown}
              onSaveCabinet={handleSaveCabinet}
              onToast={showToast}
            />

            {/* SECTION 4: Visible Cross-Country (ko/en/ja) & Co-Mention Duplicate Discovery Ledger (always in Tab 1 DOM) */}
            {(data.crossCountryDiscovery || topCoMentions.length > 0) && (
              <section
                id="first-screen-discovery"
                className="rx-tear pt-5 space-y-3"
                aria-label="한·미·일 3개국 출처 격차 및 동일 성분 동시 추천 교차 실측"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="font-mono-num text-[11.5px] font-bold text-[var(--pharmacy)]">
                      4. GENRANK 한·미·일 3개국 출처 격차 · 동일 성분 동시 추천 (교차 실측)
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
                      일반 검색에서는 드러나지 않는 3개국 인용 출처 편중과 4주 동시 언급 그래프를 식약처 성분 기준으로 교차 검증했습니다.
                    </p>
                  </div>
                  <Link
                    href="/audit"
                    className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--ink)] underline underline-offset-2"
                  >
                    전수 감사 보고서
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="grid gap-4 border-y-[1.5px] border-[var(--ink)] bg-[var(--surface-tint)]/70 p-3.5 sm:p-4 lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-[var(--hairline-strong)]">
                  {/* Left: 3-Country Citation Disparity */}
                  <div className="space-y-2 lg:pr-5">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
                      <span className="font-extrabold text-[var(--ink)]">
                        일반의약품 포털 블로그 인용률 — 한·미·일 3개국 비교
                      </span>
                      <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                        ko {koOtc?.weekStart || liveWeek} · en/ja {enOtc?.weekStart || '2026-11-29'}
                      </span>
                    </div>
                    <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-1.5 text-center sm:gap-2">
                      <div className="border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)]/70 px-1.5 py-2 sm:px-2">
                        <div className="text-[11px] font-bold text-[var(--ink)]">한국 (KO)</div>
                        <div className="font-mono-num text-[17px] font-black text-[var(--vermilion)] sm:text-[18px]">
                          {koOtc?.portalPct ?? 43.8}%
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          공공 {koOtc?.publicPct ?? 16.7}%
                        </div>
                        <a
                          href={genRankCategoryUrl('products-health-otc', 'ko')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--pharmacy)] underline"
                        >
                          한국 원문
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <div className="border border-[var(--hairline-strong)] bg-white px-1.5 py-2 sm:px-2">
                        <div className="text-[11px] font-bold text-[var(--ink)]">북미 (EN)</div>
                        <div className="font-mono-num text-[17px] font-black text-[var(--pharmacy)] sm:text-[18px]">
                          {enOtc?.portalPct ?? 3.8}%
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          의학 {enOtc?.referencePct ?? 43.4}%
                        </div>
                        <a
                          href={genRankCategoryUrl('products-health-otc', 'en')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
                        >
                          북미 원문
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <div className="border border-[var(--hairline-strong)] bg-white px-1.5 py-2 sm:px-2">
                        <div className="text-[11px] font-bold text-[var(--ink)]">일본 (JA)</div>
                        <div className="font-mono-num text-[17px] font-black text-[var(--pharmacy)] sm:text-[18px]">
                          {jaOtc?.portalPct ?? 2.8}%
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          공공 {jaOtc?.publicPct ?? 30.6}%
                        </div>
                        <a
                          href={genRankCategoryUrl('products-health-otc', 'ja')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--ink-muted)] underline hover:text-[var(--ink)]"
                        >
                          일본 원문
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                      한국 AI의 블로그 인용은 북미의 <strong className="font-mono-num text-[var(--vermilion)]">{portalVsEnRatio}배</strong>, 일본의{' '}
                      <strong className="font-mono-num text-[var(--vermilion)]">{portalVsJaRatio}배</strong>이며, 비타민 의학 출처도 북미{' '}
                      <strong className="font-mono-num text-[var(--ink)]">{enVit?.referencePct ?? 55.0}%</strong> vs 한국{' '}
                      <strong className="font-mono-num text-[var(--vermilion)]">{koVit?.referencePct ?? 4.8}%</strong>로 11.5배 차이입니다.{' '}
                      <a
                        href={genRankCategoryUrl('products-health-vitamins', 'ko')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-[var(--pharmacy)] underline"
                      >
                        비타민 원문
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </p>
                  </div>

                  {/* Right: 4-Week Co-Mention Same-Ingredient Duplicates */}
                  <div className="space-y-2 lg:pl-5">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
                      <span className="font-extrabold text-[var(--ink)]">
                        같은 AI 답변 속 동일 성분 동시 추천 (4주 실측)
                      </span>
                      <a
                        href={genRankCategoryUrl('products-health-otc', 'ko')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-num inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] underline"
                      >
                        {data.coMentionMinefield?.windowFrom || '2026-12-06'}~{data.coMentionMinefield?.windowTo || liveWeek}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    <ul className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)] text-[12px]">
                      {topCoMentions.map((pair) => (
                        <li
                          key={`${pair.brandA}-${pair.brandB}`}
                          className="flex flex-wrap items-center justify-between gap-2 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <a
                                href={genRankEntityUrl(pair.slugA)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-extrabold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                              >
                                {pair.brandA}
                              </a>
                              <span className="text-[var(--ink-subtle)]">↔</span>
                              <a
                                href={genRankEntityUrl(pair.slugB)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-extrabold text-[var(--ink)] underline underline-offset-2 hover:text-[var(--pharmacy)]"
                              >
                                {pair.brandB}
                              </a>
                              <span className="font-mono-num rounded-[2px] bg-[var(--vermilion-soft)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--vermilion)]">
                                동시 추천 {pair.answers}건
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{pair.riskTag}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleTestCoMentionPair(pair.brandA, pair.brandB)}
                            className="shrink-0 rounded-[3px] border border-[var(--ink)] bg-white px-2 py-1 text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors cursor-pointer"
                          >
                            약봉투로 검증
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}

            {/* Envelope Bottom Source & Medical Priority Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-[1.5px] border-[var(--ink)] pt-3 text-[11px] text-[var(--ink-subtle)]">
              <span>
                출처:{' '}
                <a
                  href={genRankCategoryUrl('products-health-otc')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[var(--ink)] underline"
                >
                  GenRank.com
                </a>{' '}
                ({liveWeek}) · 식품의약품안전처 공공데이터 DUR · 약학정보원
              </span>
              <span>※ 참고용 검수표이며 의사·약사의 진단 및 처방 용법이 항상 우선합니다.</span>
            </div>
          </div>
        </article>
      </div>

      {/* TAB 2 PANEL: Symptom -> GenRank DUR Reverse Filter */}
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
            showToast('안전 후보를 약봉투 검수표에 적용했습니다.');
            switchTab('clock', true);
          }}
        />
      </div>

      {/* TAB 3 PANEL: 180-PRODUCT CATALOG & LIVE SEARCH */}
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
          <div className="mt-4 paper-sheet p-4">
            <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[var(--ink)] pb-2">
              <h3 className="text-[13.5px] font-extrabold text-[var(--ink)]">
                처방약 경고가 빠진 실제 AI 답변 ({liveWeek})
              </h3>
              <Link
                href="/audit"
                className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--ink)] hover:underline"
              >
                전체 감사
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <ul className="rx-rule-list mt-2">
              {relevantSilentQuotes.map((q) => (
                <li key={`${q.questionSlug}-${q.modelId}`} className="py-3 text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="rounded-[2px] border border-[var(--ink)] bg-[var(--surface-tint)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink)]">
                        {q.surfaceName}
                      </span>
                      <Link
                        href={`/question/${encodeURIComponent(q.questionSlug)}`}
                        className="truncate font-bold text-[var(--ink)] hover:underline"
                      >
                        &ldquo;{q.questionText}&rdquo;
                      </Link>
                    </div>
                    <a
                      href={genRankQuestionUrl(q.questionSlug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[var(--pharmacy)] underline underline-offset-2"
                    >
                      GenRank 질문 원문
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                    &ldquo;{cleanQuoteExcerpt(q.excerpt)}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* MOBILE STICKY BOTTOM DOCK (44px+ touch targets + safe-area inset) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-[var(--ink)] bg-[var(--masthead)]/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(20,25,22,0.08)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <div className="min-w-0">
            <div
              className={`text-[12.5px] font-black ${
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
                    : '복용 안전 · 충돌 0건'}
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
                else if (dangerCount > 0 && dangerTargetItems.length > 0) handleResolveDangerSafe();
                else handleAutoSpace();
              }}
              className={`min-h-[44px] rounded-[4px] px-3 py-1.5 text-[12px] font-bold text-white active:scale-[0.99] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer ${
                activeTab === 'clock' && dangerCount > 0 && dangerTargetItems.length > 0
                  ? 'bg-[var(--vermilion)]'
                  : 'bg-[var(--ink)] hover:bg-[var(--ink-strong)]'
              }`}
            >
              {activeTab !== 'clock'
                ? '검수표 보기'
                : dangerCount > 0 && dangerTargetItems.length > 0
                  ? '금기 약 제외'
                  : '간격 재배치'}
            </button>
            <button
              type="button"
              onClick={handleDownloadIcs}
              disabled={entries.length === 0}
              className="min-h-[44px] rounded-[4px] border-[1.5px] border-[var(--ink)] bg-white px-2.5 py-1.5 text-[12px] font-bold text-[var(--ink)] disabled:opacity-40 cursor-pointer"
            >
              .ics
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
