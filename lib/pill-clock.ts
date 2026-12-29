import { INTERACTION_RULES, PRESCRIPTION_MEDS } from './dur-rules';
import type {
  ActiveDoseSummary,
  ClockEntry,
  DailyRhythm,
  EvaluatedConflict,
  GenRankRankedBrand,
  IngredientTag,
  InteractionSeverity,
  WithPillDataBundle,
} from './withpill-types';

export const DEFAULT_RHYTHM: DailyRhythm = {
  wakeHour: 7,
  breakfastHour: 8,
  lunchHour: 12.5,
  dinnerHour: 19,
  sleepHour: 23,
};

export function formatHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60);
  const hh = String(m === 60 ? (h + 1) % 24 : h).padStart(2, '0');
  const mm = String(m === 60 ? 0 : m).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function circularHourGap(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 24) + 24) % 24);
  return Math.min(diff, 24 - diff);
}

const SEVERITY_RANK: Record<InteractionSeverity, number> = {
  DANGER: 4,
  DUPLICATE: 3,
  SPACING: 2,
  CAUTION: 1,
};

export function buildClockEntries(
  medIds: string[],
  selectedItems: GenRankRankedBrand[],
  rhythm: DailyRhythm,
  customHours?: Record<string, number>
): ClockEntry[] {
  const entries: ClockEntry[] = [];

  for (const medId of medIds) {
    const med = PRESCRIPTION_MEDS.find((m) => m.id === medId);
    if (!med) continue;
    let baseHour = med.defaultHour;
    if (med.mealRule === 'empty_morning') baseHour = rhythm.wakeHour;
    else if (med.mealRule === 'before_meal') baseHour = Math.max(0, rhythm.breakfastHour - 0.5);
    else if (med.mealRule === 'after_meal') baseHour = rhythm.breakfastHour + 0.5;
    else if (med.mealRule === 'bedtime') baseHour = Math.max(0, rhythm.sleepHour - 0.5);
    else if (med.defaultHour < 12) baseHour = rhythm.breakfastHour;
    else baseHour = rhythm.dinnerHour;

    const scheduled = customHours?.[med.id] ?? baseHour;
    entries.push({
      id: med.id,
      label: med.name,
      shortLabel: med.name.split(' (')[0],
      kind: 'rx',
      hour: scheduled,
      originalHour: baseHour,
      shifted: Math.abs(scheduled - baseHour) >= 0.25,
      tags: med.tags,
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
    });
  }

  for (const item of selectedItems) {
    let baseHour = item.defaultHour;
    if (baseHour <= 9.5) baseHour = rhythm.breakfastHour + 0.5;
    else if (baseHour <= 14) baseHour = rhythm.lunchHour + 0.5;
    else if (baseHour >= 20) baseHour = rhythm.dinnerHour + 1;

    const scheduled = customHours?.[item.id] ?? baseHour;
    entries.push({
      id: item.id,
      label: item.name,
      shortLabel: item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name,
      kind: 'genrank',
      hour: scheduled,
      originalHour: baseHour,
      shifted: Math.abs(scheduled - baseHour) >= 0.25,
      categoryKey: item.categoryKey,
      rank: item.rank,
      tags: item.tags,
      acetaminophenMg: item.acetaminophenMg,
      caffeineMg: item.caffeineMg,
      nsaidCount: item.nsaidCount,
    });
  }

  return entries;
}

