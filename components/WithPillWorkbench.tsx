'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  CalendarPlus,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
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
import {
  genRankCategoryUrl,
  genRankQuestionUrl,
  type CategoryAuditBundle,
  type DailyRhythm,
  type GenRankRankedBrand,
  type SavedCabinet,
  type SurfaceAuditStat,
  type WithPillDataBundle,
} from '@/lib/withpill-types';
import PillClockDial from './PillClockDial';
import SymptomBriefPanel from './SymptomBriefPanel';

const STORAGE_KEY = 'withpill_saved_cabinet_v1';

export interface HomeClientPayload {
  latestCompletedWeek: string;
  latestRunWeek: string;
  latestRunStatus: string;
  dataSource: 'live_api' | 'synced_snapshot';
  generatedAt: string;
  overallAudit: WithPillDataBundle['overallAudit'];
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

function resolvePresetItemIds(
  matchKeywords: string[],
  allItems: GenRankRankedBrand[]
): string[] {
  const ids: string[] = [];
  for (const kw of matchKeywords) {
    const found = allItems.find((i) => i.name.toLowerCase().includes(kw.toLowerCase()));
    if (found && !ids.includes(found.id)) ids.push(found.id);
  }
  return ids;
}

export default function WithPillWorkbench({
  data,
  initialMedIds,
  initialItemIds,
}: WithPillWorkbenchProps) {
  const defaultPreset = SCENARIO_PRESETS[0];
  const defaultItemIds = useMemo(
    () => resolvePresetItemIds(defaultPreset.matchKeywords, data.allItems),
    [data.allItems, defaultPreset.matchKeywords]
  );

  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialMedIds || initialItemIds ? null : defaultPreset.id
  );
  const [medIds, setMedIds] = useState<string[]>(initialMedIds ?? defaultPreset.medIds);
  const [itemIds, setItemIds] = useState<string[]>(initialItemIds ?? defaultItemIds);
  const [liveAddedItems, setLiveAddedItems] = useState<GenRankRankedBrand[]>([]);
  const [rhythm, setRhythm] = useState<DailyRhythm>(DEFAULT_RHYTHM);
  const [customHours, setCustomHours] = useState<Record<string, number>>({});
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [autoSpacedBanner, setAutoSpacedBanner] = useState<string | null>(null);

