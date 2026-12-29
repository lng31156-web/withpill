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
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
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
  parsePrescriptionText,
  type DetectedBrandItem,
  type DetectedPrescriptionMed,
} from '@/lib/prescription-parser';
import { findMfdsRecordByQuery } from '@/lib/mfds-dosage';
import type { MfdsDosageRecord } from '@/lib/mfds-types';
import {
  generateSamplePrescriptionImage,
  preprocessPrescriptionImage,
  runOnDeviceKoreanOcr,
  type SamplePrescriptionId,
} from '@/lib/prescription-ocr';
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

function shortTag(summary: string): string {
  return summary.split('(')[0].split('·')[0].trim().slice(0, 14);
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
  const [rhythmOpen, setRhythmOpen] = useState(false);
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
  const [scanProgress, setScanProgress] = useState<{ pct: number; stage: string } | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanReplaceMeds, setScanReplaceMeds] = useState(true);
  const [scanResult, setScanResult] = useState<{
    engine: 'device_ocr' | 'camera_ocr' | 'text_dictionary';
    extractedText: string;
    detectedMeds: DetectedPrescriptionMed[];
    detectedItems: DetectedBrandItem[];
    unmatchedDrugCandidates: string[];
  } | null>(null);
  const [extraMfdsRecords, setExtraMfdsRecords] = useState<MfdsDosageRecord[]>([]);
  const [scanRawOpen, setScanRawOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const serverVisionRef = useRef<boolean | null>(null);

  // Saved cabinet (revisit loop)
  const [savedCabinet, setSavedCabinet] = useState<SavedCabinet | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [syncChecking, setSyncChecking] = useState(false);
  const [liveWeek, setLiveWeek] = useState(data.latestCompletedWeek);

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
    }, 3000);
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
    () => ({ categories: data.categories }) as unknown as WithPillDataBundle,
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
    for (const e of res.entries) nextMap[e.id] = e.hour;
    setCustomHours(nextMap);
    if (res.shiftedCount > 0) {
      setAutoSpacedBanner(
        `${res.shiftedCount}개 항목을 안전 간격으로 재배치했습니다.${
          res.unresolvedDangerCount > 0 ? ` (금기·중복 ${res.unresolvedDangerCount}건은 약사 상담 필요)` : ''
        }`
      );
    } else if (res.unresolvedDangerCount > 0) {
      setAutoSpacedBanner(`현재 경고 ${res.unresolvedDangerCount}건은 시간 이동이 아닌 같은 날 병용 금기 항목입니다.`);
    } else {
      setAutoSpacedBanner('이미 충돌 없는 24시간 안전 시간표입니다.');
    }
  }

  function handleDownloadIcs() {
    if (entries.length === 0) return showToast('먼저 약을 1개 이상 선택해 주세요.');
    const ics = generateDailyPillIcs(entries, conflicts, liveWeek);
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
      const dataUrl = renderPharmacistCardPng(entries, conflicts, dose, liveWeek);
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
      await navigator.clipboard.writeText(buildPharmacistShareText(entries, conflicts, dose, liveWeek));
      showToast('복약 요약과 약사 질문을 복사했습니다.');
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
          : `내 약통 (${itemIds.length}건)`,
    };
    setSavedCabinet(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      showToast('내 약통을 저장했습니다. 매주 일요일 순위 변동을 추적합니다.');
    } catch {
      showToast('저장소에 기록하지 못했습니다.');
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
      showToast('가족 공유 링크를 복사했습니다.');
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
        setSearchError(json.error || '검색 오류');
        setSearchResults([]);
      } else {
        setSearchResults(json.items || []);
        setSearchSource(json.source || null);
        setSearchWarning(json.warning || null);
      }
    } catch {
      setSearchError('네트워크 오류입니다. 다시 시도해 주세요.');
      setSearchResults([]);
    } finally {
      window.clearTimeout(slowTimer);
      setSearchLoading(false);
      setSearchSlow(false);
    }
  }

  async function checkServerVisionAvailable(): Promise<boolean> {
    if (serverVisionRef.current !== null) return serverVisionRef.current;
    try {
      const res = await fetch('/api/withpill/scan');
      if (res.ok) {
        const json = (await res.json()) as { serverVisionAvailable?: boolean };
        serverVisionRef.current = Boolean(json.serverVisionAvailable);
        return serverVisionRef.current;
      }
    } catch {
      // ignore probe failure and default to on-device OCR
    }
    serverVisionRef.current = false;
    return false;
  }

  async function fetchLiveMfdsForUnmatched(candidates: string[], hadCoreMatch: boolean) {
    if (candidates.length === 0) return;
    const found: MfdsDosageRecord[] = [];
    for (const name of candidates.slice(0, 3)) {
      try {
        const r = await fetch(`/api/withpill/mfds?q=${encodeURIComponent(name)}`);
        if (!r.ok) continue;
        const j = (await r.json()) as { record?: MfdsDosageRecord | null };
        if (j.record && !found.some((x) => x.itemSeq === j.record?.itemSeq)) {
          found.push(j.record);
        }
      } catch {
        // ignore network errors on supplementary lookup
      }
    }
    if (found.length > 0) {
      setExtraMfdsRecords(found);
      if (!hadCoreMatch) {
        setScanFeedback({
          kind: 'ok',
          msg: `식약처 허가 DB에서 처방 의약품 ${found.length}종의 공식 용법·용량을 불러왔습니다.`,
        });
      }
    }
  }

  function applyParsedPrescription(payload: {
    engine: 'device_ocr' | 'camera_ocr' | 'text_dictionary';
    extractedText: string;
    detectedMeds: DetectedPrescriptionMed[];
    detectedItems: DetectedBrandItem[];
    unmatchedDrugCandidates: string[];
  }) {
    setScanResult(payload);
    setExtraMfdsRecords([]);
    setScanRawOpen(false);
    const foundMedIds = payload.detectedMeds.map((m) => m.medId);
    const foundItemIds = payload.detectedItems.map((i) => i.itemId);
    const hadCoreMatch = foundMedIds.length > 0 || foundItemIds.length > 0;

    if (payload.unmatchedDrugCandidates.length > 0) {
      void fetchLiveMfdsForUnmatched(payload.unmatchedDrugCandidates, hadCoreMatch);
    }

    if (!hadCoreMatch) {
      setScanFeedback({
        kind: 'err',
        msg:
          payload.unmatchedDrugCandidates.length > 0
            ? `식약처 허가 DB에서 '${payload.unmatchedDrugCandidates[0]}' 용법·용량을 조회 중입니다…`
            : '처방전에서 일치하는 약품명을 찾지 못했습니다. 글자가 선명하게 나오도록 다시 촬영하거나 아래 입력창에 약품명을 적어 주세요.',
      });
      return;
    }

    setActivePresetId(null);
    if (foundMedIds.length > 0) {
      setMedIds((prev) =>
        scanReplaceMeds ? foundMedIds : Array.from(new Set([...prev, ...foundMedIds]))
      );
      setCustomHours((prev) => {
        const next = { ...prev };
        for (const m of payload.detectedMeds) {
          next[m.medId] = m.suggestedHour;
        }
        return next;
      });
    }
    if (foundItemIds.length > 0) {
      setItemIds((prev) => Array.from(new Set([...prev, ...foundItemIds])));
    }
    setAutoSpacedBanner(null);

    const summaryParts: string[] = [];
    if (foundMedIds.length > 0) summaryParts.push(`처방약 ${foundMedIds.length}종`);
    if (foundItemIds.length > 0) summaryParts.push(`제품 ${foundItemIds.length}종`);
    const engineTag =
      payload.engine === 'camera_ocr'
        ? 'AI 비전 판독'
        : payload.engine === 'device_ocr'
          ? '기기 내 비공개 OCR'
          : '텍스트 대조';
    const msg = `${summaryParts.join(' · ')}과 식약처 공식 용법·용량을 24시간 시계·상담표에 바로 적용했습니다 (${engineTag}).`;
    setScanFeedback({ kind: 'ok', msg });
    showToast(`${summaryParts.join(' · ')} · 식약처 용법 적용 완료`);
  }

  async function processPrescriptionFile(file: File) {
    setScanLoading(true);
    setScanFeedback(null);
    setScanResult(null);
    setScanProgress({ pct: 6, stage: '처방전 사진 선명도 보정 중…' });

    try {
      const prepared = await preprocessPrescriptionImage(file);
      setScanPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return prepared.previewUrl;
      });

      const itemIndex = data.allItems.map((i) => ({ id: i.id, name: i.name }));
      const hasVision = await checkServerVisionAvailable();

      // 1) Try server Gemini Vision when configured (self-hosted / local with GEMINI_API_KEY)
      if (hasVision) {
        setScanProgress({ pct: 45, stage: '처방전 이미지 AI 비전 판독 중…' });
        const fd = new FormData();
        fd.append('image', prepared.blob, file.name || 'prescription.png');
        const res = await fetch('/api/withpill/scan', { method: 'POST', body: fd });
        if (res.ok) {
          const json = await res.json();
          applyParsedPrescription({
            engine: 'camera_ocr',
            extractedText: json.extractedText || '',
            detectedMeds: json.detectedMeds || [],
            detectedItems: json.detectedItems || [],
            unmatchedDrugCandidates: json.unmatchedDrugCandidates || [],
          });
          return;
        }
      }

      // 2) Zero-key, 100% private On-Device Korean OCR (photo never leaves the user's device!)
      const ocr = await runOnDeviceKoreanOcr(prepared.blob, (pct, stage) => {
        setScanProgress({ pct, stage });
      });

      const parsed = parsePrescriptionText(ocr.text, itemIndex);
      applyParsedPrescription({
        engine: 'device_ocr',
        extractedText: ocr.text.slice(0, 600),
        detectedMeds: parsed.detectedMeds,
        detectedItems: parsed.detectedItems,
        unmatchedDrugCandidates: parsed.unmatchedDrugCandidates,
      });
    } catch (err) {
      setScanFeedback({
        kind: 'err',
        msg:
          err instanceof Error
            ? `처방전 판독 오류: ${err.message}`
            : '처방전 판독에 실패했습니다. 아래 입력창에 약품명을 직접 입력해 주세요.',
      });
    } finally {
      setScanLoading(false);
      setScanProgress(null);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await processPrescriptionFile(file);
  }

  async function handleSamplePrescription(sampleId: SamplePrescriptionId) {
    setScanLoading(true);
    setScanFeedback(null);
    setScanProgress({ pct: 4, stage: '샘플 처방전 이미지 생성 중…' });
    try {
      const sampleFile = await generateSamplePrescriptionImage(sampleId);
      await processPrescriptionFile(sampleFile);
    } catch {
      setScanLoading(false);
      setScanProgress(null);
      setScanFeedback({ kind: 'err', msg: '샘플 처방전 생성에 실패했습니다.' });
    }
  }

  async function handleTextScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanText.trim()) return;
    setScanLoading(true);
    setScanFeedback(null);
    try {
      const itemIndex = data.allItems.map((i) => ({ id: i.id, name: i.name }));
      const parsed = parsePrescriptionText(scanText, itemIndex);
      applyParsedPrescription({
        engine: 'text_dictionary',
        extractedText: scanText.trim().slice(0, 600),
        detectedMeds: parsed.detectedMeds,
        detectedItems: parsed.detectedItems,
        unmatchedDrugCandidates: parsed.unmatchedDrugCandidates,
      });
    } finally {
      setScanLoading(false);
    }
  }

  async function handleCheckFreshness() {
    setSyncChecking(true);
    try {
      const res = await fetch('/api/cron/sync');
      const json = await res.json();
      if (res.ok) {
        setLiveWeek(json.latestCompletedWeek || data.latestCompletedWeek);
        showToast(`GenRank 최신 완료 회차 확인: ${json.latestCompletedWeek}`);
      }
    } catch {
      showToast('회차 확인 중 오류가 발생했습니다.');
    } finally {
      setSyncChecking(false);
    }
  }

  const activeCategory = data.categories[activeCatKey] || data.categories[data.categoryOrder[0]];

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

  const savedCabinetItems = useMemo(() => {
    if (!savedCabinet) return [];
    return savedCabinet.itemIds
      .map((id) => itemMap.get(id))
      .filter((x): x is GenRankRankedBrand => Boolean(x));
  }, [savedCabinet, itemMap]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 md:pb-12">
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-center text-[12.5px] font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}

      {/* CRISP EDITORIAL HERO */}
      <section className="border-b border-[var(--hairline-strong)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--ink-subtle)]">
          <span className="font-mono-num font-medium">
            GENRANK {liveWeek} · 식약처 DUR · 약학정보원
          </span>
          <div className="flex items-center gap-2">
            <a
              href={genRankCategoryUrl('products-health-otc')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--ink)] hover:underline"
            >
              출처: GenRank.com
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
              갱신 확인
            </button>
          </div>
        </div>

        <h1 className="mt-2.5 break-keep text-[24px] font-extrabold leading-[1.24] tracking-[-0.025em] text-[var(--ink)] sm:text-[34px]">
          AI 추천 약·영양제, 지금 먹는 약과 같이 삼켜도 될까요?
        </h1>

        <p className="mt-2 text-[14px] text-[var(--ink-muted)] sm:text-[15px]">
          건강·상비약 AI 답변 204건 중{' '}
          <strong className="font-mono-num text-[var(--vermilion)]">
            {data.overallAudit.healthOnlySilenceRatePct}%
          </strong>
          가 처방약 병용 경고를 빠뜨렸습니다.
        </p>

        {/* Compact 1-Row Scenario Pills + Scanner Toggle */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
          {SCENARIO_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`shrink-0 rounded-md border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                    : 'border-[var(--hairline-strong)] bg-white text-[var(--ink)] hover:bg-[var(--parchment)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setScanOpen((v) => !v)}
            className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
              scanOpen
                ? 'border-[var(--pharmacy)] bg-[var(--pharmacy)] text-white'
                : 'border-[#b9dbc9] bg-[var(--pharmacy-soft)] text-[var(--pharmacy)] hover:bg-[#dfeee6]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={1.9} />
            처방전·약봉투 촬영
          </button>
        </div>

        {scanOpen && (
          <div
            id="prescription-scanner"
            className="mt-3 rounded-xl border border-[var(--hairline-strong)] bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="text-[13.5px] font-bold text-[var(--ink)]">
                  처방전 · 약봉투 사진 찍고 복용약 바로 적용
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[var(--pharmacy-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--pharmacy)]">
                  <Lock className="h-3 w-3 shrink-0" />
                  기기 내 비공개 OCR (사진 서버 미전송)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setScanOpen(false)}
                className="shrink-0 rounded p-1 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] cursor-pointer"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
              주민등록번호·성명·질병기호는 가리고 약품명만 촬영하셔도 됩니다. 사진은 기기 안에서만 판독 후 즉시 폐기되며 서버로 전송·저장되지 않습니다.
            </p>

            {/* Camera Capture + Gallery Picker + Replace/Append Mode */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
                id="rx-camera-capture"
                disabled={scanLoading}
              />
              <label
                htmlFor="rx-camera-capture"
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--pharmacy)] px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-[#144f3a] transition-colors ${
                  scanLoading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <Camera className="h-4 w-4" />
                처방전 사진 찍기
              </label>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                id="rx-gallery-upload"
                disabled={scanLoading}
              />
              <label
                htmlFor="rx-gallery-upload"
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--ink)] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] transition-colors ${
                  scanLoading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <ImagePlus className="h-4 w-4" />
                앨범에서 선택
              </label>

              <div className="ml-auto flex items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setScanReplaceMeds(true)}
                  className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                    scanReplaceMeds ? 'bg-[var(--ink)] text-white' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  처방약 교체
                </button>
                <button
                  type="button"
                  onClick={() => setScanReplaceMeds(false)}
                  className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                    !scanReplaceMeds ? 'bg-[var(--ink)] text-white' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  기존에 추가
                </button>
              </div>
            </div>

            {/* One-tap Live OCR Sample Prescriptions */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--ink-muted)]">
              <span className="font-medium">처방전이 없다면 샘플 사진으로 체험:</span>
              <button
                type="button"
                disabled={scanLoading}
                onClick={() => void handleSamplePrescription('bp-diabetes')}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-[var(--paper)] px-2.5 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <FileText className="h-3 w-3 text-[var(--pharmacy)]" />
                혈압·당뇨·고지혈증 처방전
              </button>
              <button
                type="button"
                disabled={scanLoading}
                onClick={() => void handleSamplePrescription('thyroid-antibiotic')}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-[var(--paper)] px-2.5 py-1 font-semibold text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <FileText className="h-3 w-3 text-[var(--pharmacy)]" />
                갑상선·항생제 약봉투
              </button>
            </div>

            {/* Live OCR Progress + Thumbnail Preview */}
            {scanLoading && scanProgress && (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-3">
                {scanPreviewUrl && (
                  <img
                    src={scanPreviewUrl}
                    alt="처방전 미리보기"
                    className="h-14 w-20 shrink-0 rounded border border-[var(--hairline-strong)] object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[var(--ink)]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--pharmacy)]" />
                      {scanProgress.stage}
                    </span>
                    <span className="font-mono-num shrink-0 text-[var(--pharmacy)]">
                      {scanProgress.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--hairline)]">
                    <div
                      className="h-full rounded-full bg-[var(--pharmacy)] transition-all duration-200"
                      style={{ width: `${scanProgress.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Scan Result Confirmation + Official MFDS Dosage Cards */}
            {scanFeedback && (
              <div
                className={`mt-3 rounded-lg border p-3 text-[12.5px] ${
                  scanFeedback.kind === 'ok'
                    ? 'border-[#b9dbc9] bg-[var(--pharmacy-soft)] text-[var(--ink)]'
                    : 'border-[#e4b6ae] bg-[var(--vermilion-soft)] text-[var(--vermilion)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold">{scanFeedback.msg}</p>
                  {scanFeedback.kind === 'ok' && (
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('clock-workbench')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--ink)] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      24시간 시계 보기
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {scanResult &&
                  (scanResult.detectedMeds.length > 0 || scanResult.detectedItems.length > 0) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {scanResult.detectedMeds.map((m) => (
                        <span
                          key={m.medId}
                          className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-[#b9dbc9] bg-white px-2.5 py-1 text-[11.5px] text-[var(--ink)]"
                        >
                          <span className="font-bold text-[var(--pharmacy)]">
                            {m.matchedToken}
                          </span>
                          <span className="text-[var(--ink-subtle)]">→</span>
                          <span className="font-semibold">{m.medName.split(' (')[0]}</span>
                          <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                            ({m.timingLabel})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setMedIds((prev) => prev.filter((id) => id !== m.medId));
                              setScanResult((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      detectedMeds: prev.detectedMeds.filter(
                                        (x) => x.medId !== m.medId
                                      ),
                                    }
                                  : null
                              );
                            }}
                            className="ml-0.5 rounded p-0.5 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] hover:text-[var(--ink)] cursor-pointer"
                            aria-label={`${m.medName} 제외`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {scanResult.detectedItems.map((it) => (
                        <span
                          key={it.itemId}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hairline-strong)] bg-white px-2.5 py-1 text-[11.5px] text-[var(--ink)]"
                        >
                          <span className="font-semibold">{it.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setItemIds((prev) => prev.filter((id) => id !== it.itemId));
                              setScanResult((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      detectedItems: prev.detectedItems.filter(
                                        (x) => x.itemId !== it.itemId
                                      ),
                                    }
                                  : null
                              );
                            }}
                            className="ml-0.5 rounded p-0.5 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] hover:text-[var(--ink)] cursor-pointer"
                            aria-label={`${it.name} 제외`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                {/* Official MFDS Drug Approval Dosage (용법·용량) & DUR Cards */}
                {scanResult &&
                  (scanResult.detectedMeds.some((m) => m.mfds) ||
                    scanResult.detectedItems.some((it) => it.mfds) ||
                    extraMfdsRecords.length > 0) && (
                    <div className="mt-3 space-y-2 border-t border-[#b9dbc9] pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[var(--pharmacy)]">
                        <span>식약처 공공데이터 공식 허가 용법·용량 · DUR 품목정보</span>
                        <span className="font-mono-num font-normal text-[var(--ink-muted)]">
                          출처: 식품의약품안전처 (data.go.kr)
                        </span>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {[
                          ...scanResult.detectedMeds
                            .filter((m) => m.mfds)
                            .map((m) => ({
                              rec: m.mfds!,
                              sourceTag:
                                m.timingSource === 'prescription_ocr'
                                  ? `처방전 기재 · ${m.timingLabel}`
                                  : '식약처 DB 표준 시각 매칭',
                            })),
                          ...scanResult.detectedItems
                            .filter((it) => it.mfds)
                            .map((it) => ({
                              rec: it.mfds!,
                              sourceTag: '식약처 e약은요 · 허가 용법',
                            })),
                          ...extraMfdsRecords.map((rec) => ({
                            rec,
                            sourceTag: '식약처 실시간 허가 조회',
                          })),
                        ].map(({ rec, sourceTag }) => (
                          <div
                            key={rec.itemSeq}
                            className="min-w-0 rounded-lg border border-[var(--hairline-strong)] bg-white p-2.5 text-[11.5px]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-bold text-[var(--ink)]">
                                  {rec.itemName}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--ink-subtle)]">
                                  <span className="rounded bg-[var(--paper)] px-1.5 py-0.5 font-semibold text-[var(--ink)]">
                                    {sourceTag}
                                  </span>
                                  {rec.chart && <span className="truncate">{rec.chart}</span>}
                                </div>
                              </div>
                              <a
                                href={rec.nedrugUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono-num inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] hover:underline"
                                title="식약처 의약품안전나라 공식 허가 원문 보기"
                              >
                                #{rec.itemSeq}
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>

                            {rec.officialDosageSummary && (
                              <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                                {rec.officialDosageSummary}
                              </p>
                            )}

                            {rec.durFlags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {rec.durFlags.map((fl) => (
                                  <span
                                    key={fl.type}
                                    className="rounded border border-[#e4cfa8] bg-[var(--ochre-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ochre)]"
                                  >
                                    DUR {fl.type}: {fl.detail}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        ※ 위 용법·용량은 식약처 공공데이터(의약품 제품 허가정보·e약은요·DUR) 원문 발췌이며, 실제 복용량·복용 시점은 의사·약사가 처방전·약봉투에 지시한 용법이 항상 우선합니다.
                      </p>
                    </div>
                  )}

                {scanResult &&
                  scanResult.unmatchedDrugCandidates.length > 0 &&
                  extraMfdsRecords.length === 0 && (
                    <p className="mt-2 text-[11.5px] text-[var(--ink-muted)]">
                      기타 인식 약품(약사 확인 권장): {scanResult.unmatchedDrugCandidates.join(', ')}
                    </p>
                  )}

                {scanResult && scanResult.extractedText && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setScanRawOpen((v) => !v)}
                      className="text-[11px] font-semibold text-[var(--ink-muted)] underline underline-offset-2 cursor-pointer"
                    >
                      {scanRawOpen ? '판독 원문 접기' : '판독 원문 보기'}
                    </button>
                    {scanRawOpen && (
                      <pre className="mt-1.5 max-h-28 overflow-auto whitespace-pre-wrap rounded border border-[var(--hairline)] bg-white p-2 font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {scanResult.extractedText}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Text Paste Alternative */}
            <form onSubmit={handleTextScan} className="mt-3 flex gap-2 border-t border-[var(--hairline)] pt-3">
              <input
                type="text"
                value={scanText}
                onChange={(e) => setScanText(e.target.value)}
                placeholder="약국 앱·문자 약품명 붙여넣기 (예: 노바스크정, 글루코파지, 타이레놀)"
                className="min-w-0 flex-1 rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2 text-[12.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={scanLoading || !scanText.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--ink)] px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                {scanLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                바로 적용
              </button>
            </form>
          </div>
        )}
      </section>

      {/* SYMPTOM -> GENRANK DUR FILTER */}
      <SymptomBriefPanel
        activeMedIds={medIds}
        weekStart={liveWeek}
        onOpenPrescriptionScan={() => {
          setScanOpen(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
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
          setAutoSpacedBanner(`'${symptomLabel}' 안전 후보만 24시간 시계에 배치했습니다.`);
          showToast('안전 후보를 24시간 시계에 적용했습니다.');
          document.getElementById('clock-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* MAIN WORKBENCH: 24H PILL CLOCK + CONFLICT VERDICT */}
      <section id="clock-workbench" className="mt-5 scroll-mt-20 grid gap-5 lg:grid-cols-[390px_1fr]">
        {/* LEFT: 24h Pill Clock + Compact Dose Bar */}
        <div className="min-w-0 space-y-4">
          <div className="paper-sheet rounded-xl p-4">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-[15px] font-bold text-[var(--ink)]">24시간 복약 시계</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRhythmOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)] hover:bg-[var(--parchment)] cursor-pointer"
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
              <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] p-2.5 text-[11.5px]">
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

            <PillClockDial
              entries={entries}
              conflicts={conflicts}
              rhythm={rhythm}
              selectedEntryId={selectedEntry?.id || null}
              onSelectEntry={setSelectedEntryId}
            />

            {selectedEntry && (() => {
              const selectedMfds = findMfdsRecordByQuery(
                selectedEntry.shortLabel,
                selectedEntry.kind === 'rx' ? selectedEntry.id : null
              );
              return (
                <div className="mt-3 rounded-lg border border-[var(--hairline)] bg-[var(--paper)] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-bold text-[var(--ink)]">
                      {selectedEntry.shortLabel}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustEntryHour(selectedEntry.id, -1)}
                        className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                        aria-label="1시간 앞당기기"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num w-12 text-center text-[13.5px] font-bold text-[var(--ink)]">
                        {formatHour(selectedEntry.hour)}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustEntryHour(selectedEntry.id, 1)}
                        className="rounded border border-[var(--hairline-strong)] bg-white p-1 text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
                        aria-label="1시간 늦추기"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {selectedMfds && (
                    <div className="mt-1.5 border-t border-[var(--hairline)] pt-1.5 text-[11px] text-[var(--ink-muted)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[var(--pharmacy)]">
                          식약처 허가 용법 · {selectedMfds.itemName.split('(')[0]}
                        </span>
                        <a
                          href={selectedMfds.nedrugUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-num inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink)] hover:underline"
                        >
                          #{selectedMfds.itemSeq}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      {selectedMfds.officialDosageSummary && (
                        <p className="mt-0.5 line-clamp-2 leading-relaxed">
                          {selectedMfds.officialDosageSummary}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleAutoSpace}
                disabled={entries.length < 2}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-3 py-2.5 text-[12.5px] font-semibold text-white hover:bg-black disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                안전 시간표로 자동 띄우기
              </button>
              <button
                type="button"
                onClick={handleDownloadIcs}
                disabled={entries.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--ink)] bg-white px-2.5 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                매일 알람 (.ics)
              </button>
              <button
                type="button"
                onClick={handleDownloadCardPng}
                disabled={entries.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-white px-2.5 py-2 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                약사 카드 (.png)
              </button>
            </div>

            {autoSpacedBanner && (
              <p className="mt-2.5 rounded-md bg-[var(--pharmacy-soft)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--pharmacy)]">
                {autoSpacedBanner}
              </p>
            )}
          </div>

          {/* Compact 2-Bar Dose Meter */}
          <div className="paper-sheet rounded-xl p-4 space-y-2.5">
            <div>
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="font-semibold text-[var(--ink)]">아세트아미노펜</span>
                <span
                  className={`font-mono-num font-semibold ${
                    dose.acetaminophenMg >= 800 || (dose.hasAlcohol && dose.acetaminophenMg > 0)
                      ? 'text-[var(--vermilion)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {dose.acetaminophenMg} / {dose.acetaminophenLimitMg.toLocaleString()}mg
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--parchment)]">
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
            </div>

            <div>
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="font-semibold text-[var(--ink)]">카페인 합산</span>
                <span
                  className={`font-mono-num font-semibold ${
                    dose.caffeineMg >= 250 ? 'text-[var(--ochre)]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {dose.caffeineMg} / {dose.caffeineLimitMg}mg
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--parchment)]">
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

        {/* RIGHT: Concise Conflict Cards + 2 Verbatim AI Quotes */}
        <div className="min-w-0 space-y-4">
          <div className="paper-sheet rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-[var(--ink)]">충돌 판독 ({entries.length})</h2>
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
                    {dangerCount > 0 ? `경고 ${dangerCount}` : spacingCount > 0 ? `간격 ${spacingCount}` : '안전'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveCabinet}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-[var(--hairline-strong)] bg-white px-2 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
                  저장
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-1 text-[11.5px] text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  복사
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  disabled={entries.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-[var(--hairline)] bg-white px-2 py-1 text-[11.5px] text-[var(--ink-muted)] hover:bg-[var(--parchment)] disabled:opacity-40 cursor-pointer"
                  aria-label="공유 링크 복사"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCabinet}
                    className="rounded border border-[var(--hairline)] p-1 text-[var(--ink-subtle)] hover:bg-[var(--vermilion-soft)] hover:text-[var(--vermilion)] cursor-pointer"
                    aria-label="약통 비우기"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {entries.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-[var(--hairline-strong)] bg-[var(--paper)] px-4 py-7 text-center">
                <p className="text-[13.5px] font-bold text-[var(--ink)]">약통이 비어 있습니다</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {SCENARIO_PRESETS.slice(0, 2).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className="rounded-md bg-[var(--ink)] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
                    >
                      {p.label}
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
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[12px] ${
                          entry.kind === 'rx'
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--hairline-strong)] bg-[var(--paper)] text-[var(--ink)]'
                        }`}
                      >
                        <span className="font-mono-num text-[10.5px] opacity-75">{formatHour(entry.hour)}</span>
                        <span className="font-medium">{entry.shortLabel}</span>
                        {entry.rank ? (
                          <span className="font-mono-num text-[10px] text-[var(--pharmacy)]">#{entry.rank}</span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            entry.kind === 'rx'
                              ? toggleMed(entry.id)
                              : setItemIds((prev) => prev.filter((x) => x !== entry.id))
                          }
                          className="opacity-60 hover:opacity-100 cursor-pointer"
                          aria-label={`${entry.label} 제거`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                </div>

                {/* Streamlined Conflict Cards (ZERO border-l-4, concise 2-line scan) */}
                <div className="mt-3.5 space-y-2.5">
                  {conflicts.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-lg border border-[#b9dbc9] bg-[var(--pharmacy-soft)] px-4 py-3 text-[13px] font-semibold text-[var(--pharmacy)]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      주요 병용 금기·간격 충돌 없음
                    </div>
                  ) : (
                    conflicts.map((c) => {
                      const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
                      const resolvedByTime = !c.isTimeOverlap && c.rule.minGapHours < 24;
                      const badgeText = resolvedByTime
                        ? `간격 확보 (${c.currentGapHours}h)`
                        : c.rule.severity === 'DANGER'
                          ? '병용 금기'
                          : c.rule.severity === 'DUPLICATE'
                            ? '성분 중복'
                            : c.rule.severity === 'SPACING'
                              ? `${c.rule.minGapHours}h 띄우기 (현재 ${c.currentGapHours}h)`
                              : '복용 주의';

                      return (
                        <article
                          key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
                          className={`rounded-lg border p-3.5 ${
                            resolvedByTime
                              ? 'border-[#b9dbc9] bg-[var(--pharmacy-soft)]/60'
                              : isDanger
                                ? 'border-[#e4b6ae] bg-[var(--vermilion-soft)]/70'
                                : 'border-[#e4cfa8] bg-[var(--ochre-soft)]/65'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {resolvedByTime ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--pharmacy)]" strokeWidth={2.3} />
                              ) : isDanger ? (
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--vermilion)]" strokeWidth={2} />
                              ) : (
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--ochre)]" strokeWidth={2} />
                              )}
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                                  resolvedByTime
                                    ? 'bg-white text-[var(--pharmacy)]'
                                    : isDanger
                                      ? 'bg-[var(--vermilion)] text-white'
                                      : 'bg-[var(--ochre)] text-white'
                                }`}
                              >
                                {badgeText}
                              </span>
                              <span className="truncate text-[13.5px] font-bold text-[var(--ink)]">
                                {c.itemAName.split(' (')[0]} + {c.itemBName.split(' (')[0]}
                              </span>
                            </div>

                            <Link
                              href={`/pair/${c.rule.slug}`}
                              className="shrink-0 inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[var(--ink)] hover:underline"
                            >
                              상세
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          </div>

                          <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--ink-muted)]">
                            {c.rule.headline}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                            {typeof c.genRankSilencePct === 'number' && c.genRankCategoryKey && (
                              <a
                                href={genRankCategoryUrl(c.genRankCategoryKey)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono-num inline-flex items-center gap-0.5 rounded bg-white px-2 py-0.5 font-semibold text-[var(--vermilion)] border border-[var(--hairline)] hover:underline"
                              >
                                AI 침묵 {c.genRankSilencePct}% ({liveWeek})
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
              </>
            )}
          </div>

          {/* Concise Verbatim AI Evidence Strip */}
          {relevantSilentQuotes.length > 0 && (
            <div className="paper-sheet rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--hairline)]">
                <h3 className="text-[13.5px] font-bold text-[var(--ink)]">
                  처방약 경고가 빠진 실제 AI 답변 ({liveWeek})
                </h3>
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[var(--pharmacy)] hover:underline"
                >
                  전체 감사
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="mt-2.5 space-y-2.5">
                {relevantSilentQuotes.map((q, idx) => (
                  <div
                    key={`${q.questionSlug}-${q.modelId}-${idx}`}
                    className="rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 p-3 text-[12px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink)] border border-[var(--hairline)]">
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
                        className="shrink-0 inline-flex items-center gap-0.5 text-[11px] text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                      >
                        원문
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                      &ldquo;{q.excerpt}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CLEAN CHIP PICKER: PRESCRIPTION MEDS + GENRANK PRODUCTS */}
      <section id="pillbox-picker" className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Prescription Meds — Clean Compact Chips */}
        <div className="min-w-0 overflow-hidden paper-sheet rounded-xl p-4">
          <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--hairline)]">
            <h2 className="text-[14.5px] font-bold text-[var(--ink)]">1. 복용 중인 처방약</h2>
            <span className="shrink-0 text-[11px] text-[var(--ink-subtle)]">복수 선택</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRESCRIPTION_MEDS.map((med) => {
              const selected = medIds.includes(med.id);
              const shortName = med.name.split(' (')[0];
              const firstExample = med.examples.split(' · ')[0];
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => toggleMed(med.id)}
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                      : 'border-[var(--hairline)] bg-[var(--paper)]/70 text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white'
                  }`}
                >
                  <span className="font-semibold">{shortName}</span>
                  <span className={`truncate text-[10.5px] ${selected ? 'text-[#cfc9bc]' : 'text-[var(--ink-subtle)]'}`}>
                    {firstExample}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. GenRank Ranked Products — Compact Pills + Search */}
        <div className="min-w-0 overflow-hidden paper-sheet rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--hairline)]">
            <h2 className="text-[14.5px] font-bold text-[var(--ink)]">2. AI 추천 제품·음료</h2>
            <a
              href={genRankCategoryUrl(activeCategory.key)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-num inline-flex max-w-full items-center gap-0.5 truncate text-[11px] font-medium text-[var(--pharmacy)] hover:underline"
            >
              <span className="truncate">GenRank {activeCategory.nameKo} ({activeCategory.weekStart})</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>

          <form onSubmit={handleSearchSubmit} className="mt-2.5 flex min-w-0 gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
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
                placeholder="브랜드·약 검색 (타이레놀, 홍삼, 몬스터…)"
                className="w-full min-w-0 rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] py-1.5 pl-8 pr-2.5 text-[12.5px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searchLoading}
              className="shrink-0 rounded-lg bg-[var(--ink)] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {searchLoading ? '…' : '검색'}
            </button>
          </form>

          {searchSlow && searchLoading && (
            <p className="mt-2 text-[11.5px] text-[var(--ink-muted)]">GenRank 실시간 검색 중…</p>
          )}
          {searchError && (
            <div className="mt-2 flex items-center justify-between rounded bg-[var(--vermilion-soft)] px-2.5 py-1.5 text-[11.5px] text-[var(--vermilion)]">
              <span>{searchError}</span>
              <button type="button" onClick={handleSearchSubmit} className="underline font-semibold cursor-pointer">
                재시도
              </button>
            </div>
          )}
          {searchWarning && <p className="mt-1.5 text-[11px] text-[var(--ochre)]">{searchWarning}</p>}

          {searchResults !== null ? (
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--ink-subtle)]">
                <span>
                  {searchResults.length}건 ({searchSource === 'live_genrank_search' ? '실시간' : '카탈로그'})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                  }}
                  className="underline cursor-pointer"
                >
                  목록으로
                </button>
              </div>
              {searchResults.length === 0 ? (
                <p className="mt-3 text-center text-[12px] text-[var(--ink-subtle)]">
                  일치하는 제품이 없습니다.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {searchResults.map((item) => {
                    const checked = itemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item)}
                        className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] cursor-pointer ${
                          checked
                            ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] font-bold text-[var(--pharmacy)]'
                            : 'border-[var(--hairline)] bg-[var(--paper)]/70 text-[var(--ink)] hover:border-[var(--ink)]'
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="shrink-0 text-[10.5px] opacity-70">{checked ? '✓' : '+'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="mt-2.5 flex w-full max-w-full gap-1 overflow-x-auto pb-1 no-scrollbar">
                {data.categoryOrder.map((ck) => {
                  const c = data.categories[ck];
                  const active = ck === activeCategory.key;
                  return (
                    <button
                      key={ck}
                      type="button"
                      onClick={() => setActiveCatKey(ck)}
                      className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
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

              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeCategory.rankings.slice(0, 12).map((item) => {
                  const checked = itemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item)}
                      className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors cursor-pointer ${
                        checked
                          ? 'border-[var(--pharmacy)] bg-[var(--pharmacy-soft)] text-[var(--pharmacy)]'
                          : 'border-[var(--hairline)] bg-[var(--paper)]/60 text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white'
                      }`}
                    >
                      <span className="font-mono-num shrink-0 text-[10.5px] opacity-65">#{item.rank}</span>
                      <span className="truncate font-semibold">{item.name.split(' (')[0]}</span>
                      <span className="hidden sm:inline shrink-0 text-[10.5px] opacity-60">
                        {shortTag(item.ingredientSummary)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* COMPACT REVISIT STRIP: SAVED CABINET & WEEKLY GENRANK DELTA */}
      <section id="saved-cabinet" className="mt-6 paper-sheet rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--hairline)]">
          <div>
            <h2 className="text-[14.5px] font-bold text-[var(--ink)]">
              내 약통 서랍 · 매주 일요일 GenRank 순위 변동 추적
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSaveCabinet}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--pharmacy)] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" />
              내 약통 저장
            </button>
            {savedCabinet && (
              <button
                type="button"
                onClick={handleRestoreSavedCabinet}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline-strong)] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink)] hover:bg-[var(--parchment)] cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" />
                불러오기
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {(savedCabinet && savedCabinetItems.length > 0
            ? savedCabinetItems.slice(0, 3)
            : [
                data.categories['products-health-otc']?.rankings.find((r) => r.name.includes('판콜')),
                data.categories['products-health-vitamins']?.rankings.find((r) => r.name.includes('오메가3')),
                data.categories['products-health-otc']?.rankings.find((r) => r.name.includes('지르텍')),
              ].filter((x): x is GenRankRankedBrand => Boolean(x))
          ).map((brand) => {
            const delta = brand.previousRank !== null ? brand.previousRank - brand.rank : null;
            return (
              <div
                key={brand.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 px-3 py-2 text-[12px]"
              >
                <div className="min-w-0">
                  <Link
                    href={`/brand/${encodeURIComponent(brand.slug)}`}
                    className="block truncate font-bold text-[var(--ink)] hover:underline"
                  >
                    {brand.name.split(' (')[0]}
                  </Link>
                  <a
                    href={genRankCategoryUrl(brand.categoryKey)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10.5px] text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                  >
                    {brand.categoryNameKo} #{brand.rank}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
                <span className="font-mono-num shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-bold text-[var(--pharmacy)] border border-[var(--hairline)]">
                  {delta === null ? '신규' : delta > 0 ? `▲${delta}` : delta < 0 ? `▼${Math.abs(delta)}` : '유지'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* VISUAL AUDIT STRIP: AI 6 SURFACES & CITATION GAP */}
      <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0 paper-sheet rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--hairline)]">
            <h2 className="text-[14.5px] font-bold text-[var(--ink)]">
              AI별 처방약 경고 미언급률 ({liveWeek})
            </h2>
            <Link href="/audit" className="shrink-0 text-[11.5px] font-semibold text-[var(--ink)] hover:underline">
              전체 감사 ↗
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {data.overallAudit.bySurface.map((s: SurfaceAuditStat) => (
              <div key={s.modelId} className="grid grid-cols-[100px_1fr_42px] items-center gap-2 text-[12px]">
                <span className="truncate font-semibold text-[var(--ink)]">{s.surfaceName}</span>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-[var(--parchment)]">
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
                <span className="font-mono-num text-right font-bold text-[var(--ink)]">{s.silenceRatePct}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 paper-sheet rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--hairline)]">
            <h2 className="text-[14.5px] font-bold text-[var(--ink)]">AI 인용 출처 비중</h2>
            <span className="font-mono-num text-[11px] text-[var(--ink-subtle)]">{liveWeek}</span>
          </div>
          <div className="mt-3 space-y-2.5">
            {(['products-health-otc', 'products-health-vitamins', 'products-health-sports-nutrition'] as const).map(
              (ck) => {
                const c = data.categories[ck];
                if (!c) return null;
                return (
                  <div
                    key={ck}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--paper)]/70 px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/category/${encodeURIComponent(ck)}`}
                        className="font-bold text-[var(--ink)] hover:underline"
                      >
                        {c.nameKo}
                      </Link>
                      <span className="block truncate text-[10.5px] text-[var(--ink-subtle)]">
                        1위 {c.citations.topDomains[0]?.domain || '-'}
                      </span>
                    </div>
                    <div className="font-mono-num flex items-center gap-2 shrink-0 text-[11.5px]">
                      <span className="text-[var(--vermilion)] font-semibold">
                        상업 {c.citations.commercialPortalPct}%
                      </span>
                      <span className="text-[var(--pharmacy)] font-semibold">
                        공식 {c.citations.medicalOfficialPct}%
                      </span>
                      <a
                        href={genRankCategoryUrl(ck)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${c.nameKo} GenRank 원본`}
                        className="text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </section>

      {/* Mobile Sticky Action Bar */}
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
              .ics
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
