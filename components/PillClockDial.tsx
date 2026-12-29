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

const CX = 190;
const CY = 190;
const RING_R = 136;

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

export default function PillClockDial({
  entries,
  conflicts,
  rhythm,
  selectedEntryId,
  onSelectEntry,
}: PillClockDialProps) {
  // Identify colliding entry IDs by highest severity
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

  // Spread clustered pills smoothly in both angle and radius so morning clusters stay crisp & legible
  const sortedForLayout = [...entries].sort((a, b) => a.hour - b.hour);
  const nodePositions = new Map<string, { x: number; y: number; r: number; visualHour: number }>();
  const bucketItems = new Map<number, typeof sortedForLayout>();

  for (const entry of sortedForLayout) {
    const bucket = Math.round(entry.hour * 2); // 30-min bucket
    const list = bucketItems.get(bucket) || [];
    list.push(entry);
    bucketItems.set(bucket, list);
  }

  for (const [, list] of bucketItems.entries()) {
    const n = list.length;
    list.forEach((entry, idx) => {
      const centerOffset = idx - (n - 1) / 2;
      const angleShift = n > 1 ? centerOffset * 0.42 : 0;
      const radiusOffset = n > 2 ? (idx % 2 === 0 ? -12 : 12) : n === 2 ? (idx === 0 ? -7 : 7) : 0;
      const visualHour = entry.hour + angleShift;
      const r = RING_R + radiusOffset;
      const pos = polar(r, visualHour);
      nodePositions.set(entry.id, { ...pos, r, visualHour });
    });
  }

  const activeConflicts = conflicts.filter((c) => c.isTimeOverlap);
  const dangerCount = activeConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;
  const spacingCount = activeConflicts.filter((c) => c.rule.severity === 'SPACING').length;

  const centerTitle =
    entries.length === 0
      ? '약통 비어 있음'
      : dangerCount > 0
        ? `병용 경고 ${dangerCount}건`
        : spacingCount > 0
          ? `간격 조정 ${spacingCount}건`
          : '안전 간격 확보';

  const centerSub =
    entries.length === 0
      ? '아래에서 약 선택'
      : dangerCount > 0
        ? '같은 날 동시 복용 주의'
        : spacingCount > 0
          ? '자동 띄우기로 해소 가능'
          : `총 ${entries.length}개 항목 충돌 없음`;

  const centerColor =
    entries.length === 0
      ? '#6e736b'
      : dangerCount > 0
        ? '#b92b19'
        : spacingCount > 0
          ? '#9a5b0b'
          : '#1a6349';

  const mealAnchors = [
    { label: '기상', hour: rhythm.wakeHour },
    { label: '아침', hour: rhythm.breakfastHour },
    { label: '점심', hour: rhythm.lunchHour },
    { label: '저녁', hour: rhythm.dinnerHour },
    { label: '취침', hour: rhythm.sleepHour },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[360px] select-none">
      <svg
        viewBox="0 0 380 380"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`24시간 복약 충돌 시계: ${centerTitle}`}
      >
        {/* Outer apothecary dial paper circle */}
        <circle cx={CX} cy={CY} r={168} fill="#FFFFFF" stroke="#DDD7C9" strokeWidth="1.25" />

        {/* Sleep / night horizon arc */}
        <path
          d={describeArc(RING_R, rhythm.sleepHour, rhythm.wakeHour)}
          fill="none"
          stroke="#EEEADF"
          strokeWidth="14"
          strokeLinecap="butt"
        />

        {/* Main 24-hour hairline track */}
        <circle cx={CX} cy={CY} r={RING_R} fill="none" stroke="#C8C0AF" strokeWidth="1.25" />
        <circle
          cx={CX}
          cy={CY}
          r={RING_R - 36}
          fill="none"
          stroke="#ECE7DA"
          strokeWidth="1"
          strokeDasharray="2 4"
        />

        {/* 24 hourly ticks + cardinal numbers */}
        {Array.from({ length: 24 }, (_, h) => {
          const isMajor = h % 6 === 0;
          const isMid = h % 3 === 0;
          const inner = polar(RING_R - (isMajor ? 9 : isMid ? 6 : 3.5), h);
          const outer = polar(RING_R + (isMajor ? 5 : 2), h);
          const lbl = polar(RING_R + 21, h);
          return (
            <g key={h}>
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isMajor ? '#171916' : '#A9A292'}
                strokeWidth={isMajor ? 1.5 : 0.9}
              />
              {isMid && (
                <text
                  x={lbl.x}
                  y={lbl.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isMajor ? '#171916' : '#6E736B'}
                  fontSize={isMajor ? '11' : '9.5'}
                  fontWeight={isMajor ? '600' : '500'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {String(h).padStart(2, '0')}
                </text>
              )}
            </g>
          );
        })}

        {/* Meal / rhythm guide dots on inner ring */}
        {mealAnchors.map((m) => {
          const p = polar(RING_R - 45, m.hour);
          return (
            <text
              key={m.label}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#8D8779"
              fontSize="9.5"
              fontWeight="500"
            >
              {m.label}
            </text>
          );
        })}

        {/* Conflict tension chords connecting colliding pills */}
        {activeConflicts.map((c) => {
          const pA = nodePositions.get(c.itemAId);
          const pB = nodePositions.get(c.itemBId);
          if (!pA || !pB) return null;
          const isDanger = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE';
          const stroke = isDanger ? '#B92B19' : c.rule.severity === 'SPACING' ? '#9A5B0B' : '#B88A44';
          // Pull control point slightly toward dial center for an elegant chord curve
          const ctrlX = CX + ((pA.x + pB.x) / 2 - CX) * 0.25;
          const ctrlY = CY + ((pA.y + pB.y) / 2 - CY) * 0.25;
          return (
            <path
              key={`${c.rule.id}-${c.itemAId}-${c.itemBId}`}
              d={`M ${pA.x.toFixed(1)} ${pA.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${pB.x.toFixed(1)} ${pB.y.toFixed(1)}`}
              fill="none"
              stroke={stroke}
              strokeWidth={isDanger ? 2.4 : 1.75}
              strokeDasharray={isDanger ? 'none' : '4 3'}
              opacity={isDanger ? 0.85 : 0.75}
            />
          );
        })}

        {/* Center clinical status dial */}
        <circle cx={CX} cy={CY} r={54} fill="#F6F3EB" stroke="#DDD7C9" strokeWidth="1.25" />
        <text
          x={CX}
          y={CY - 8}
          textAnchor="middle"
          dominantBaseline="central"
          fill={centerColor}
          fontSize="13.5"
          fontWeight="700"
        >
          {centerTitle}
        </text>
        <text
          x={CX}
          y={CY + 12}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#6E736B"
          fontSize="9.5"
          fontWeight="500"
        >
          {centerSub}
        </text>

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
                  r={14.5}
                  fill="none"
                  stroke={fill}
                  strokeWidth="1.75"
                  opacity="0.45"
                />
              )}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 10.5 : 8.5}
                fill={fill}
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />
              {entry.kind === 'rx' && <circle cx={pos.x} cy={pos.y} r={2.5} fill="#FFFFFF" />}
            </g>
          );
        })}
      </svg>

      {/* Compact legend beneath clock */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-subtle)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--ink)] ring-2 ring-inset ring-white" />
          처방약
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--pharmacy)]" />
          AI 추천 제품 (안전)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--ochre)]" />
          시간 띄우기
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--vermilion)]" />
          병용 금기·중복
        </span>
      </div>
    </div>
  );
}
