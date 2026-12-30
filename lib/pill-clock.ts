import { INTERACTION_RULES, PRESCRIPTION_MEDS } from './dur-rules';
import type {
  ActiveDoseSummary,
  ActiveIngredientMeter,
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
  const mineralTags: IngredientTag[] = ['multivitamin_mineral', 'iron_high', 'dairy_calcium'];

  const apapSources: string[] = [];
  const cafSources: string[] = [];
  const nsaidSources: string[] = [];
  const decongestantSources: string[] = [];
  const antihistamineSources: string[] = [];
  const bleedSources: string[] = [];
  const mineralSources: string[] = [];
  const vitCSources: string[] = [];
  const omega3Sources: string[] = [];
  const ginsengSources: string[] = [];
  const probioticSources: string[] = [];
  const luteinSources: string[] = [];
  const alcoholSources: string[] = [];
  const teaTanninSources: string[] = [];
  const proteinSources: string[] = [];
  const rxClassMap = new Map<string, { label: string; sources: string[]; note?: string; tone: 'safe' | 'caution' | 'danger' }>();

  const hasTag = (tag: IngredientTag) => entries.some((e) => e.tags.includes(tag));
  const hasBp = hasTag('antihypertensive') || hasTag('ccb') || hasTag('arb_acei');
  const hasAntithrombotic = hasTag('warfarin') || hasTag('antithrombotic') || hasTag('antiplatelet');
  const hasThyroid = hasTag('levothyroxine');
  const hasAntibiotic = hasTag('antibiotic') || hasTag('antibiotic_chelate');
  const hasChelateAntibiotic = hasTag('antibiotic_chelate');
  const hasOsteoporosis = hasTag('bisphosphonate');
  const hasStatin = hasTag('statin');
  const hasMetformin = hasTag('metformin') || hasTag('antidiabetic');
  const hasCns = hasTag('cns_depressant');

  for (const e of entries) {
    const cleanName = e.shortLabel.replace(/…$/, '');
    if (e.acetaminophenMg > 0) {
      acetaminophenMg += e.acetaminophenMg;
      apapSources.push(`${cleanName} ${e.acetaminophenMg}mg`);
    }
    if (e.caffeineMg > 0) {
      caffeineMg += e.caffeineMg;
      cafSources.push(`${cleanName} ${e.caffeineMg}mg`);
    }
    if (e.nsaidCount > 0 || e.tags.includes('nsaid')) {
      nsaidCount += Math.max(1, e.nsaidCount);
      nsaidSources.push(cleanName);
    }
    if (e.tags.includes('decongestant')) decongestantSources.push(cleanName);
    if (e.tags.includes('antihistamine')) antihistamineSources.push(cleanName);
    if (e.tags.some((t) => bleedTags.includes(t))) {
      bleedingRiskCount += 1;
      bleedSources.push(cleanName);
    }
    if (e.tags.some((t) => mineralTags.includes(t))) mineralSources.push(cleanName);
    if (e.tags.includes('vitamin_c')) vitCSources.push(cleanName);
    if (e.tags.includes('omega3')) omega3Sources.push(cleanName);
    if (e.tags.includes('red_ginseng')) ginsengSources.push(cleanName);
    if (e.tags.includes('probiotics')) probioticSources.push(cleanName);
    if (e.tags.includes('lutein')) luteinSources.push(cleanName);
    if (e.tags.includes('alcohol') || e.tags.includes('hangover_aid')) {
      hasAlcohol = true;
      alcoholSources.push(cleanName);
    }
    if (e.tags.includes('tea_tannin')) teaTanninSources.push(cleanName);
    if (e.tags.includes('creatine_protein')) proteinSources.push(cleanName);

    if (e.kind === 'rx') {
      if (e.tags.includes('statin')) {
        const cur = rxClassMap.get('rx-statin') || { label: '스타틴 (고지혈증 처방 성분)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-statin', cur);
      } else if (e.tags.includes('antihypertensive')) {
        const cur = rxClassMap.get('rx-bp') || { label: '혈압 강하 성분 (처방약)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-bp', cur);
      } else if (e.tags.includes('levothyroxine')) {
        const cur = rxClassMap.get('rx-thyroid') || { label: '레보티록신 (갑상선호르몬)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-thyroid', cur);
      } else if (e.tags.includes('antibiotic')) {
        const cur = rxClassMap.get('rx-abx') || { label: '항생제 성분', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-abx', cur);
      } else if (e.tags.includes('antidiabetic')) {
        const cur = rxClassMap.get('rx-dm') || { label: '혈당 강하 성분 (메트포르민 등)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-dm', cur);
      } else if (e.tags.includes('ppi_acid')) {
        const cur = rxClassMap.get('rx-ppi') || { label: '위산 억제 성분 (PPI/P-CAB)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-ppi', cur);
      } else if (e.tags.includes('bisphosphonate')) {
        const cur = rxClassMap.get('rx-osteo') || { label: '비스포스포네이트 (골다공증약)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-osteo', cur);
      } else if (e.tags.includes('cns_depressant')) {
        const cur = rxClassMap.get('rx-cns') || { label: '중추신경 진정 성분 (수면·항불안)', sources: [], tone: 'safe' as const };
        cur.sources.push(cleanName);
        rxClassMap.set('rx-cns', cur);
      }
    }
  }

  const acetaminophenLimitMg = hasAlcohol ? 2000 : 4000;
  const caffeineLimitMg = 400;
  const meters: ActiveIngredientMeter[] = [];

  if (acetaminophenMg > 0) {
    const tone: ActiveIngredientMeter['tone'] =
      hasAlcohol || acetaminophenMg >= 800
        ? 'danger'
        : acetaminophenMg >= 600
          ? 'caution'
          : 'safe';
    meters.push({
      id: 'apap',
      label: '아세트아미노펜 합산',
      valueText: `${acetaminophenMg.toLocaleString()} / ${acetaminophenLimitMg.toLocaleString()}mg`,
      compactText: `아세트아미노펜 ${acetaminophenMg}mg`,
      ratioPct: Math.min(100, Math.round((acetaminophenMg / Math.max(1, acetaminophenLimitMg)) * 100)),
      tone,
      sources: apapSources,
      note: hasAlcohol
        ? '음주·숙취 동반으로 간독성 위험 상승 (당일 복용 금지)'
        : apapSources.length >= 2
          ? '복수 제품에 동일 성분 중복 포함'
          : undefined,
    });
  }

  if (caffeineMg > 0) {
    const tone: ActiveIngredientMeter['tone'] =
      caffeineMg >= 300 ? 'danger' : caffeineMg >= 180 ? 'caution' : 'safe';
    meters.push({
      id: 'caffeine',
      label: '카페인 합산',
      valueText: `${caffeineMg.toLocaleString()} / ${caffeineLimitMg}mg`,
      compactText: `카페인 ${caffeineMg}mg`,
      ratioPct: Math.min(100, Math.round((caffeineMg / caffeineLimitMg) * 100)),
      tone,
      sources: cafSources,
      note: caffeineMg >= 300 ? '성인 일일 권고량(400mg) 근접' : undefined,
    });
  }

  if (nsaidSources.length > 0) {
    const isDanger = nsaidSources.length >= 2 || hasAntithrombotic || hasTag('arb_acei');
    meters.push({
      id: 'nsaid',
      label: 'NSAIDs 소염진통제',
      valueText: `${nsaidSources.length}종 / 권장 1종`,
      compactText: `소염진통제 ${nsaidSources.length}종`,
      ratioPct: Math.min(100, nsaidSources.length * 50),
      tone: isDanger ? 'danger' : 'safe',
      sources: nsaidSources,
      note:
        nsaidSources.length >= 2
          ? '동일 계열 소염진통제 중복 — 위장 출혈·신장 부담 주의'
          : hasAntithrombotic
            ? '항응고제·아스피린과 병용 시 출혈 위험'
            : undefined,
    });
  }

  if (decongestantSources.length > 0) {
    const isDanger = hasBp || decongestantSources.length >= 2;
    meters.push({
      id: 'decongestant',
      label: '혈관수축·코막힘 성분 (에페드린계)',
      valueText: `${decongestantSources.length}종 포함`,
      compactText: `코막힘 성분 ${decongestantSources.length}종`,
      ratioPct: Math.min(100, decongestantSources.length * 55),
      tone: isDanger ? 'danger' : 'caution',
      sources: decongestantSources,
      note: hasBp ? '혈압약 복용 중 혈압 상승·약효 저하 주의' : undefined,
    });
  }

  if (antihistamineSources.length > 0) {
    const isDanger = antihistamineSources.length >= 2 || hasCns || hasAlcohol;
    meters.push({
      id: 'antihistamine',
      label: '항히스타민 (졸음 유발 성분)',
      valueText: `${antihistamineSources.length}종 / 권장 1종`,
      compactText: `항히스타민 ${antihistamineSources.length}종`,
      ratioPct: Math.min(100, antihistamineSources.length * 50),
      tone: isDanger ? 'danger' : 'safe',
      sources: antihistamineSources,
      note: antihistamineSources.length >= 2 ? '항히스타민 중복 — 과도한 졸음·구강건조 주의' : undefined,
    });
  }

  if (bleedSources.length >= 2) {
    meters.push({
      id: 'bleeding',
      label: '출혈·항혈전 관여 성분 합산',
      valueText: `${bleedSources.length}종 중복`,
      compactText: `출혈 관여 ${bleedSources.length}종`,
      ratioPct: Math.min(100, bleedSources.length * 40),
      tone: hasAntithrombotic ? 'danger' : 'caution',
      sources: bleedSources,
      note: hasAntithrombotic ? '혈전약과 겹쳐 멍·출혈 위험 증가 — 의사 확인 필요' : '복수 제품이 혈액 응고에 영향',
    });
  }

  if (alcoholSources.length > 0) {
    const isDanger = acetaminophenMg > 0 || hasStatin || hasMetformin || hasCns;
    meters.push({
      id: 'alcohol',
      label: '알코올 · 음주 노출',
      valueText: `${alcoholSources.length}종 선택`,
      compactText: `음주 관련 ${alcoholSources.length}종`,
      ratioPct: Math.min(100, 60 + alcoholSources.length * 20),
      tone: isDanger ? 'danger' : 'caution',
      sources: alcoholSources,
      note:
        acetaminophenMg > 0
          ? '아세트아미노펜 동시 복용 금지 (급성 간독성)'
          : hasStatin
            ? '스타틴(고지혈증약) 복용 중 음주 시 간효소 상승 주의'
            : hasMetformin
              ? '메트포르민(당뇨약) 복용 중 음주 시 유산산증·저혈당 주의'
              : undefined,
    });
  }

  if (mineralSources.length > 0) {
    const needsGap = hasThyroid || hasChelateAntibiotic || hasOsteoporosis;
    meters.push({
      id: 'mineral',
      label: '미네랄 합산 (칼슘·철분·마그네슘·아연)',
      valueText: `${mineralSources.length}종 포함`,
      compactText: `미네랄 ${mineralSources.length}종`,
      ratioPct: Math.min(100, mineralSources.length * 40),
      tone: needsGap || mineralSources.length >= 2 ? 'caution' : 'safe',
      sources: mineralSources,
      note: needsGap ? '갑상선약·항생제·골다공증약 흡수 방해 — 2~4시간 띄우기' : undefined,
    });
  }

  if (vitCSources.length > 0) {
    const estMg = vitCSources.length * 1000;
    meters.push({
      id: 'vitc',
      label: '비타민C 추정 합산',
      valueText: `~${estMg.toLocaleString()} / 2,000mg`,
      compactText: `비타민C ~${estMg.toLocaleString()}mg`,
      ratioPct: Math.min(100, Math.round((estMg / 2000) * 100)),
      tone: estMg > 2000 ? 'caution' : 'safe',
      sources: vitCSources,
      note: estMg > 2000 ? '성인 일일 상한섭취량(2,000mg) 초과 주의' : undefined,
    });
  }

  if (omega3Sources.length > 0 && bleedSources.length < 2) {
    const estMg = omega3Sources.length * 1000;
    meters.push({
      id: 'omega3',
      label: '오메가3 (EPA·DHA) 추정',
      valueText: `~${estMg.toLocaleString()} / 3,000mg`,
      compactText: `오메가3 ~${estMg.toLocaleString()}mg`,
      ratioPct: Math.min(100, Math.round((estMg / 3000) * 100)),
      tone: 'safe',
      sources: omega3Sources,
    });
  }

  if (ginsengSources.length > 0 && bleedSources.length < 2) {
    meters.push({
      id: 'ginseng',
      label: '홍삼 (진세노사이드)',
      valueText: `${ginsengSources.length}종 포함`,
      compactText: `홍삼 ${ginsengSources.length}종`,
      ratioPct: Math.min(100, ginsengSources.length * 50),
      tone: hasMetformin ? 'caution' : 'safe',
      sources: ginsengSources,
      note: hasMetformin ? '당뇨약 병용 시 혈당 변동 관찰 필요' : undefined,
    });
  }

  if (probioticSources.length > 0) {
    meters.push({
      id: 'probiotics',
      label: '유산균 (프로바이오틱스)',
      valueText: `${probioticSources.length}종 포함`,
      compactText: `유산균 ${probioticSources.length}종`,
      ratioPct: Math.min(100, probioticSources.length * 50),
      tone: hasAntibiotic ? 'caution' : 'safe',
      sources: probioticSources,
      note: hasAntibiotic ? '항생제와 최소 2시간 간격 유지 필요' : undefined,
    });
  }

  if (luteinSources.length > 0) {
    const estMg = luteinSources.length * 20;
    meters.push({
      id: 'lutein',
      label: '루테인·지아잔틴 추정',
      valueText: `~${estMg} / 20mg`,
      compactText: `루테인 ~${estMg}mg`,
      ratioPct: Math.min(100, Math.round((estMg / 20) * 100)),
      tone: luteinSources.length >= 2 ? 'caution' : 'safe',
      sources: luteinSources,
      note: luteinSources.length >= 2 ? '일일 권장량(20mg) 중복 섭취 주의' : undefined,
    });
  }

  if (teaTanninSources.length > 0) {
    const ironPresent = hasTag('iron_high');
    meters.push({
      id: 'tannin',
      label: '차 타닌 성분',
      valueText: `${teaTanninSources.length}종 포함`,
      compactText: `타닌 ${teaTanninSources.length}종`,
      ratioPct: 45,
      tone: ironPresent ? 'caution' : 'safe',
      sources: teaTanninSources,
      note: ironPresent ? '철분제 흡수 방해 — 2시간 간격 필요' : undefined,
    });
  }

  if (proteinSources.length > 0) {
    meters.push({
      id: 'protein',
      label: '단백질 · 크레아틴 보충제',
      valueText: `${proteinSources.length}종 포함`,
      compactText: `단백질·보충제 ${proteinSources.length}종`,
      ratioPct: Math.min(100, proteinSources.length * 45),
      tone: 'safe',
      sources: proteinSources,
    });
  }

  // Add active Rx class indicators when relevant or when no OTC meter explains the selected Rx
  for (const [key, rxInfo] of rxClassMap.entries()) {
    let tone = rxInfo.tone;
    let note = rxInfo.note;
    if (key === 'rx-statin' && hasAlcohol) {
      tone = 'caution';
      note = '음주와 병용 시 간효소 상승·근육통 주의';
    } else if (key === 'rx-bp' && (decongestantSources.length > 0 || nsaidSources.length > 0)) {
      tone = 'danger';
      note = '코막힘 성분·소염진통제와 병용 시 혈압 상승 주의';
    } else if (key === 'rx-thyroid' && (mineralSources.length > 0 || caffeineMg > 0)) {
      tone = 'caution';
      note = '커피·미네랄과 동시 복용 시 흡수율 저하';
    } else if (key === 'rx-abx' && (probioticSources.length > 0 || mineralSources.length > 0)) {
      tone = 'caution';
      note = '유산균·미네랄과 2~4시간 간격 유지 필요';
    }
    meters.push({
      id: key,
      label: rxInfo.label,
      valueText: `${rxInfo.sources.length}종 처방`,
      compactText: rxInfo.sources[0] || rxInfo.label,
      ratioPct: tone === 'danger' ? 85 : tone === 'caution' ? 60 : 35,
      tone,
      sources: rxInfo.sources,
      note,
    });
  }

  // Sort by severity (danger -> caution -> safe)
  const toneOrder = { danger: 3, caution: 2, safe: 1 };
  meters.sort((a, b) => toneOrder[b.tone] - toneOrder[a.tone]);

  return {
    acetaminophenMg,
    acetaminophenLimitMg,
    caffeineMg,
    caffeineLimitMg,
    nsaidCount,
    bleedingRiskCount,
    hasAlcohol,
    meters,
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
    `■ 선택 약품 주요 성분 합산`,
    ...(dose.meters.length
      ? dose.meters.map((m) => `  - ${m.label}: ${m.valueText} (${m.sources.join(', ')})`)
      : ['  - 누적 주의 성분 없음']),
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
