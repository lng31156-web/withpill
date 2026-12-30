'use client';

import { formatHour } from '@/lib/pill-clock';
import type { ClockEntry, DailyRhythm, EvaluatedConflict } from '@/lib/withpill-types';

interface PillClockDialProps {
  entries: ClockEntry[];
  conflicts: EvaluatedConflict[];
  rhythm: DailyRhythm;
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
}

const CX = 210;
const CY = 185;
const RING_R = 114;

function hourToAngleRad(hour: number): number {
  return ((hour / 24) * 360 - 90) * (Math.PI / 180);
}

function polar(r: number, hour: number): { x: number; y: number } {
  const rad = hourToAngleRad(hour);
  return {
    x: CX + r * Math.cos(rad),
    y: CY + r * Math.sin(rad),
  };
}

function describeArc(r: number, startHour: number, endHour: number): string {
  const start = polar(r, startHour);
  const end = polar(r, endHour);
  const span = ((endHour - startHour) % 24 + 24) % 24;
  const largeArc = span > 12 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function compactClockName(label: string): string {
  const base = label.split(' (')[0].replace(/…$/, '').trim();
  return base.length > 6 ? `${base.slice(0, 6)}` : base;
}

export default function PillClockDial({
  entries,
  conflicts,
  rhythm,
  selectedEntryId,
  onSelectEntry,
}: PillClockDialProps) {
  const itemSeverity = new Map<string, 'DANGER' | 'SPACING' | 'CAUTION'>();
  for (const c of conflicts) {
    if (!c.isTimeOverlap) continue;
    const rank =
      c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
        ? 'DANGER'
        : c.rule.severity === 'SPACING'
          ? 'SPACING'
          : 'CAUTION';
    for (const id of [c.itemAId, c.itemBId]) {
      const prev = itemSeverity.get(id);
      if (!prev || (prev !== 'DANGER' && rank === 'DANGER') || (prev === 'CAUTION' && rank === 'SPACING')) {
        itemSeverity.set(id, rank);
      }
    }
  }

  const sortedForLayout = [...entries].sort((a, b) => a.hour - b.hour);
  const nodePositions = new Map<string, { x: number; y: number; r: number; visualHour: number }>();
  const bucketItems = new Map<number, typeof sortedForLayout>();

  for (const entry of sortedForLayout) {
    const bucket = Math.round(entry.hour * 2);
    const list = bucketItems.get(bucket) || [];
    list.push(entry);
    bucketItems.set(bucket, list);
  }

  for (const [, list] of bucketItems.entries()) {
    const n = list.length;
    list.forEach((entry, idx) => {
      const centerOffset = idx - (n - 1) / 2;
      const angleShift = n > 1 ? centerOffset * 0.55 : 0;
      const radiusOffset = n > 2 ? (idx % 2 === 0 ? -9 : 9) : n === 2 ? (idx === 0 ? -6 : 6) : 0;
      const visualHour = entry.hour + angleShift;
      const r = RING_R + radiusOffset;
      const pos = polar(r, visualHour);
      nodePositions.set(entry.id, { ...pos, r, visualHour });
    });
  }

  // Compute non-overlapping side callout tags (left side for 12..24h, right side for 0..12h)
  type Callout = {
    entry: ClockEntry;
    pinX: number;
    pinY: number;
    side: 'left' | 'right';
    tagX: number;
    tagY: number;
    fill: string;
  };
  const leftTags: Callout[] = [];
  const rightTags: Callout[] = [];

  for (const entry of sortedForLayout) {
    const pos = nodePositions.get(entry.id);
    if (!pos) continue;
    const sev = itemSeverity.get(entry.id);
    const fill =
      sev === 'DANGER'
        ? '#B92B19'
        : sev === 'SPACING'
          ? '#9A5B0B'
          : entry.kind === 'rx'
            ? '#171916'
            : '#1A6349';
    const side: 'left' | 'right' = pos.x >= CX - 2 ? 'right' : 'left';
    const item: Callout = {
      entry,
      pinX: pos.x,
      pinY: pos.y,
      side,
      tagX: side === 'right' ? CX + RING_R + 30 : CX - RING_R - 30,
      tagY: Math.max(24, Math.min(346, pos.y)),
      fill,
    };
    if (side === 'right') rightTags.push(item);
    else leftTags.push(item);
  }

  // Relax vertical spacing so adjacent callout labels never collide
  const relax = (arr: Callout[]) => {
    arr.sort((a, b) => a.tagY - b.tagY);
    const minGap = 30;
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < arr.length; i++) {
        if (arr[i].tagY - arr[i - 1].tagY < minGap) {
          const mid = (arr[i].tagY + arr[i - 1].tagY) / 2;
          arr[i - 1].tagY = Math.max(22, mid - minGap / 2);
          arr[i].tagY = Math.min(348, mid + minGap / 2);
        }
      }
    }
  };
  relax(rightTags);
  relax(leftTags);
  const allCallouts = [...leftTags, ...rightTags];

  const activeConflicts = conflicts.filter((c) => c.isTimeOverlap);
  const dangerCount = activeConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;
  const spacingCount = activeConflicts.filter((c) => c.rule.severity === 'SPACING').length;

  const centerTitle =
    entries.length === 0
      ? '약통 비어 있음'
      : dangerCount > 0
        ? `경고 ${dangerCount}건`
        : spacingCount > 0
          ? `간격 ${spacingCount}건`
          : '복용 안전';

  const centerSub =
    entries.length === 0
      ? '약을 추가해 주세요'
      : dangerCount > 0
        ? '금기·중복 확인'
        : spacingCount > 0
          ? '자동 띄우기 권장'
          : `${entries.length}개 충돌 없음`;

  const centerColor =
    entries.length === 0
      ? '#666b63'
      : dangerCount > 0
        ? '#b92b19'
        : spacingCount > 0
          ? '#9a5b0b'
          : '#1a6349';

  const mealAnchors = [
    { label: '아침', hour: rhythm.breakfastHour },
    { label: '점심', hour: rhythm.lunchHour },
    { label: '저녁', hour: rhythm.dinnerHour },
    { label: '취침', hour: rhythm.sleepHour },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[380px] select-none">
      <svg
        viewBox="0 0 420 370"
        className="w-full h-auto"
        role="img"
        aria-label={`24시간 복약 충돌 시계: ${centerTitle}`}
      >
        {/* Outer dial circle */}
        <circle cx={CX} cy={CY} r={RING_R + 24} fill="#FAF8F3" stroke="#D4CDBD" strokeWidth="1.2" />

        {/* Sleep / night horizon arc */}
        <path
          d={describeArc(RING_R, rhythm.sleepHour, rhythm.wakeHour)}
          fill="none"
          stroke="#E4DFD2"
          strokeWidth="12"
          strokeLinecap="butt"
        />

        {/* Main 24-hour track */}
        <circle cx={CX} cy={CY} r={RING_R} fill="none" stroke="#B9B09C" strokeWidth="1.25" />

        {/* 24 hourly ticks + 6-hour cardinal numbers */}
        {Array.from({ length: 24 }, (_, h) => {
          const isMajor = h % 6 === 0;
          const isMid = h % 3 === 0;
          const inner = polar(RING_R - (isMajor ? 8 : isMid ? 5 : 2.5), h);
          const outer = polar(RING_R + (isMajor ? 4 : 1.5), h);
          const lbl = polar(RING_R + 15, h);
          return (
            <g key={h}>
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isMajor ? '#171916' : '#A9A292'}
                strokeWidth={isMajor ? 1.5 : 0.85}
              />
              {isMajor && (
                <text
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#171916"
                  fontSize="10.5"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {String(h).padStart(2, '0')}
                </text>
              )}
            </g>
          );
        })}

        {/* Meal anchors inside ring */}
        {mealAnchors.map((m) => {
          const p = polar(RING_R - 27, m.hour);
          return (
            <text
              key={m.label}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#8B8578"
              fontSize="9.5"
              fontWeight="600"
            >
              {m.label}
            </text>
          );
        })}

        {/* Conflict tension chords */}
        {activeConflicts.map((c) => {
          const pA = nodePositions.get(c.itemAId);
          const pB = nodePositions.get(c.itemBId);
          if (!pA || !pB) return null;
          const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
          const stroke = isDanger ? '#B92B19' : '#9A5B0B';
          const ctrlX = CX + ((pA.x + pB.x) / 2 - CX) * 0.25;
          const ctrlY = CY + ((pA.y + pB.y) / 2 - CY) * 0.25;
          return (
            <path
              key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
              d={`M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`}
              fill="none"
              stroke={stroke}
              strokeWidth={isDanger ? 2.2 : 1.5}
              strokeDasharray={isDanger ? 'none' : '4 3'}
              opacity={0.8}
            />
          );
        })}

        {/* Center status */}
        <circle cx={CX} cy={CY} r={46} fill="#FFFFFF" stroke="#D4CDBD" strokeWidth="1.2" />
        <text
          x={CX}
          y={CY - 7}
          textAnchor="middle"
          dominantBaseline="central"
          fill={centerColor}
          fontSize="14"
          fontWeight="800"
        >
          {centerTitle}
        </text>
        <text
          x={CX}
          y={CY + 11}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#666B63"
          fontSize="9.5"
          fontWeight="500"
        >
          {centerSub}
        </text>

        {/* Callout leader lines & readable drug name labels outside ring */}
        {allCallouts.map((c) => {
          const isSelected = selectedEntryId === c.entry.id;
          const textX = c.side === 'right' ? c.tagX + 5 : c.tagX - 5;
          return (
            <g
              key={`tag-${c.entry.id}`}
              onClick={() => onSelectEntry(c.entry.id)}
              className="cursor-pointer"
            >
              <polyline
                points={`${c.pinX.toFixed(1)},${c.pinY.toFixed(1)} ${c.tagX.toFixed(1)},${c.tagY.toFixed(1)}`}
                fill="none"
                stroke={c.fill}
                strokeWidth={isSelected ? 1.6 : 1}
                opacity={isSelected ? 0.9 : 0.45}
              />
              <text
                x={textX}
                y={c.tagY - 4}
                textAnchor={c.side === 'right' ? 'start' : 'end'}
                dominantBaseline="central"
                fill={c.fill}
                fontSize="10.5"
                fontWeight={isSelected ? '800' : '700'}
              >
                {compactClockName(c.entry.shortLabel)}
              </text>
              <text
                x={textX}
                y={c.tagY + 8}
                textAnchor={c.side === 'right' ? 'start' : 'end'}
                dominantBaseline="central"
                fill="#666B63"
                fontSize="9"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatHour(c.entry.hour)}
              </text>
            </g>
          );
        })}

        {/* Interactive pill pins */}
        {sortedForLayout.map((entry) => {
          const pos = nodePositions.get(entry.id);
          if (!pos) return null;
          const sev = itemSeverity.get(entry.id);
          const isSelected = selectedEntryId === entry.id;
          const fill =
            sev === 'DANGER'
              ? '#B92B19'
              : sev === 'SPACING'
                ? '#9A5B0B'
                : entry.kind === 'rx'
                  ? '#171916'
                  : '#1A6349';

          return (
            <g
              key={entry.id}
              onClick={() => onSelectEntry(entry.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${entry.label} ${formatHour(entry.hour)} 복용`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectEntry(entry.id);
                }
              }}
            >
              {isSelected && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={12.5}
                  fill="none"
                  stroke={fill}
                  strokeWidth="1.75"
                  opacity="0.45"
                />
              )}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 8.5 : 7}
                fill={fill}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              {entry.kind === 'rx' && <circle cx={pos.x} cy={pos.y} r={2.2} fill="#FFFFFF" />}
            </g>
          );
        })}
      </svg>

      {/* Compact single-row legend */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] text-[var(--ink-subtle)]">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--ink)]" />
          처방약
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--pharmacy)]" />
          안전
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--ochre)]" />
          간격 조정
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--vermilion)]" />
          금기·중복
        </span>
      </div>
    </div>
  );
}