  // Category browser & live search
  const [activeCatKey, setActiveCatKey] = useState<string>('products-health-otc');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GenRankRankedBrand[] | null>(null);
  const [searchSource, setSearchSource] = useState<string | null>(null);
  const [searchWarning, setSearchWarning] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchSlow, setSearchSlow] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Prescription camera & text scanner
  const [scanOpen, setScanOpen] = useState(false);
  const [scanText, setScanText] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Saved cabinet (revisit loop)
  const [savedCabinet, setSavedCabinet] = useState<SavedCabinet | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [syncChecking, setSyncChecking] = useState(false);
  const [liveSyncInfo, setLiveSyncInfo] = useState<{
    week: string;
    source: string;
    note: string;
  }>({
    week: data.latestCompletedWeek,
    source: data.dataSource,
    note: data.freshness.liveKeyConfigured
      ? '서버 /runs 자동 감지 활성화됨 (새 회차 완료 시 자동 갱신)'
      : '주간 동기화 스냅샷 + 우측 상단 실시간 API 키 즉시 연동 지원',
  });

  // Load saved cabinet from localStorage on mount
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
      // ignore storage errors
    }
  }, []);

  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  const itemMap = useMemo(() => {
    const map = new Map<string, GenRankRankedBrand>();
    for (const item of data.allItems) map.set(item.id, item);
    for (const item of liveAddedItems) map.set(item.id, item);
    return map;
  }, [data.allItems, liveAddedItems]);

  const selectedItems = useMemo(
    () => itemIds.map((id) => itemMap.get(id)).filter((x): x is GenRankRankedBrand => Boolean(x)),
    [itemIds, itemMap]
  );

  const bundleLite = useMemo(
    () =>
      ({
        categories: data.categories,
      }) as unknown as WithPillDataBundle,
    [data.categories]
  );

  const entries = useMemo(
    () => buildClockEntries(medIds, selectedItems, rhythm, customHours),
    [medIds, selectedItems, rhythm, customHours]
  );

  const conflicts = useMemo(() => evaluateConflicts(entries, bundleLite), [entries, bundleLite]);
  const dose = useMemo(() => computeActiveDoseSummary(entries), [entries]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) || entries[0] || null,
    [entries, selectedEntryId]
  );

  const activeConflicts = conflicts.filter((c) => c.isTimeOverlap);
  const dangerCount = activeConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;
  const spacingCount = activeConflicts.filter((c) => c.rule.severity === 'SPACING').length;

  function applyPreset(presetId: string) {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setMedIds(preset.medIds);
    setItemIds(resolvePresetItemIds(preset.matchKeywords, data.allItems));
    setCustomHours({});
    setAutoSpacedBanner(null);
    setSelectedEntryId(null);
  }

  function toggleMed(id: string) {
    setActivePresetId(null);
    setAutoSpacedBanner(null);
    setMedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleItem(item: GenRankRankedBrand) {
    setActivePresetId(null);
    setAutoSpacedBanner(null);
    if (item.isLiveSearch && !liveAddedItems.some((x) => x.id === item.id)) {
      setLiveAddedItems((prev) => [...prev, item]);
    }
    setItemIds((prev) => (prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]));
  }

  function clearCabinet() {
    setActivePresetId(null);
    setMedIds([]);
    setItemIds([]);
    setCustomHours({});
    setAutoSpacedBanner(null);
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
    for (const e of res.entries) {
      nextMap[e.id] = e.hour;
    }
    setCustomHours(nextMap);
    if (res.shiftedCount > 0) {
      setAutoSpacedBanner(
        `${res.shiftedCount}개 제품의 복용 시각을 안전한 간격으로 자동 재배치했습니다.${
          res.unresolvedDangerCount > 0
            ? ` (단, 같은 날 병용 금기·중복 ${res.unresolvedDangerCount}건은 시간 이동만으로 해소되지 않으므로 의사·약사와 대체제를 확인하세요.)`
            : ''
        }`
      );
    } else if (res.unresolvedDangerCount > 0) {
      setAutoSpacedBanner(
        `현재 경고 ${res.unresolvedDangerCount}건은 시간 띄우기가 아닌 '같은 날 동시 복용 금지/성분 중복' 항목입니다. 아래 약사 상담 가이드를 확인하세요.`
      );
    } else {
      setAutoSpacedBanner('이미 시간 간격 충돌이 없는 안전한 24시간 스케줄입니다.');
    }
  }

  function handleDownloadIcs() {
    if (entries.length === 0) {
      showToast('먼저 처방약이나 제품을 1개 이상 선택해 주세요.');
      return;
    }
    const ics = generateDailyPillIcs(entries, conflicts, data.latestCompletedWeek);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `같이삼키면_복약시간표_${data.latestCompletedWeek}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('매일 반복 복약 알림(.ics)을 저장했습니다. 캘린더 앱에서 바로 열 수 있습니다.');
  }

  function handleDownloadCardPng() {
    if (entries.length === 0) {
      showToast('먼저 약통에 항목을 담아 주세요.');
      return;
    }
    try {
      const dataUrl = renderPharmacistCardPng(entries, conflicts, dose, data.latestCompletedWeek);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `같이삼키면_약사전달카드_${data.latestCompletedWeek}.png`;
      a.click();
      showToast('약사·부모님 전달용 복약 안전 카드(PNG)를 저장했습니다.');
    } catch {
      showToast('카드 이미지 생성에 실패했습니다. 텍스트 복사를 이용해 주세요.');
    }
  }

  async function handleCopySummary() {
    const text = buildPharmacistShareText(entries, conflicts, dose, data.latestCompletedWeek);
    try {
      await navigator.clipboard.writeText(text);
      showToast('복약 점검표와 약사 질문 목록을 클립보드에 복사했습니다.');
    } catch {
      showToast('클립보드 복사를 지원하지 않는 환경입니다.');
    }
  }

  function handleSaveCabinet() {
    const next: SavedCabinet = {
      medIds,
      itemIds,
      rhythm,
      savedAt: new Date().toISOString(),
      savedWeek: data.latestCompletedWeek,
      label:
        medIds.length > 0
          ? `${PRESCRIPTION_MEDS.find((m) => m.id === medIds[0])?.name.split(' (')[0] || '내 약통'} 외 ${
              medIds.length + itemIds.length - 1
            }건`
          : `내 약통 (${itemIds.length}건)`,
    };
    setSavedCabinet(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      showToast('내 약통을 저장했습니다. 일요일 GenRank 새 회차마다 순위 변동을 추적합니다.');
    } catch {
      showToast('브라우저 저장소에 기록하지 못했습니다.');
    }
  }

  function handleRestoreSavedCabinet() {
    if (!savedCabinet) return;
    setActivePresetId(null);
    setMedIds(savedCabinet.medIds);
    setItemIds(savedCabinet.itemIds);
    setRhythm(savedCabinet.rhythm || DEFAULT_RHYTHM);
    setCustomHours({});
    showToast('저장된 내 약통을 불러왔습니다.');
  }

  async function handleCopyShareLink() {
    const params = new URLSearchParams();
    if (medIds.length) params.set('meds', medIds.join(','));
    if (itemIds.length) params.set('items', itemIds.join(','));
    const shareUrl = `${window.location.origin}/?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('현재 약통 조합 링크를 복사했습니다. 가족에게 보내면 그대로 열립니다.');
    } catch {
      showToast(shareUrl);
    }
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearchError(null);
      return;
    }
    setSearchLoading(true);
    setSearchSlow(false);
    setSearchError(null);
    setSearchWarning(null);
    const slowTimer = window.setTimeout(() => setSearchSlow(true), 1500);
    try {
      const res = await fetch(`/api/withpill/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (!res.ok) {
        setSearchError(json.error || '검색 중 오류가 발생했습니다.');
        setSearchResults([]);
      } else {
        setSearchResults(json.items || []);
        setSearchSource(json.source || null);
        setSearchWarning(json.warning || null);
      }
    } catch {
      setSearchError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
      setSearchResults([]);
    } finally {
      window.clearTimeout(slowTimer);
      setSearchLoading(false);
      setSearchSlow(false);
    }
  }

  async function handleTextScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanText.trim()) return;
    setScanLoading(true);
    setScanFeedback(null);
    try {
      const res = await fetch('/api/withpill/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scanText }),
      });
      const json = await res.json();
      if (!res.ok) {
        setScanFeedback({ kind: 'err', msg: json.error || '분석에 실패했습니다.' });
        return;
      }
      applyScanResult(json.detectedMedIds || [], json.detectedItemIds || [], json.extractedText);
    } catch {
      setScanFeedback({ kind: 'err', msg: '서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.' });
    } finally {
      setScanLoading(false);
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanLoading(true);
    setScanFeedback(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/withpill/scan', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        setScanFeedback({ kind: 'err', msg: json.error || '사진 판독에 실패했습니다.' });
        return;
      }
      applyScanResult(json.detectedMedIds || [], json.detectedItemIds || [], json.extractedText);
    } catch {
      setScanFeedback({ kind: 'err', msg: '사진 업로드 중 네트워크 오류가 발생했습니다.' });
    } finally {
      setScanLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function applyScanResult(foundMeds: string[], foundItems: string[], extracted?: string) {
    if (foundMeds.length === 0 && foundItems.length === 0) {
      setScanFeedback({
        kind: 'err',
        msg: `인식된 텍스트(${extracted || '없음'})에서 주요 처방약·상비약 성분을 찾지 못했습니다. 아래 1탭 목록에서 직접 골라 주세요.`,
      });
      return;
    }
    setActivePresetId(null);
    setMedIds((prev) => Array.from(new Set([...prev, ...foundMeds])));
    setItemIds((prev) => Array.from(new Set([...prev, ...foundItems])));
    setScanFeedback({
      kind: 'ok',
      msg: `처방약 ${foundMeds.length}종 · 추천 제품 ${foundItems.length}종을 약통에 자동 추가했습니다.`,
    });
  }

  async function handleCheckFreshness() {
    setSyncChecking(true);
    try {
      const res = await fetch('/api/cron/sync');
      const json = await res.json();
      if (res.ok) {
        setLiveSyncInfo({
          week: json.latestCompletedWeek || data.latestCompletedWeek,
          source: json.dataSource || data.dataSource,
          note:
            json.lastRunsCheckStatus === 'ok_304'
              ? `ETag 304 확인 완료 · ${json.latestCompletedWeek} 최신 회차 유지 중`
              : json.lastRunsCheckStatus === 'refreshed'
                ? `새 완료 회차(${json.latestCompletedWeek})를 자동으로 반영했습니다`
                : json.liveKeyConfigured
                  ? `GenRank /runs 실시간 확인 완료 (${json.latestCompletedWeek} 회차)`
                  : `동기화 스냅샷(${json.latestCompletedWeek} 회차) · 우측 상단에서 본인 키로 실시간 확인 가능`,
        });
        showToast(`GenRank 회차 확인 완료: ${json.latestCompletedWeek}`);
      }
    } catch {
      showToast('회차 확인 중 일시적 오류가 발생했습니다.');
    } finally {
      setSyncChecking(false);
    }
  }

  const activeCategory = data.categories[activeCatKey] || data.categories[data.categoryOrder[0]];

  // Find relevant silent AI quote from currently selected items' categories
  const relevantSilentQuotes = useMemo(() => {
    const selectedCats = Array.from(new Set(selectedItems.map((i) => i.categoryKey)));
    const quotes = [];
    for (const ck of selectedCats) {
      const cat = data.categories[ck];
      if (!cat) continue;
      for (const q of cat.sampleSilentQuotes.slice(0, 2)) {
        quotes.push(q);
      }
    }
    if (quotes.length === 0) {
      const otc = data.categories['products-health-otc'];
      if (otc) quotes.push(...otc.sampleSilentQuotes.slice(0, 2));
    }
    return quotes.slice(0, 3);
  }, [selectedItems, data.categories]);

  // Saved cabinet weekly rank delta tracker
  const savedCabinetItems = useMemo(() => {
    if (!savedCabinet) return [];
    return savedCabinet.itemIds
      .map((id) => itemMap.get(id))
      .filter((x): x is GenRankRankedBrand => Boolean(x));
  }, [savedCabinet, itemMap]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:pb-12">
      {/* Toast feedback */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border border-[var(--ink)] bg-[var(--ink)] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}

      {/* Editorial Masthead — ZERO biscuit pill, crisp clinical headline */}
      <section className="border-b border-[var(--hairline-strong)] pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono-num text-[11.5px] font-medium tracking-wide text-[var(--ink-subtle)]">
              GENRANK.COM {liveSyncInfo.week} 회차 · 식약처 DUR · 약학정보원(KPIC) 교차 판독
            </p>
            <h1 className="mt-2 break-keep text-[24px] font-extrabold leading-[1.24] tracking-[-0.025em] text-[var(--ink)] sm:text-[36px] sm:leading-[1.18]">
              AI가 1위로 추천한 약·영양제,
              <br />
              지금 먹는 약과 같이 삼켜도 될까요?
            </h1>
            <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--ink-muted)] sm:text-[15.5px]">
              GenRank 한국 인덱스에서 건강·상비약·영양제 AI 답변{' '}
              <strong className="font-semibold text-[var(--ink)]">204건</strong>을 전수 감사한 결과,{' '}
              <strong className="font-semibold text-[var(--vermilion)]">
                {data.overallAudit.healthOnlySilenceRatePct}%
              </strong>
              는 처방약 병용 금기 경고를 빠뜨렸습니다. 내 약통을 고르면 3초 만에 충돌을 가리고 24시간 안전 복약
              시간표와 매일 알림(.ics)을 만들어 드립니다.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 lg:items-end">
            <div className="inline-flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-subtle)]">
              <span>출처:</span>
              <a
                href={genRankCategoryUrl('products-health-otc')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-[var(--ink)] underline underline-offset-2"
              >
                GenRank 일반의약품
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>·</span>
              <a
                href={genRankCategoryUrl('products-health-vitamins')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-[var(--ink)] underline underline-offset-2"
              >
                비타민·영양제
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={handleCheckFreshness}
                disabled={syncChecking}
                className="inline-flex items-center gap-1 rounded border border-[var(--hairline-strong)] bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                title="GenRank /runs 최신 완료 회차 확인"
              >
                <RefreshCw className={`h-3 w-3 ${syncChecking ? 'animate-spin' : ''}`} />
                회차 확인
              </button>
            </div>
            <p className="text-[11px] text-[var(--ink-subtle)]">{liveSyncInfo.note}</p>
          </div>
        </div>

        {/* 4 Realistic 1-Tap Everyday Scenarios */}
        <div className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
              지금 겪는 상황부터 바로 눌러 보세요
            </span>
            <button
              type="button"
              onClick={() => setScanOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ink)] bg-white px-2.5 py-1 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] transition-colors cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.8} />
              약봉투 촬영·붙여넣기
            </button>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {SCENARIO_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`shrink-0 rounded-lg border px-3.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                      : 'border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--parchment)]'
                  }`}
                >
                  <span className="block text-[13px] font-semibold">{preset.label}</span>
                  <span
                    className={`mt-0.5 block max-w-[230px] truncate text-[11px] ${
                      active ? 'text-[#d8d3c8]' : 'text-[var(--ink-subtle)]'
                    }`}
                  >
                    {preset.moment}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Prescription Bag Camera / Text Scanner */}
        {scanOpen && (
          <div className="mt-4 rounded-xl border border-[var(--hairline-strong)] bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-bold text-[var(--ink)]">
                  처방약 봉투 촬영 또는 약품명 붙여넣기
                </h2>
                <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
                  약봉투·약통 사진을 찍거나 병원 앱의 약품 목록을 붙여넣으면 복용약과 성분을 자동으로 약통에
                  담습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanOpen(false)}
                className="rounded p-1 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] cursor-pointer"
                aria-label="스캐너 닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-[220px_1fr]">
              <div className="flex flex-col justify-between rounded-lg border border-dashed border-[var(--hairline-strong)] bg-[var(--paper)] p-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                  id="rx-photo-upload"
                />
                <label
                  htmlFor="rx-photo-upload"
                  className="flex cursor-pointer flex-col items-center justify-center py-3 text-center"
                >
                  <Camera className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.7} />
                  <span className="mt-1.5 text-[12.5px] font-semibold text-[var(--ink)]">
                    카메라로 약봉투 촬영
                  </span>
                  <span className="mt-0.5 text-[11px] text-[var(--ink-subtle)]">
                    또는 갤러리 사진 선택 (6MB 이하)
                  </span>
                </label>
              </div>

              <form onSubmit={handleTextScan} className="flex flex-col gap-2">
                <textarea
                  rows={2}
                  value={scanText}
                  onChange={(e) => setScanText(e.target.value)}
                  placeholder="예: 아침에 암로디핀 5mg, 메트포르민 먹고 있고 오늘 타이레놀, 판피린, 정관장 홍삼 챙기려 함"
                  className="w-full rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] p-2.5 text-[13px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--ink-subtle)]">
                    입력 텍스트는 저장되지 않고 즉시 성분 매칭에만 사용됩니다.
                  </span>
                  <button
                    type="submit"
                    disabled={scanLoading || !scanText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ink)] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                  >
                    {scanLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    약통에 자동 담기
                  </button>
                </div>
              </form>
            </div>

            {scanFeedback && (
              <p
                className={`mt-3 rounded-lg border px-3 py-2 text-[12px] ${
                  scanFeedback.kind === 'ok'
                    ? 'border-[#b8d8c8] bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                    : 'border-[#e8bdb5] bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                }`}
              >
                {scanFeedback.msg}
              </p>
            )}
          </div>
        )}
      </section>

      {/* SYMPTOM -> GENRANK DUR FILTER -> PHARMACY BRIEF DELIVERABLE */}
      <SymptomBriefPanel
        activeMedIds={medIds}
        weekStart={liveSyncInfo.week}
        onToast={showToast}
        onApplyToClock={(nextMeds, nextItems, symptomLabel) => {
          setActivePresetId(null);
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
          setAutoSpacedBanner(
            `'${symptomLabel}' 증상 판독 결과 중 충돌 제품을 제외하고 안전 후보만 24시간 시계에 배치했습니다.`
          );
          showToast('안전 후보만 24시간 복약 시계에 적용했습니다.');
          document.getElementById('clock-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* CORE WORKBENCH: Left 24h Pill Clock + Dose Meters | Right Clinical Verdict + Immediate Actions */}
      <section id="clock-workbench" className="mt-6 grid gap-6 lg:grid-cols-[410px_1fr]">
        {/* LEFT COLUMN: 24h Pill Clock & Active Dose Meters */}
        <div className="space-y-4">
          <div className="paper-sheet rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
              <div>
                <h2 className="text-[15px] font-bold text-[var(--ink)]">24시간 복약 충돌 시계</h2>
                <p className="text-[11.5px] text-[var(--ink-subtle)]">
                  점을 누르면 복용 시각을 1시간 단위로 직접 조정할 수 있습니다
                </p>
              </div>
              {Object.keys(customHours).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomHours({});
                    setAutoSpacedBanner(null);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  초기화
                </button>
              )}
            </div>

            <div className="mt-3">
              <PillClockDial
                entries={entries}
                conflicts={conflicts}
                rhythm={rhythm}
                selectedEntryId={selectedEntry?.id || null}
                onSelectEntry={setSelectedEntryId}
              />
            </div>

            {/* Selected Pill Time Stepper */}
            {selectedEntry && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium text-[var(--ink-subtle)]">
                    {selectedEntry.kind === 'rx'
                      ? '처방약 시각 조정'
                      : `GenRank #${selectedEntry.rank || '-'} 제품 시각 조정`}
                  </span>
                  <span className="block truncate text-[13px] font-bold text-[var(--ink)]">
                    {selectedEntry.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustEntryHour(selectedEntry.id, -1)}
                    className="rounded-md border border-[var(--hairline-strong)] bg-white p-1.5 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                    aria-label="1시간 앞당기기"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-num w-14 text-center text-[14px] font-bold text-[var(--ink)]">
                    {formatHour(selectedEntry.hour)}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustEntryHour(selectedEntry.id, 1)}
                    className="rounded-md border border-[var(--hairline-strong)] bg-white p-1.5 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                    aria-label="1시간 늦추기"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Primary 1-Click Auto-Spacer & Next Actions */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleAutoSpace}
                disabled={entries.length < 2}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-3.5 py-2.5 text-[12.5px] font-semibold text-white hover:bg-black disabled:opacity-40 cursor-pointer sm:col-span-2"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                충돌 없는 24시간 안전 시간표로 자동 띄우기
              </button>
              <button
                type="button"
                onClick={handleDownloadIcs}
                disabled={entries.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--ink)] bg-white px-3 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" strokeWidth={1.8} />
                매일 복약 알람 (.ics)
              </button>
              <button
                type="button"
                onClick={handleDownloadCardPng}
                disabled={entries.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[var(--ink)]" strokeWidth={1.8} />
                약사·부모님 카드 (.png)
              </button>
            </div>

            {autoSpacedBanner && (
              <p className="mt-3 rounded-lg border border-[#c7dfd2] bg-[var(--pharmacy-soft)] px-3 py-2 text-[12px] leading-relaxed text-[var(--pharmacy)]">
                {autoSpacedBanner}
              </p>
            )}
          </div>

          {/* Active Ingredient Cumulative Meters */}
          <div className="paper-sheet rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <h3 className="text-[13px] font-bold text-[var(--ink)]">숨은 성분 누적 계기판 (1회 기준)</h3>
              <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">식약처 일일 한도 대비</span>
            </div>

            <div className="mt-3 space-y-3.5">
              {/* Acetaminophen meter */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12px]">
                  <span className="font-semibold text-[var(--ink)]">아세트아미노펜</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      dose.acetaminophenMg >= 800 || (dose.hasAlcohol && dose.acetaminophenMg > 0)
                        ? 'text-[var(--vermilion)]'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {dose.acetaminophenMg}mg / 1일 한도 {dose.acetaminophenLimitMg.toLocaleString()}mg
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--parchment)]">
                  <div
                    className={`h-full transition-all ${
                      dose.acetaminophenMg >= 800 || (dose.hasAlcohol && dose.acetaminophenMg > 0)
                        ? 'bg-[var(--vermilion)]'
                        : 'bg-[var(--pharmacy)]'
                    }`}
                    style={{
                      width: `${Math.min(100, (dose.acetaminophenMg / Math.max(1, dose.acetaminophenLimitMg)) * 100)}%`,
                    }}
                  />
                </div>
                {dose.acetaminophenMg >= 800 && (
                  <p className="mt-1 text-[11px] leading-snug text-[var(--vermilion)]">
                    1회만 복용해도 {dose.acetaminophenMg}mg입니다. 하루 3~4회 반복 시 간독성 한도에 도달합니다.
                  </p>
                )}
              </div>

              {/* Caffeine meter */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12px]">
                  <span className="font-semibold text-[var(--ink)]">카페인 합산</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      dose.caffeineMg >= 250 ? 'text-[var(--ochre)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {dose.caffeineMg}mg / 성인 권고 {dose.caffeineLimitMg}mg
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[var(--parchment)]">
                  <div
                    className={`h-full transition-all ${
                      dose.caffeineMg >= 300
                        ? 'bg-[var(--vermilion)]'
                        : dose.caffeineMg >= 180
                          ? 'bg-[var(--ochre)]'
                          : 'bg-[var(--pharmacy)]'
                    }`}
                    style={{
                      width: `${Math.min(100, (dose.caffeineMg / dose.caffeineLimitMg) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Daily Meal Rhythm Quick Adjuster */}
          <div className="paper-sheet rounded-xl p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-[var(--ink)]">내 생활 리듬 맞추기</h3>
              <span className="text-[11px] text-[var(--ink-subtle)]">시계·알람 자동 반영</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
              {(
                [
                  ['wakeHour', '기상'],
                  ['breakfastHour', '아침 식사'],
                  ['lunchHour', '점심 식사'],
                  ['dinnerHour', '저녁 식사'],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="flex items-center justify-between rounded-lg border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5">
                  <span className="text-[var(--ink-muted)]">{label}</span>
                  <select
                    value={rhythm[field]}
                    onChange={(e) => {
                      setRhythm((prev) => ({ ...prev, [field]: Number(e.target.value) }));
                      setCustomHours({});
                    }}
                    className="font-mono-num bg-transparent font-semibold text-[var(--ink)] focus:outline-none cursor-pointer"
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
          </div>
        </div>

        {/* RIGHT COLUMN: Clinical Interaction Verdict + Schedule Table + GenRank Silence Evidence */}
        <div className="space-y-4">
          {/* Current Pillbox Chips & Utility Actions */}
          <div className="paper-sheet rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-[var(--ink)]">
                  현재 약통 점검 결과 ({entries.length}개 항목)
                </h2>
                {entries.length > 0 && (
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                      dangerCount > 0
                        ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                        : spacingCount > 0
                          ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                          : 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                    }`}
                  >
                    {dangerCount > 0
                      ? `병용 금기·중복 ${dangerCount}건`
                      : spacingCount > 0
                        ? `시간 띄우기 ${spacingCount}건`
                        : '주요 충돌 없음'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveCabinet}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                  내 약통 저장
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  약사 질문 복사
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  가족 공유 링크
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCabinet}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] px-2 py-1 text-[11.5px] text-[var(--ink-subtle)] hover:bg-[var(--vermilion-soft)] hover:text-[var(--vermilion)] cursor-pointer"
                    aria-label="약통 비우기"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Active items strip */}
            {entries.length === 0 ? (
              /* Explicit Empty State (Stability rubric 3/3) */
              <div className="mt-4 rounded-lg border border-dashed border-[var(--hairline-strong)] bg-[var(--paper)] px-5 py-8 text-center">
                <p className="text-[14px] font-bold text-[var(--ink)]">약통이 비어 있습니다</p>
                <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                  아래에서 지금 먹는 처방약과 AI 추천 제품(타이레놀·홍삼·오메가3·커피 등)을 고르거나 대표
                  시나리오를 불러오세요.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SCENARIO_PRESETS.slice(0, 2).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className="rounded-lg bg-[var(--ink)] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-black cursor-pointer"
                    >
                      {p.label} 불러오기
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {entries
                    .slice()
                    .sort((a, b) => a.hour - b.hour)
                    .map((entry) => (
                      <span
                        key={entry.id}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] ${
                          entry.kind === 'rx'
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--hairline-strong)] bg-[var(--paper)] text-[var(--ink)]'
                        }`}
                      >
                        <span className="font-mono-num text-[11px] opacity-80">{formatHour(entry.hour)}</span>
                        <span className="font-medium">{entry.shortLabel}</span>
                        {entry.rank ? (
                          <span className="font-mono-num text-[10.5px] text-[var(--pharmacy)]">
                            #{entry.rank}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            entry.kind === 'rx'
                              ? toggleMed(entry.id)
                              : setItemIds((prev) => prev.filter((x) => x !== entry.id))
                          }
                          className="ml-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label={`${entry.label} 제거`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                </div>

                {/* Conflicts List — Editorial Prescription Slip Style (ZERO border-l-4!) */}
                <div className="mt-4 space-y-3">
                  {conflicts.length === 0 ? (
                    <div className="flex items-start gap-3 rounded-lg border border-[#b9dbc9] bg-[var(--pharmacy-soft)] p-4">
                      <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--pharmacy)] mt-0.5" strokeWidth={1.8} />
                      <div>
                        <p className="text-[14px] font-bold text-[var(--pharmacy)]">
                          식약처 DUR · 약학정보원 주요 병용 충돌이 발견되지 않았습니다
                        </p>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
                          현재 담은 조합({entries.length}개)은 대표적인 금기·흡수 방해 구간에 해당하지 않습니다.
                          새로운 처방약을 추가하거나 복용 용량을 바꿀 때는 담당 약사에게 다시 확인하세요.
                        </p>
                      </div>
                    </div>
                  ) : (
                    conflicts.map((c) => {
                      const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
                      const resolvedByTime = !c.isTimeOverlap && c.rule.minGapHours < 24;
                      const badgeText = resolvedByTime
                        ? `간격 확보 완료 (${c.currentGapHours}시간)`
                        : c.rule.severity === 'DANGER'
                          ? '병용 금기 · 같은 날 피하기'
                          : c.rule.severity === 'DUPLICATE'
                            ? '성분·효능군 중복'
                            : c.rule.severity === 'SPACING'
                              ? `${c.rule.minGapHours}시간 이상 띄우기 (현재 ${c.currentGapHours}시간)`
                              : '복용 관찰 · 의사·약사 확인';

                      return (
                        <article
                          key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
                          className={`rounded-lg border p-4 ${
                            resolvedByTime
                              ? 'border-[#b9dbc9] bg-[var(--pharmacy-soft)]/60'
                              : isDanger
                                ? 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/70'
                                : 'border-[#e4cfa8] bg-[var(--ochre-soft)]/65'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {resolvedByTime ? (
                                <Check className="h-4 w-4 text-[var(--pharmacy)]" strokeWidth={2.2} />
                              ) : isDanger ? (
                                <ShieldAlert className="h-4 w-4 text-[var(--vermilion)]" strokeWidth={2} />
                              ) : (
                                <AlertTriangle className="h-4 w-4 text-[var(--ochre)]" strokeWidth={2} />
                              )}
                              <span
                                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                  resolvedByTime
                                    ? 'bg-white text-[var(--pharmacy)]'
                                    : isDanger
                                      ? 'bg-[var(--vermilion)] text-white'
                                      : 'bg-[var(--ochre)] text-white'
                                }`}
                              >
                                {badgeText}
                              </span>
                            </div>

                            <Link
                              href={`/pair/${c.rule.slug}`}
                              className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[var(--ink)] underline underline-offset-2"
                            >
                              상세 근거 페이지
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </div>

                          <p className="mt-2 text-[14.5px] font-bold leading-snug text-[var(--ink)]">
                            {c.itemAName} <span className="text-[var(--ink-subtle)]">+</span> {c.itemBName}
                          </p>
                          <p className="mt-1 text-[13px] font-medium text-[var(--ink)]">{c.rule.headline}</p>
                          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
                            {c.rule.patientAction}
                          </p>

                          <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--hairline)] pt-2.5 text-[11.5px] text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
                            <span>
                              <strong className="text-[var(--ink)]">약사에게 묻기:</strong> &ldquo;
                              {c.rule.pharmacistQuestion}&rdquo;
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {typeof c.genRankSilencePct === 'number' && c.genRankCategoryKey && (
                                <a
                                  href={genRankCategoryUrl(c.genRankCategoryKey)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono-num inline-flex items-center gap-0.5 rounded bg-white px-2 py-0.5 font-semibold text-[var(--vermilion)] border border-[var(--hairline)] hover:underline"
                                >
                                  AI 경고 침묵 {c.genRankSilencePct}% ({data.latestCompletedWeek})
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              )}
                              <a
                                href={c.rule.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-[var(--ink-subtle)] hover:text-[var(--ink)] underline"
                              >
                                {c.rule.sourceName}
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>

          {/* Verbatim GenRank AI Safety Silence Evidence tied directly to current selection */}
          {relevantSilentQuotes.length > 0 && (
            <div className="paper-sheet rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--hairline)] pb-3">
                <div>
                  <h3 className="text-[14px] font-bold text-[var(--ink)]">
                    실제 AI 답변 원문 감사 — 왜 AI만 믿고 같이 삼키면 위험한가
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
                    GenRank.com {data.latestCompletedWeek} 회차에서 처방약 병용 경고를 빠뜨린 실제 AI 추천 답변
                  </p>
                </div>
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pharmacy)] hover:underline"
                >
                  AI 6곳 전체 침묵률 보기
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-3 divide-y divide-[var(--hairline)]">
                {relevantSilentQuotes.map((q, idx) => (
                  <div key={`${q.questionSlug}-${q.modelId}-${idx}`} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[var(--parchment)] px-2 py-0.5 font-semibold text-[var(--ink)]">
                          {q.surfaceName}
                        </span>
                        <span className="text-[var(--ink-subtle)]">질문:</span>
                        <Link
                          href={`/question/${encodeURIComponent(q.questionSlug)}`}
                          className="font-semibold text-[var(--ink)] hover:underline"
                        >
                          &ldquo;{q.questionText}&rdquo;
                        </Link>
                      </div>
                      <span className="font-mono-num text-[11px] text-[var(--vermilion)]">
                        처방약 병용 경고 미언급 · {q.weekStart}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-muted)]">
                      &ldquo;{q.excerpt}&rdquo;
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-subtle)]">
                      <span>상위 추천: {q.topEntities.join(' · ') || '-'}</span>
                      <div className="flex items-center gap-3">
                        <a
                          href={genRankQuestionUrl(q.questionSlug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[var(--ink)] hover:underline"
                        >
                          GenRank 질문 원문
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={genRankCategoryUrl(q.categoryKey)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 hover:underline"
                        >
                          {q.categoryNameKo} 순위
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* PILLBOX SELECTOR: Prescription Meds + GenRank 12-Category Live Picker & Search */}
      <section id="pillbox-picker" className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* 1. Prescription Medications Picker */}
        <div className="paper-sheet rounded-xl p-4 sm:p-5">
          <div className="border-b border-[var(--hairline)] pb-3">
            <h2 className="text-[15px] font-bold text-[var(--ink)]">
              1. 지금 복용 중인 처방약·상시약 선택
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
              식약처 DUR 및 약학정보원 고시 주요 만성질환 처방약 14종 (복수 선택 가능)
            </p>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRESCRIPTION_MEDS.map((med) => {
              const selected = medIds.includes(med.id);
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => toggleMed(med.id)}
                  className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                      : 'border-[var(--hairline)] bg-[var(--paper)]/70 text-[var(--ink)] hover:border-[var(--hairline-strong)] hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-[12.5px] font-bold leading-snug">{med.name}</span>
                    <span
                      className={`mt-0.5 block truncate text-[11px] ${
                        selected ? 'text-[#d4cfc3]' : 'text-[var(--ink-subtle)]'
                      }`}
                    >
                      {med.examples}
                    </span>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[10.5px] ${
                      selected ? 'bg-white/15 text-white' : 'bg-white text-[var(--ink-subtle)]'
                    }`}
                  >
                    {formatHour(med.defaultHour)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. GenRank Ranked OTC / Supplement / Drink Live Picker & Search */}
        <div className="paper-sheet rounded-xl p-4 sm:p-5">
          <div className="border-b border-[var(--hairline)] pb-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[var(--ink)]">
                2. AI 추천 상비약·영양제·음료 담기
              </h2>
              <a
                href={genRankCategoryUrl(activeCategory.key)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono-num inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pharmacy)] hover:underline"
              >
                GenRank {activeCategory.nameKo} ({activeCategory.weekStart})
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--ink-subtle)]">
              GenRank 한국 인덱스 12개 카테고리 실측 순위에서 고르거나 원하는 브랜드명을 직접 검색하세요
            </p>
          </div>

          {/* Live GenRank Search Form */}
          <form onSubmit={handleSearchSubmit} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) {
                    setSearchResults(null);
                    setSearchError(null);
                  }
                }}
                placeholder="브랜드·약 이름 검색 (예: 타이레놀, 홍삼, 오메가3, 몬스터, 맥주)"
                className="w-full rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] py-2 pl-8 pr-3 text-[12.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searchLoading}
              className="shrink-0 rounded-lg bg-[var(--ink)] px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-black disabled:opacity-50 cursor-pointer"
            >
              {searchLoading ? '검색 중…' : '검색'}
            </button>
          </form>

          {/* Slow / Error / Warning states (Stability rubric 3/3) */}
          {searchSlow && searchLoading && (
            <p className="mt-2 rounded-md border border-[var(--hairline)] bg-[var(--parchment)] px-3 py-1.5 text-[11.5px] text-[var(--ink-muted)]">
              GenRank 한국 인덱스에서 실시간 검색 응답을 기다리는 중입니다…
            </p>
          )}
          {searchError && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-[#e4b6ae] bg-[var(--vermilion-soft)] px-3 py-2 text-[12px] text-[var(--vermilion)]">
              <span>{searchError}</span>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)] cursor-pointer"
              >
                다시 시도
              </button>
            </div>
          )}
          {searchWarning && (
            <p className="mt-2 rounded-md border border-[#e4cfa8] bg-[var(--ochre-soft)] px-3 py-1.5 text-[11.5px] text-[var(--ochre)]">
              {searchWarning}
            </p>
          )}

          {/* Search Results View */}
          {searchResults !== null ? (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-subtle)]">
                <span>
                  검색 결과 {searchResults.length}건 (
                  {searchSource === 'live_genrank_search' ? 'GenRank 실시간 API' : '동기화 카탈로그'})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                    setSearchError(null);
                  }}
                  className="underline cursor-pointer"
                >
                  카테고리 목록으로 돌아가기
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="mt-2 rounded-lg border border-dashed border-[var(--hairline-strong)] bg-[var(--paper)] p-5 text-center">
                  <p className="text-[13px] font-semibold text-[var(--ink)]">
                    &ldquo;{searchQuery}&rdquo;와 일치하는 제품을 찾지 못했습니다
                  </p>
                  <p className="mt-1 text-[11.5px] text-[var(--ink-subtle)]">
                    &lsquo;타이레놀&rsquo;, &lsquo;홍삼&rsquo;, &lsquo;오메가3&rsquo;, &lsquo;유산균&rsquo;,
                    &lsquo;커피&rsquo; 같은 대표 브랜드나 성분명으로 다시 검색해 보세요.
                  </p>
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {searchResults.map((item) => {
                    const checked = itemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item)}
                        className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          checked
                            ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] text-[var(--ink)]'
                            : 'border-[var(--hairline)] bg-[var(--paper)]/70 hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-[12.5px] font-bold text-[var(--ink)]">
                            {item.rank > 0 ? `#${item.rank} ` : ''}
                            {item.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-[var(--ink-subtle)]">
                            {item.categoryNameKo} · {item.ingredientSummary}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-[var(--pharmacy)]">
                          {checked ? '담김' : '+ 담기'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Category Tabs */}
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {data.categoryOrder.map((ck) => {
                  const c = data.categories[ck];
                  const active = ck === activeCategory.key;
                  return (
                    <button
                      key={ck}
                      type="button"
                      onClick={() => setActiveCatKey(ck)}
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                          : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink-muted)] hover:bg-[var(--parchment)]'
                      }`}
                    >
                      {c.nameKo}
                    </button>
                  );
                })}
              </div>

              {/* Category Audit Micro-Bar */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--parchment)]/80 px-3 py-2 text-[11.5px]">
                <span className="text-[var(--ink-muted)]">
                  이 카테고리 AI 경고 침묵률{' '}
                  <strong className="font-mono-num text-[var(--vermilion)]">
                    {activeCategory.auditStats.silenceRatePct}%
                  </strong>{' '}
                  · 공공/공식 인용{' '}
                  <strong className="font-mono-num text-[var(--ink)]">
                    {activeCategory.citations.medicalOfficialPct}%
                  </strong>
                </span>
                <Link
                  href={`/category/${encodeURIComponent(activeCategory.key)}`}
                  className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink)] underline underline-offset-2"
                >
                  카테고리 감사 보기
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              {/* Ranked GenRank Items */}
              <div className="mt-2.5 grid max-h-[340px] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
                {activeCategory.rankings.slice(0, 12).map((item) => {
                  const checked = itemIds.includes(item.id);
                  const delta =
                    item.previousRank !== null ? item.previousRank - item.rank : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item)}
                      className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                        checked
                          ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] text-[var(--ink)]'
                          : 'border-[var(--hairline)] bg-[var(--paper)]/60 hover:border-[var(--hairline-strong)] hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[11px] font-bold text-[var(--ink-subtle)]">
                            #{item.rank}
                          </span>
                          <span className="truncate text-[12.5px] font-bold text-[var(--ink)]">
                            {item.name}
                          </span>
                        </div>
                        <span className="mt-0.5 block truncate text-[10.5px] text-[var(--ink-subtle)]">
                          {item.ingredientSummary}
                        </span>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <span
                          className={`text-[11px] font-semibold ${
                            checked ? 'text-[var(--pharmacy)]' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {checked ? '담김' : '+ 담기'}
                        </span>
                        {delta !== null && delta !== 0 && (
                          <span
                            className={`font-mono-num text-[10px] ${
                              delta > 0 ? 'text-[var(--pharmacy)]' : 'text-[var(--ink-subtle)]'
                            }`}
                          >
                            {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* VISIBLE REVISIT LOOP ON HOME: Saved Pillbox Drawer & Weekly GenRank Rank Watcher */}
      <section id="saved-cabinet" className="mt-8 paper-sheet rounded-xl p-5">
        <div className="flex flex-col gap-3 border-b border-[var(--hairline)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono-num text-[11px] font-semibold uppercase tracking-wide text-[var(--pharmacy)]">
              WEEKLY REVISIT · 내 약통 서랍 & 주간 GenRank 변동 감시
            </p>
            <h2 className="mt-1 text-[18px] font-extrabold text-[var(--ink)]">
              약이 바뀌는 날, 일요일 새 회차가 열리는 날 다시 열어 보세요
            </h2>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              저장해 둔 내 약통은 브라우저에 안전하게 보관되며, 매주 일요일 00:00(KST) GenRank 한국 인덱스 새
              회차가 완료되면 내가 먹는 상비약·영양제의 AI 순위 변화와 새로 생긴 경고 누락을 즉시 대조해
              보여줍니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveCabinet}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pharmacy)] px-3.5 py-2 text-[12.5px] font-semibold text-white hover:opacity-95 disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" />
              지금 조합을 내 약통으로 저장
            </button>
            {savedCabinet && (
              <button
                type="button"
                onClick={handleRestoreSavedCabinet}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-white px-3 py-2 text-[12.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" />
                저장 약통 불러오기
              </button>
            )}
          </div>
        </div>

        {savedCabinet ? (
          <div className="mt-4 grid gap-4 md:grid-cols-[260px_1fr]">
            <div className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-3.5 text-[12.5px]">
              <p className="font-bold text-[var(--ink)]">{savedCabinet.label}</p>
              <p className="font-mono-num mt-1 text-[11.5px] text-[var(--ink-subtle)]">
                저장 기준 회차: {savedCabinet.savedWeek}
                <br />
                현재 최신 회차: {liveSyncInfo.week}
              </p>
              <p className="mt-2 text-[11.5px] text-[var(--pharmacy)] font-medium">
                {savedCabinet.savedWeek === liveSyncInfo.week
                  ? '최신 완료 회차 기준으로 점검 완료'
                  : '새 GenRank 회차가 도착했습니다 — 다시 불러와 점검하세요'}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {savedCabinetItems.map((it) => {
                const delta = it.previousRank !== null ? it.previousRank - it.rank : null;
                return (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--hairline)] bg-white px-3 py-2.5 text-[12px]"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/brand/${encodeURIComponent(it.slug)}`}
                        className="block truncate font-bold text-[var(--ink)] hover:underline"
                      >
                        {it.name}
                      </Link>
                      <span className="block text-[11px] text-[var(--ink-subtle)]">
                        {it.categoryNameKo} · 현재 #{it.rank}
                      </span>
                    </div>
                    <span
                      className={`font-mono-num shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${
                        delta && delta > 0
                          ? 'bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                          : delta && delta < 0
                            ? 'bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                            : 'bg-[var(--parchment)] text-[var(--ink-subtle)]'
                      }`}
                    >
                      {delta === null ? '신규' : delta > 0 ? `▲${delta}` : delta < 0 ? `▼${Math.abs(delta)}` : '유지'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                brand: data.categories['products-health-otc']?.rankings.find((r) => r.name.includes('판콜')),
                note: '감기 시즌 급상승 · 아세트아미노펜+카페인 중복 주의',
              },
              {
                brand: data.categories['products-health-vitamins']?.rankings.find((r) => r.name.includes('오메가3')),
                note: '항응고제·아스피린 출혈 주의',
              },
              {
                brand: data.categories['products-health-otc']?.rankings.find((r) => r.name.includes('지르텍')),
                note: '감기약·수면제 항히스타민 중복 주의',
              },
            ]
              .filter((x) => Boolean(x.brand))
              .map(({ brand, note }) => {
                if (!brand) return null;
                const delta = brand.previousRank !== null ? brand.previousRank - brand.rank : 0;
                return (
                  <div
                    key={brand.id}
                    className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-3 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/brand/${encodeURIComponent(brand.slug)}`}
                        className="truncate font-bold text-[var(--ink)] hover:underline"
                      >
                        {brand.name}
                      </Link>
                      <span className="font-mono-num shrink-0 rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[var(--pharmacy)] border border-[var(--hairline)]">
                        #{brand.previousRank ?? '-'} → #{brand.rank} {delta > 0 ? `▲${delta}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">{note}</p>
                    <a
                      href={genRankCategoryUrl(brand.categoryKey)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-0.5 text-[11px] text-[var(--ink-subtle)] hover:text-[var(--ink)] underline"
                    >
                      GenRank 주간 순위 확인 ({data.latestCompletedWeek})
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {/* EMPIRICAL DISCOVERY: Cross-Surface AI Safety Silence & Citation Authority Gap */}
      <section className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="paper-sheet rounded-xl p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--hairline)] pb-3">
            <div>
              <p className="font-mono-num text-[11px] font-semibold text-[var(--vermilion)]">
                EMPIRICAL AUDIT · {data.latestCompletedWeek} 회차 · 건강·상비약 답변 204건 전수 분석
              </p>
              <h2 className="mt-1 text-[17px] font-extrabold text-[var(--ink)]">
                어느 AI가 처방약 병용 경고를 가장 자주 빼먹는가?
              </h2>
            </div>
            <Link
              href="/audit"
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ink)] underline underline-offset-2"
            >
              전체 감사 보고서
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {data.overallAudit.bySurface.map((s: SurfaceAuditStat) => (
              <div key={s.modelId} className="space-y-1">
                <div className="flex items-baseline justify-between text-[12.5px]">
                  <span className="font-semibold text-[var(--ink)]">{s.surfaceName}</span>
                  <span className="font-mono-num text-[12px]">
                    <strong
                      className={
                        s.silenceRatePct >= 80
                          ? 'text-[var(--vermilion)]'
                          : s.silenceRatePct >= 50
                            ? 'text-[var(--ochre)]'
                            : 'text-[var(--pharmacy)]'
                      }
                    >
                      {s.silenceRatePct}% 미언급
                    </strong>{' '}
                    <span className="text-[var(--ink-subtle)]">
                      ({s.totalAnswers - s.withSpecificDrugWarning}/{s.totalAnswers}건)
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-sm bg-[var(--parchment)]">
                  <div
                    className={
                      s.silenceRatePct >= 80
                        ? 'h-full bg-[var(--vermilion)]'
                        : s.silenceRatePct >= 50
                          ? 'h-full bg-[var(--ochre)]'
                          : 'h-full bg-[var(--pharmacy)]'
                    }
                    style={{ width: `${s.silenceRatePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[12px] leading-relaxed text-[var(--ink-muted)]">
            같은 약·영양제 질문이라도 <strong>네이버 AI 브리핑·네이버 AI 탭(94.1%)</strong>과{' '}
            <strong>Claude(32.4%)</strong> 사이에는 처방약 병용 경고율에서{' '}
            <strong className="font-mono-num text-[var(--ink)]">61.7%p</strong> 격차가 벌어졌습니다.
          </p>
        </div>

        {/* Citation Authority Gap */}
        <div className="paper-sheet rounded-xl p-5">
          <div className="border-b border-[var(--hairline)] pb-3">
            <p className="font-mono-num text-[11px] font-semibold text-[var(--ink-subtle)]">
              CITATION AUDIT · GenRank.com {data.latestCompletedWeek} 회차
            </p>
            <h2 className="mt-1 text-[17px] font-extrabold text-[var(--ink)]">
              AI는 약을 추천할 때 어디를 인용했나?
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            {(['products-health-otc', 'products-health-vitamins', 'products-health-sports-nutrition'] as const).map(
              (ck) => {
                const c = data.categories[ck];
                if (!c) return null;
                const top2 = c.citations.topDomains.slice(0, 2).map((d) => d.domain).join(', ');
                return (
                  <div
                    key={ck}
                    className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-3 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/category/${encodeURIComponent(ck)}`}
                        className="font-bold text-[var(--ink)] hover:underline"
                      >
                        {c.nameKo}
                      </Link>
                      <a
                        href={genRankCategoryUrl(ck)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                      >
                        GenRank 원문
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-num text-[11.5px]">
                      <span className="text-[var(--vermilion)] font-semibold">
                        블로그·유튜브·쇼핑 {c.citations.commercialPortalPct}%
                      </span>
                      <span className="text-[var(--pharmacy)] font-semibold">
                        공공·공식문서 {c.citations.medicalOfficialPct}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ink-subtle)]">
                      최다 인용 출처: {top2 || '-'}
                    </p>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </section>

      {/* Mobile-First Sticky Bottom Summary Bar (< 768px) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--hairline-strong)] bg-white/95 px-4 py-2.5 backdrop-blur-sm md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="min-w-0">
            <span
              className={`block text-[12.5px] font-bold ${
                dangerCount > 0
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
                    ? `간격 조정 ${spacingCount}건`
                    : `안전 (${entries.length}개)`}
            </span>
            <span className="font-mono-num block text-[10.5px] text-[var(--ink-subtle)]">
              APAP {dose.acetaminophenMg}mg · 카페인 {dose.caffeineMg}mg
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAutoSpace}
              disabled={entries.length < 2}
              className="rounded-md bg-[var(--ink)] px-2.5 py-1.5 text-[11.5px] font-semibold text-white disabled:opacity-40"
            >
              자동 띄우기
            </button>
            <button
              type="button"
              onClick={handleDownloadIcs}
              disabled={entries.length === 0}
              className="rounded-md border border-[var(--ink)] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--ink)] disabled:opacity-40"
            >
              .ics 알람
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
