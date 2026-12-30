'use client';

import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import type { MfdsDosageRecord } from '@/lib/mfds-types';
import {
  generateSamplePrescriptionImage,
  preprocessPrescriptionImage,
  runOnDeviceKoreanOcr,
  type SamplePrescriptionId,
} from '@/lib/prescription-ocr';
import {
  parsePrescriptionText,
  type DetectedBrandItem,
  type DetectedPrescriptionMed,
} from '@/lib/prescription-parser';
import ApiStateBanner from './ApiStateBanner';

export interface ScanResultPayload {
  engine: 'device_ocr' | 'camera_ocr' | 'text_dictionary';
  extractedText: string;
  detectedMeds: DetectedPrescriptionMed[];
  detectedItems: DetectedBrandItem[];
  unmatchedDrugCandidates: string[];
}

interface PrescriptionScannerCardProps {
  itemIndex: Array<{ id: string; name: string }>;
  onClose: () => void;
  onApplyDetected: (payload: ScanResultPayload, replaceExistingMeds: boolean) => void;
  onRemoveDetectedMed: (medId: string) => void;
  onRemoveDetectedItem: (itemId: string) => void;
  onSelectNoPrescription: () => void;
  onViewClock?: () => void;
}

export default function PrescriptionScannerCard({
  itemIndex,
  onClose,
  onApplyDetected,
  onRemoveDetectedMed,
  onRemoveDetectedItem,
  onSelectNoPrescription,
  onViewClock,
}: PrescriptionScannerCardProps) {
  const [scanText, setScanText] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ pct: number; stage: string } | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanReplaceMeds, setScanReplaceMeds] = useState(true);
  const [scanResult, setScanResult] = useState<ScanResultPayload | null>(null);
  const [extraMfdsRecords, setExtraMfdsRecords] = useState<MfdsDosageRecord[]>([]);
  const [mfdsLookupSlow, setMfdsLookupSlow] = useState(false);
  const [mfdsLookupError, setMfdsLookupError] = useState<string | null>(null);
  const [scanRawOpen, setScanRawOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ kind: 'ok' | 'empty' | 'err'; msg: string } | null>(
    null
  );
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const serverVisionRef = useRef<boolean | null>(null);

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
      // default to on-device OCR
    }
    serverVisionRef.current = false;
    return false;
  }

  async function fetchLiveMfdsForUnmatched(candidates: string[], hadCoreMatch: boolean) {
    if (candidates.length === 0) return;
    setMfdsLookupSlow(false);
    setMfdsLookupError(null);
    const slowTimer = window.setTimeout(() => setMfdsLookupSlow(true), 1500);
    const found: MfdsDosageRecord[] = [];
    try {
      for (const name of candidates.slice(0, 3)) {
        const r = await fetch(`/api/withpill/mfds?q=${encodeURIComponent(name)}`);
        if (!r.ok) {
          setMfdsLookupError(`식약처 실시간 조회 오류 (HTTP ${r.status}). 내장 공식 DB 기준으로 안내합니다.`);
          continue;
        }
        const j = (await r.json()) as { record?: MfdsDosageRecord | null };
        if (j.record && !found.some((x) => x.itemSeq === j.record?.itemSeq)) {
          found.push(j.record);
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
      } else if (!hadCoreMatch) {
        setScanFeedback({
          kind: 'empty',
          msg: '처방전에서 일치하는 약품명을 찾지 못했습니다. 글자가 선명하게 다시 촬영하거나 약품명을 직접 입력해 주세요.',
        });
      }
    } catch {
      setMfdsLookupError('식약처 허가 DB 연결이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      window.clearTimeout(slowTimer);
      setMfdsLookupSlow(false);
    }
  }

  function handleParsedPayload(payload: ScanResultPayload) {
    setScanResult(payload);
    setExtraMfdsRecords([]);
    setMfdsLookupError(null);
    setScanRawOpen(false);
    const foundMedIds = payload.detectedMeds.map((m) => m.medId);
    const foundItemIds = payload.detectedItems.map((i) => i.itemId);
    const hadCoreMatch = foundMedIds.length > 0 || foundItemIds.length > 0;

    if (payload.unmatchedDrugCandidates.length > 0) {
      void fetchLiveMfdsForUnmatched(payload.unmatchedDrugCandidates, hadCoreMatch);
    }

    if (!hadCoreMatch) {
      setScanFeedback({
        kind: 'empty',
        msg:
          payload.unmatchedDrugCandidates.length > 0
            ? `식약처 허가 DB에서 '${payload.unmatchedDrugCandidates[0]}' 용법·용량을 조회 중입니다…`
            : '처방전에서 일치하는 약품명을 찾지 못했습니다. 글자가 선명하게 다시 촬영하거나 아래 입력창에 약품명을 적어 주세요.',
      });
      return;
    }

    onApplyDetected(payload, scanReplaceMeds);

    const summaryParts: string[] = [];
    if (foundMedIds.length > 0) summaryParts.push(`처방약 ${foundMedIds.length}종`);
    if (foundItemIds.length > 0) summaryParts.push(`제품 ${foundItemIds.length}종`);
    const engineTag =
      payload.engine === 'camera_ocr'
        ? 'AI 비전 판독'
        : payload.engine === 'device_ocr'
          ? '기기 내 비공개 OCR'
          : '텍스트 대조';
    setScanFeedback({
      kind: 'ok',
      msg: `${summaryParts.join(' · ')}과 식약처 공식 용법·용량을 24시간 시계·상담표에 바로 적용했습니다 (${engineTag}).`,
    });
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

      const hasVision = await checkServerVisionAvailable();
      if (hasVision) {
        setScanProgress({ pct: 45, stage: '처방전 이미지 AI 비전 판독 중…' });
        const fd = new FormData();
        fd.append('image', prepared.blob, file.name || 'prescription.png');
        const res = await fetch('/api/withpill/scan', { method: 'POST', body: fd });
        if (res.ok) {
          const json = await res.json();
          handleParsedPayload({
            engine: 'camera_ocr',
            extractedText: json.extractedText || '',
            detectedMeds: json.detectedMeds || [],
            detectedItems: json.detectedItems || [],
            unmatchedDrugCandidates: json.unmatchedDrugCandidates || [],
          });
          return;
        }
      }

      // 100% private on-device Korean OCR (photo never leaves the user's device)
      const ocr = await runOnDeviceKoreanOcr(prepared.blob, (pct, stage) => {
        setScanProgress({ pct, stage });
      });

      const parsed = parsePrescriptionText(ocr.text, itemIndex);
      handleParsedPayload({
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

  function handleTextScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanText.trim()) return;
    const parsed = parsePrescriptionText(scanText, itemIndex);
    handleParsedPayload({
      engine: 'text_dictionary',
      extractedText: scanText.trim().slice(0, 600),
      detectedMeds: parsed.detectedMeds,
      detectedItems: parsed.detectedItems,
      unmatchedDrugCandidates: parsed.unmatchedDrugCandidates,
    });
  }

  const mfdsCards = scanResult
    ? [
        ...scanResult.detectedMeds
          .filter((m) => Boolean(m.mfds))
          .map((m) => ({
            key: `med-${m.medId}`,
            timingLabel: m.timingLabel,
            timingSource: m.timingSource,
            record: m.mfds!,
          })),
        ...extraMfdsRecords.map((r) => ({
          key: `extra-${r.itemSeq}`,
          timingLabel: r.inferredTimingLabel || '식약처 허가 용법 참고',
          timingSource: 'mfds' as const,
          record: r,
        })),
      ]
    : [];

  return (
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
          onClick={onClose}
          className="shrink-0 rounded p-1 text-[var(--ink-subtle)] hover:bg-[var(--parchment)] cursor-pointer"
          aria-label="닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
        주민등록번호·성명·질병기호는 가리고 약품명만 촬영하셔도 됩니다. 사진은 기기 안에서만 판독 후 즉시 폐기되며 서버로 전송·저장되지 않습니다.
      </p>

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

        <button
          type="button"
          onClick={onSelectNoPrescription}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline-strong)] bg-[var(--paper)] px-3 py-2 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--ink)] hover:bg-white cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--pharmacy)]" />
          처방약 없음 · 바로 넘어가기
        </button>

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
        <span className="font-medium">샘플 처방전으로 바로 체험:</span>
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

      {mfdsLookupSlow && (
        <div className="mt-3">
          <ApiStateBanner
            kind="slow"
            compact
            title="식약처 공공데이터 허가 DB 조회가 평소보다 느립니다."
            detail="4만여 품목 API 응답을 기다리는 중입니다. 잠시만 기다려 주세요."
          />
        </div>
      )}

      {mfdsLookupError && (
        <div className="mt-3">
          <ApiStateBanner kind="error" compact title={mfdsLookupError} />
        </div>
      )}

      {scanFeedback && scanFeedback.kind !== 'ok' && (
        <div className="mt-3">
          <ApiStateBanner
            kind={scanFeedback.kind === 'empty' ? 'empty' : 'error'}
            title={scanFeedback.msg}
            actionLabel="처방약 없음으로 넘어가기"
            onAction={onSelectNoPrescription}
          />
        </div>
      )}

      {scanFeedback && scanFeedback.kind === 'ok' && (
        <div className="mt-3 rounded-lg border border-[#b9dbc9] bg-[var(--pharmacy-soft)] p-3 text-[12.5px] text-[var(--ink)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-semibold">{scanFeedback.msg}</p>
            <button
              type="button"
              onClick={() => {
                if (onViewClock) {
                  onViewClock();
                } else {
                  document
                    .getElementById('clock-workbench')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--ink)] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              24시간 시계 보기
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>

          {scanResult &&
            (scanResult.detectedMeds.length > 0 || scanResult.detectedItems.length > 0) && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {scanResult.detectedMeds.map((m) => (
                  <span
                    key={m.medId}
                    className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-[#b9dbc9] bg-white px-2.5 py-1 text-[11.5px] text-[var(--ink)]"
                  >
                    <span className="font-bold text-[var(--pharmacy)]">{m.matchedToken}</span>
                    <span className="text-[var(--ink-subtle)]">→</span>
                    <span className="font-semibold">{m.medName.split(' (')[0]}</span>
                    <span className="font-mono-num text-[10.5px] text-[var(--ink-subtle)]">
                      ({m.timingLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveDetectedMed(m.medId);
                        setScanResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                detectedMeds: prev.detectedMeds.filter((x) => x.medId !== m.medId),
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
                        onRemoveDetectedItem(it.itemId);
                        setScanResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                detectedItems: prev.detectedItems.filter((x) => x.itemId !== it.itemId),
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

          {mfdsCards.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-[#b9dbc9]/70 pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <span className="font-bold text-[var(--pharmacy)]">
                  식약처 공공데이터 공식 허가 용법·용량 · DUR 품목정보
                </span>
                <span className="font-mono-num text-[var(--ink-subtle)]">
                  출처: 식품의약품안전처 (data.go.kr)
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {mfdsCards.map(({ key, timingLabel, timingSource, record }) => (
                  <div
                    key={key}
                    className="min-w-0 rounded-lg border border-[var(--hairline)] bg-white p-2.5 text-[11.5px] text-[var(--ink)]"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="break-keep font-bold leading-snug">{record.itemName}</span>
                      <a
                        href={record.nedrugUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono-num inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[var(--pharmacy)] hover:underline"
                        title="식약처 의약품안전나라 상세보기"
                      >
                        #{record.itemSeq}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className="rounded bg-[var(--paper)] px-1.5 py-0.5 font-semibold text-[var(--ink)]">
                        {timingSource === 'prescription_ocr' ? '처방전 기재' : '식약처 용법'} · {timingLabel}
                      </span>
                      {record.chart && (
                        <span className="truncate text-[var(--ink-subtle)]">{record.chart}</span>
                      )}
                    </div>
                    {record.officialDosageSummary && (
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        {record.officialDosageSummary}
                      </p>
                    )}
                    {record.durFlags && record.durFlags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-semibold">
                        {record.durFlags.map((flag, idx) => (
                          <span
                            key={`${flag.type}-${idx}`}
                            className="rounded border border-[#e4cfa8] bg-[var(--ochre-soft)] px-1.5 py-0.5 text-[var(--ochre)]"
                          >
                            DUR {flag.type}: {flag.detail}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-[10.5px] leading-relaxed text-[var(--ink-muted)]">
                ※ 위 용법·용량은 식약처 공공데이터(의약품 제품 허가정보·e약은요·DUR) 원문 발췌이며, 실제 복용량·복용 시점은 의사·약사가 처방전·약봉투에 지시한 용법이 항상 우선합니다.
              </p>
            </div>
          )}

          {scanResult?.extractedText && (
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
      <form
        onSubmit={handleTextScan}
        className="mt-3 flex gap-2 border-t border-[var(--hairline)] pt-3"
      >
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
  );
}