export function evaluateConflicts(
  entries: ClockEntry[],
  bundle?: WithPillDataBundle
): EvaluatedConflict[] {
  const conflicts: EvaluatedConflict[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];

      for (const rule of INTERACTION_RULES) {
        const forward = a.tags.includes(rule.tagA) && b.tags.includes(rule.tagB);
        const reverse = a.tags.includes(rule.tagB) && b.tags.includes(rule.tagA);
        if (!forward && !reverse) continue;

        const pairKey = `${rule.id}::${[a.id, b.id].sort().join('+')}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);

        const gap = circularHourGap(a.hour, b.hour);
        const isOverlap = rule.minGapHours >= 24 ? true : gap < rule.minGapHours;

        const genCategoryKey = a.categoryKey || b.categoryKey;
        const catBundle = genCategoryKey ? bundle?.categories[genCategoryKey] : undefined;

        conflicts.push({
          rule,
          itemAId: a.id,
          itemAName: a.label,
          itemAKind: a.kind,
          itemBId: b.id,
          itemBName: b.label,
          itemBKind: b.kind,
          currentGapHours: Number(gap.toFixed(1)),
          isTimeOverlap: isOverlap,
          genRankCategoryKey: genCategoryKey,
          genRankSilencePct: catBundle?.auditStats.silenceRatePct,
        });
      }
    }
  }

  conflicts.sort((x, y) => {
    const sevDiff = SEVERITY_RANK[y.rule.severity] - SEVERITY_RANK[x.rule.severity];
    if (sevDiff !== 0) return sevDiff;
    if (x.isTimeOverlap !== y.isTimeOverlap) return x.isTimeOverlap ? -1 : 1;
    return x.currentGapHours - y.currentGapHours;
  });

  return conflicts;
}

export function computeActiveDoseSummary(entries: ClockEntry[]): ActiveDoseSummary {
  let acetaminophenMg = 0;
  let caffeineMg = 0;
  let nsaidCount = 0;
  let bleedingRiskCount = 0;
  let hasAlcohol = false;

  const bleedTags: IngredientTag[] = ['warfarin', 'antithrombotic', 'antiplatelet', 'nsaid', 'omega3', 'red_ginseng'];

  for (const e of entries) {
    acetaminophenMg += e.acetaminophenMg;
    caffeineMg += e.caffeineMg;
    nsaidCount += e.nsaidCount;
    if (e.tags.some((t) => bleedTags.includes(t))) bleedingRiskCount += 1;
    if (e.tags.includes('alcohol') || e.tags.includes('hangover_aid')) hasAlcohol = true;
  }

  return {
    acetaminophenMg,
    acetaminophenLimitMg: hasAlcohol ? 2000 : 4000,
    caffeineMg,
    caffeineLimitMg: 400,
    nsaidCount,
    bleedingRiskCount,
    hasAlcohol,
  };
}

/**
 * 24시간 충돌 자동 해소 스케줄러
 * 처방약 시간은 최대한 유지하면서, 간격 조정이 가능한 제품(SPACING)을
 * 식사·기상·취침 리듬 안에서 충돌이 없는 가장 가까운 슬롯으로 자동 재배치합니다.
 */
export function autoSpaceSchedule(
  entries: ClockEntry[],
  rhythm: DailyRhythm,
  bundle?: WithPillDataBundle
): { entries: ClockEntry[]; shiftedCount: number; unresolvedDangerCount: number } {
  const candidateHours = [
    rhythm.wakeHour,
    rhythm.breakfastHour,
    rhythm.breakfastHour + 0.5,
    rhythm.breakfastHour + 2,
    rhythm.lunchHour,
    rhythm.lunchHour + 0.5,
    rhythm.lunchHour + 2,
    rhythm.lunchHour + 3.5,
    rhythm.dinnerHour,
    rhythm.dinnerHour + 0.5,
    rhythm.dinnerHour + 2,
    Math.max(0, rhythm.sleepHour - 1),
  ]
    .map((h) => ((Math.round(h * 2) / 2) % 24 + 24) % 24)
    .filter((h, i, arr) => arr.indexOf(h) === i)
    .sort((a, b) => a - b);

  const cloned = entries.map((e) => ({ ...e, shifted: false, shiftNote: undefined as string | undefined }));

  // Move GenRank items first (keep Rx anchor times stable whenever possible)
  const movableIndices = cloned
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => e.kind === 'genrank')
    .map(({ idx }) => idx);

  let shiftedCount = 0;

  for (const idx of movableIndices) {
    const currentConflicts = evaluateConflicts(cloned, bundle).filter(
      (c) =>
        (c.itemAId === cloned[idx].id || c.itemBId === cloned[idx].id) &&
        c.rule.minGapHours < 24 &&
        c.isTimeOverlap
    );

    if (currentConflicts.length === 0) continue;

    let bestHour = cloned[idx].hour;
    let bestScore = currentConflicts.length * 100;

    for (const cand of candidateHours) {
      const trial = cloned.map((item, i) => (i === idx ? { ...item, hour: cand } : item));
      const trialConflicts = evaluateConflicts(trial, bundle).filter(
        (c) =>
          (c.itemAId === cloned[idx].id || c.itemBId === cloned[idx].id) &&
          c.rule.minGapHours < 24 &&
          c.isTimeOverlap
      );
      const distPenalty = circularHourGap(cand, cloned[idx].originalHour) * 0.5;
      const score = trialConflicts.length * 100 + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestHour = cand;
      }
    }

    if (Math.abs(bestHour - cloned[idx].hour) >= 0.25) {
      const reasonRule = currentConflicts[0]?.rule;
      cloned[idx].hour = bestHour;
      cloned[idx].shifted = true;
      cloned[idx].shiftNote = reasonRule
        ? `${reasonRule.minGapHours}시간 간격 확보 (${formatHour(cloned[idx].originalHour)} → ${formatHour(bestHour)})`
        : `${formatHour(cloned[idx].originalHour)} → ${formatHour(bestHour)} 이동`;
      shiftedCount += 1;
    }
  }

  const finalConflicts = evaluateConflicts(cloned, bundle);
  const unresolvedDangerCount = finalConflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;

  return { entries: cloned, shiftedCount, unresolvedDangerCount };
}

/**
 * RFC 5545 .ics 매일 복약 알림 캘린더 파일 생성기
 */
export function generateDailyPillIcs(
  entries: ClockEntry[],
  conflicts: EvaluatedConflict[],
  weekStart: string
): string {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateStr = `${y}${m}${d}`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WithPill//GachiSamkimyeon 24h Pill Clock//KO',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:같이 삼키면 복약 시간표',
    'X-WR-TIMEZONE:Asia/Seoul',
  ];

  // Group entries by scheduled time slot
  const byTime = new Map<string, ClockEntry[]>();
  for (const e of entries) {
    const key = formatHour(e.hour);
    const list = byTime.get(key) || [];
    list.push(e);
    byTime.set(key, list);
  }

  let idx = 0;
  for (const [timeLabel, group] of Array.from(byTime.entries()).sort()) {
    const [hh, mm] = timeLabel.split(':');
    const startDt = `${dateStr}T${hh}${mm}00`;
    const endHour = (Number(hh) * 60 + Number(mm) + 15) % 1440;
    const endHh = String(Math.floor(endHour / 60)).padStart(2, '0');
    const endMm = String(endHour % 60).padStart(2, '0');
    const endDt = `${dateStr}T${endHh}${endMm}00`;

    const names = group.map((g) => g.shortLabel).join(' + ');
    const relatedNotes = group
      .filter((g) => g.shiftNote)
      .map((g) => `${g.shortLabel}: ${g.shiftNote}`)
      .join('\\n');

    const dangerNotes = conflicts
      .filter((c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE')
      .map((c) => `[주의] ${c.rule.title}`)
      .slice(0, 3)
      .join('\\n');

    const desc = [
      `[같이 삼키면 복약 알림] ${names}`,
      relatedNotes,
      dangerNotes,
      `기준 데이터: GenRank.com (${weekStart} 회차) · 식약처 DUR/약학정보원 참고용`,
      `※ 본 알림은 참고용이며 복약 변경 전 반드시 의사·약사와 상담하세요.`,
    ]
      .filter(Boolean)
      .join('\\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:withpill-${dateStr}-${idx++}@withpill.cloud.run`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Seoul:${startDt}`,
      `DTEND;TZID=Asia/Seoul:${endDt}`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:[복약] ${names}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT5M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${names} 복용 5분 전`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * 약사·부모님께 바로 전달할 수 있는 플레인 텍스트 복약 안전 요약서
 */
export function buildPharmacistShareText(
  entries: ClockEntry[],
  conflicts: EvaluatedConflict[],
  dose: ActiveDoseSummary,
  weekStart: string
): string {
  const rxList = entries.filter((e) => e.kind === 'rx').map((e) => `${formatHour(e.hour)} ${e.label}`);
  const genList = entries
    .filter((e) => e.kind === 'genrank')
    .map((e) => `${formatHour(e.hour)} ${e.label}${e.rank ? ` (GenRank #${e.rank})` : ''}`);

  const lines = [
    '[같이 삼키면 · 복약 충돌 점검표]',
    `데이터 기준: GenRank.com ${weekStart} 회차 · 식약처 DUR/약학정보원 기준`,
    '',
    `■ 복용 중인 처방약 (${rxList.length})`,
    ...(rxList.length ? rxList.map((s) => `  - ${s}`) : ['  - 없음']),
    '',
    `■ 함께 챙기는 약·영양제·음료 (${genList.length})`,
    ...(genList.length ? genList.map((s) => `  - ${s}`) : ['  - 없음']),
    '',
    `■ 주요 성분 1회 기준 누적`,
    `  - 아세트아미노펜: ${dose.acetaminophenMg}mg (권장 일일 한도 ${dose.acetaminophenLimitMg}mg)`,
    `  - 카페인: ${dose.caffeineMg}mg (성인 일일 권고 ${dose.caffeineLimitMg}mg)`,
    '',
    `■ 확인된 충돌·간격 주의 (${conflicts.length}건)`,
    ...(conflicts.length
      ? conflicts.map(
          (c, i) =>
            `  ${i + 1}. [${c.rule.severity === 'DANGER' ? '병용금기' : c.rule.severity === 'DUPLICATE' ? '성분중복' : c.rule.severity === 'SPACING' ? `${c.rule.minGapHours}시간 간격` : '복용관찰'}] ${c.itemAName} + ${c.itemBName}\n     → ${c.rule.patientAction}\n     → 약사 확인 질문: "${c.rule.pharmacistQuestion}"`
        )
      : ['  - 주요 충돌이 감지되지 않았습니다.']),
    '',
    '※ 본 점검표는 식약처 DUR 및 약학정보원 공개 기준을 바탕으로 한 참고 자료이며, 의학적 진단을 대신하지 않습니다. 복약 변경 전 반드시 의사·약사와 상담하세요.',
  ];

  return lines.join('\n');
}
