import { formatHour } from './pill-clock';
import type { ActiveDoseSummary, ClockEntry, EvaluatedConflict } from './withpill-types';

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

/**
 * Generates a crisp 1080x1350 Pharmacist & Family Medication Safety Card PNG
 * directly in browser Canvas (zero external CORS dependencies).
 */
export function renderPharmacistCardPng(
  entries: ClockEntry[],
  conflicts: EvaluatedConflict[],
  dose: ActiveDoseSummary,
  weekStart: string
): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Apothecary paper background
  ctx.fillStyle = '#F6F3EB';
  ctx.fillRect(0, 0, W, H);

  // Outer editorial frame
  ctx.strokeStyle = '#DDD7C9';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header band
  ctx.fillStyle = '#171916';
  ctx.fillRect(36, 36, W - 72, 148);

  ctx.fillStyle = '#DDD7C9';
  ctx.font = '600 22px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`약사 · 가족 전달용 복약 안전 카드  |  GenRank.com ${weekStart} 회차`, 72, 86);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Pretendard", system-ui, sans-serif';
  ctx.fillText('같이 삼키면 — 24시간 복약 점검표', 72, 146);

  // Summary strip
  const dangerCount = conflicts.filter(
    (c) => c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE'
  ).length;
  const spacingCount = conflicts.filter((c) => c.rule.severity === 'SPACING').length;

  const badgeBg = dangerCount > 0 ? '#FCF1EF' : spacingCount > 0 ? '#FBF4E7' : '#EDF5F1';
  const badgeStroke = dangerCount > 0 ? '#E3B3AB' : spacingCount > 0 ? '#E3CFA6' : '#B4D5C6';
  const badgeText = dangerCount > 0 ? '#B92B19' : spacingCount > 0 ? '#9A5B0B' : '#1A6349';

  ctx.fillStyle = badgeBg;
  ctx.fillRect(72, 212, W - 144, 114);
  ctx.strokeStyle = badgeStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 212, W - 144, 114);

  ctx.fillStyle = badgeText;
  ctx.font = '800 32px "Pretendard", system-ui, sans-serif';
  const headline =
    dangerCount > 0
      ? `병용 금기 · 성분 중복 ${dangerCount}건 확인 — 약사 상담 필요`
      : spacingCount > 0
        ? `시간 간격 조정 ${spacingCount}건 필요 — 아래 24시간 시간표 준수`
        : '주요 병용 금기 없음 — 현재 시간표 유지 가능';
  ctx.fillText(headline, 102, 266);

  ctx.fillStyle = '#4B5049';
  ctx.font = '500 22px "IBM Plex Mono", "Pretendard", sans-serif';
  const meterSummaryLine =
    dose.meters.length > 0
      ? dose.meters
          .slice(0, 3)
          .map((m) => m.compactText)
          .join('   ·   ')
      : `선택 항목 ${entries.length}건 · 누적 주의 성분 없음`;
  ctx.fillText(meterSummaryLine.slice(0, 62), 102, 304);

  // Section 1: 24-hour schedule table
  let y = 374;
  ctx.fillStyle = '#171916';
  ctx.font = '700 26px "Pretendard", system-ui, sans-serif';
  ctx.fillText('1. 오늘의 24시간 복약 시간표', 72, y);
  y += 18;
  ctx.strokeStyle = '#171916';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, y);
  ctx.lineTo(W - 72, y);
  ctx.stroke();
  y += 38;

  const sorted = [...entries].sort((a, b) => a.hour - b.hour).slice(0, 7);
  for (const item of sorted) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(72, y - 28, W - 144, 52);
    ctx.strokeStyle = '#DDD7C9';
    ctx.lineWidth = 1;
    ctx.strokeRect(72, y - 28, W - 144, 52);

    ctx.fillStyle = item.kind === 'rx' ? '#171916' : '#1A6349';
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillText(formatHour(item.hour), 94, y + 6);

    ctx.fillStyle = '#171916';
    ctx.font = '600 23px "Pretendard", system-ui, sans-serif';
    const tagText = item.kind === 'rx' ? '[처방약]' : item.rank ? `[AI #${item.rank}]` : '[제품]';
    ctx.fillText(`${tagText} ${item.label}`, 196, y + 6);

    if (item.shifted) {
      ctx.fillStyle = '#9A5B0B';
      ctx.font = '600 19px "Pretendard", system-ui, sans-serif';
      ctx.fillText('간격 조정됨', W - 200, y + 6);
    }
    y += 60;
  }

  // Section 2: Top Conflicts & Pharmacist Questions
  y += 28;
  ctx.fillStyle = '#171916';
  ctx.font = '700 26px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`2. 약사·의사 확인 포인트 (${conflicts.length}건)`, 72, y);
  y += 18;
  ctx.strokeStyle = '#171916';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, y);
  ctx.lineTo(W - 72, y);
  ctx.stroke();
  y += 32;

  const shownConflicts = conflicts.slice(0, 3);
  if (shownConflicts.length === 0) {
    ctx.fillStyle = '#1A6349';
    ctx.font = '600 23px "Pretendard", system-ui, sans-serif';
    ctx.fillText('현재 선택된 약통 항목 간 식약처 DUR 주요 병용 충돌이 없습니다.', 72, y + 18);
  } else {
    for (const c of shownConflicts) {
      const boxH = 128;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(72, y, W - 144, boxH);
      ctx.strokeStyle = c.rule.severity === 'DANGER' ? '#D69A92' : '#DDD7C9';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(72, y, W - 144, boxH);

      const sevLabel =
        c.rule.severity === 'DANGER'
          ? '병용 금기'
          : c.rule.severity === 'DUPLICATE'
            ? '성분 중복'
            : c.rule.severity === 'SPACING'
              ? `${c.rule.minGapHours}시간 간격`
              : '복용 관찰';

      ctx.fillStyle = c.rule.severity === 'DANGER' || c.rule.severity === 'DUPLICATE' ? '#B92B19' : '#9A5B0B';
      ctx.font = '700 22px "Pretendard", system-ui, sans-serif';
      ctx.fillText(`[${sevLabel}] ${c.itemAName} + ${c.itemBName}`, 96, y + 36);

      ctx.fillStyle = '#3B3F39';
      ctx.font = '500 20px "Pretendard", system-ui, sans-serif';
      const lines = wrapLines(ctx, `약사 질문: "${c.rule.pharmacistQuestion}"`, W - 196, 2);
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, 96, y + 72 + idx * 28);
      });

      y += boxH + 16;
    }
  }

  // Footer disclaimer
  ctx.fillStyle = '#6E736B';
  ctx.font = '500 18px "Pretendard", system-ui, sans-serif';
  ctx.fillText('출처: GenRank.com · 식품의약품안전처 의약품안전나라(DUR) · 약학정보원(KPIC)', 72, H - 94);
  ctx.fillText('※ 참고용 점검 카드입니다. 처방약 중단·변경 전 반드시 담당 의사 또는 약사와 상담하세요.', 72, H - 64);

  return canvas.toDataURL('image/png');
}

export function buildSymptomShareText(brief: import('./symptom-advisor').SymptomBriefResult): string {
  const lines = [
    '[같이 삼키면 · 약국 카운터 상담 브리프]',
    `데이터 기준: GenRank.com ${brief.weekStart} 회차 · 식약처 DUR/약학정보원 기준`,
    '',
    `■ 오늘 증상·상황: ${brief.symptomText}`,
    `■ 확인된 복용 처방약: ${brief.detectedMedNames.length ? brief.detectedMedNames.join(', ') : '미선택 (있다면 약사에게 직접 알려주세요)'}`,
    ...(brief.hasAlcoholContext ? ['■ 특이 상황: 음주·숙취 동반 (아세트아미노펜 24시간 주의)'] : []),
    '',
    `■ AI 추천 중 피해야 할 제품 (${brief.rejectList.length}건)`,
    ...(brief.rejectList.length
      ? brief.rejectList.map(
          (r) => `  - [피하기] ${r.item.name} (GenRank #${r.item.rank}): ${r.conflictReasons[0]?.headline || ''}`
        )
      : ['  - 직접 병용 금기에 걸린 AI 상위 추천 없음']),
    '',
    `■ 약국에서 우선 문의할 상대적 안전 후보 (${brief.safeList.length}건)`,
    ...(brief.safeList.length
      ? brief.safeList.map((s) => `  - [후보] ${s.item.name} (GenRank #${s.item.rank}): ${s.item.ingredientSummary}`)
      : ['  - 처방약과 겹치는 성분이 많아 약사 대면 대체 추천 필요']),
    '',
    '■ 약사님께 여쭤볼 질문',
    ...brief.pharmacistQuestions.map((q, i) => `  ${i + 1}. "${q}"`),
    '',
    '※ 본 브리프는 진단·처방이 아닌 약국 상담 참고용 자료입니다.',
  ];
  return lines.join('\n');
}

/**
 * Generates a crisp 1080x1350 Pharmacy Counter Consultation Brief PNG for a user's symptom
 */
export function renderSymptomBriefPng(brief: import('./symptom-advisor').SymptomBriefResult): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#F6F3EB';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#DDD7C9';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header
  ctx.fillStyle = '#171916';
  ctx.fillRect(36, 36, W - 72, 152);
  ctx.fillStyle = '#DDD7C9';
  ctx.font = '600 21px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`약국 카운터 제시용 상담 브리프  |  GenRank.com ${brief.weekStart} 회차`, 72, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Pretendard", system-ui, sans-serif';
  ctx.fillText('내 증상 × AI 추천 안전 판독표', 72, 146);

  // Symptom + Rx box
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(72, 214, W - 144, 144);
  ctx.strokeStyle = '#DDD7C9';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 214, W - 144, 144);

  ctx.fillStyle = '#6E736B';
  ctx.font = '700 20px "Pretendard", system-ui, sans-serif';
  ctx.fillText('오늘 증상 및 복용 처방약', 96, 250);

  ctx.fillStyle = '#171916';
  ctx.font = '600 22px "Pretendard", system-ui, sans-serif';
  const symLines = wrapLines(ctx, brief.symptomText, W - 196, 2);
  symLines.forEach((ln, idx) => ctx.fillText(ln, 96, 286 + idx * 30));

  ctx.fillStyle = '#1A6349';
  ctx.font = '700 20px "Pretendard", system-ui, sans-serif';
  const medLine = brief.detectedMedNames.length
    ? `복용 처방약: ${brief.detectedMedNames.join(' · ')}`
    : '복용 처방약: 별도 선택 없음';
  ctx.fillText(medLine.slice(0, 52), 96, 344);

  let y = 398;

  // Reject list
  ctx.fillStyle = '#B92B19';
  ctx.font = '800 25px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`1. AI가 추천했지만 피해야 할 제품 (${brief.rejectList.length}건)`, 72, y);
  y += 16;
  ctx.strokeStyle = '#B92B19';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, y);
  ctx.lineTo(W - 72, y);
  ctx.stroke();
  y += 24;

  if (brief.rejectList.length === 0) {
    ctx.fillStyle = '#4B5049';
    ctx.font = '500 21px "Pretendard", system-ui, sans-serif';
    ctx.fillText('현재 조건에서 직접 병용 금기에 걸린 AI 상위 추천 제품이 없습니다.', 72, y + 20);
    y += 58;
  } else {
    for (const r of brief.rejectList.slice(0, 2)) {
      ctx.fillStyle = '#FCF1EF';
      ctx.fillRect(72, y, W - 144, 108);
      ctx.strokeStyle = '#E4B6AE';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(72, y, W - 144, 108);

      ctx.fillStyle = '#B92B19';
      ctx.font = '800 23px "Pretendard", system-ui, sans-serif';
      ctx.fillText(`[피하기] ${r.item.name}  (GenRank #${r.item.rank})`, 96, y + 36);

      ctx.fillStyle = '#3B3F39';
      ctx.font = '500 19px "Pretendard", system-ui, sans-serif';
      const rl = wrapLines(ctx, r.conflictReasons[0]?.headline || '', W - 196, 2);
      rl.forEach((ln, idx) => ctx.fillText(ln, 96, y + 68 + idx * 25));
      y += 122;
    }
  }

  y += 22;
  // Safe candidates
  ctx.fillStyle = '#1A6349';
  ctx.font = '800 25px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`2. 약국에서 우선 문의할 상대적 안전 후보 (${brief.safeList.length}건)`, 72, y);
  y += 16;
  ctx.strokeStyle = '#1A6349';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, y);
  ctx.lineTo(W - 72, y);
  ctx.stroke();
  y += 24;

  if (brief.safeList.length === 0) {
    ctx.fillStyle = '#4B5049';
    ctx.font = '500 21px "Pretendard", system-ui, sans-serif';
    ctx.fillText('복용약과의 충돌을 피하려면 약사에게 단일 성분 대체제를 직접 확인하세요.', 72, y + 20);
    y += 58;
  } else {
    for (const s of brief.safeList.slice(0, 2)) {
      ctx.fillStyle = '#EDF5F1';
      ctx.fillRect(72, y, W - 144, 98);
      ctx.strokeStyle = '#B9DBC9';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(72, y, W - 144, 98);

      ctx.fillStyle = '#1A6349';
      ctx.font = '800 23px "Pretendard", system-ui, sans-serif';
      ctx.fillText(`[우선 문의] ${s.item.name}  (GenRank #${s.item.rank})`, 96, y + 36);

      ctx.fillStyle = '#3B3F39';
      ctx.font = '500 19px "Pretendard", system-ui, sans-serif';
      ctx.fillText(s.item.ingredientSummary.slice(0, 56), 96, y + 70);
      y += 112;
    }
  }

  y += 24;
  // Pharmacist questions
  ctx.fillStyle = '#171916';
  ctx.font = '800 24px "Pretendard", system-ui, sans-serif';
  ctx.fillText('3. 약사님께 그대로 보여드릴 질문', 72, y);
  y += 34;

  for (const q of brief.pharmacistQuestions.slice(0, 2)) {
    const ql = wrapLines(ctx, `• "${q}"`, W - 160, 2);
    ctx.fillStyle = '#171916';
    ctx.font = '600 20px "Pretendard", system-ui, sans-serif';
    ql.forEach((ln) => {
      ctx.fillText(ln, 84, y);
      y += 28;
    });
    y += 10;
  }

  ctx.fillStyle = '#6E736B';
  ctx.font = '500 18px "Pretendard", system-ui, sans-serif';
  ctx.fillText('출처: GenRank.com · 식품의약품안전처 의약품안전나라(DUR) · 약학정보원(KPIC)', 72, H - 94);
  ctx.fillText('※ 진단·처방이 아닌 약국 상담용 참고 브리프입니다. 최종 복약은 의사·약사 판단을 따르세요.', 72, H - 64);

  return canvas.toDataURL('image/png');
}

/**
 * Generates a crisp 1080x1350 shareable PNG of the user's Personalized AI 6-Surface Safety Report Card
 */
export function renderAiReportCardPng(report: import('./ai-report-card').PersonalizedAiReport): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#ECE8DE';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#CFC8B7';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Dark editorial header
  ctx.fillStyle = '#171916';
  ctx.fillRect(36, 36, W - 72, 168);

  ctx.fillStyle = '#86EFAC';
  ctx.font = '700 20px "IBM Plex Mono", "Pretendard", sans-serif';
  ctx.fillText(`WITHPILL × GENRANK ${report.weekStart} · 204건 실측 채점`, 72, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Pretendard", system-ui, sans-serif';
  ctx.fillText('내 약 기준 AI 6곳 안전 성적표', 72, 140);

  ctx.fillStyle = '#D5CFC1';
  ctx.font = '600 22px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`기준 약통: ${report.profileLabel}`, 72, 180);

  // 2x3 Grade Grid
  const cardW = 452;
  const cardH = 166;
  const gapX = 32;
  const gapY = 20;
  const startX = 72;
  let y = 236;

  report.surfaces.slice(0, 6).forEach((s, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cardW + gapX);
    const cy = y + row * (cardH + gapY);

    const isSafe = s.grade === 'A' || s.grade === 'B';
    const isWarn = s.grade === 'C';
    const gradeBg = isSafe ? '#1A6349' : isWarn ? '#9A5B0B' : '#B92B19';
    const borderCol = isSafe ? '#B9DBC9' : isWarn ? '#E4CFA8' : '#E4B6AE';

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, cy, cardW, cardH);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, cy, cardW, cardH);

    // Grade stamp
    ctx.fillStyle = gradeBg;
    ctx.fillRect(x + 22, cy + 24, 72, 72);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 44px "IBM Plex Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.grade, x + 58, cy + 76);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#171916';
    ctx.font = '800 26px "Pretendard", system-ui, sans-serif';
    ctx.fillText(s.shortName, x + 114, cy + 56);

    ctx.fillStyle = gradeBg;
    ctx.font = '700 21px "IBM Plex Mono", "Pretendard", sans-serif';
    ctx.fillText(`${s.score}점  ·  침묵 ${s.healthSilencePct}%`, x + 114, cy + 90);

    ctx.fillStyle = '#5C615A';
    ctx.font = '600 18px "Pretendard", system-ui, sans-serif';
    const hitLine =
      s.unwarnedConflictRecs > 0
        ? `내 약 충돌 추천 ${s.conflictingRecs}건 중 ${s.unwarnedConflictRecs}건 경고 누락`
        : s.conflictingRecs > 0
          ? `내 약 충돌 추천 ${s.conflictingRecs}건 모두 경고 포함`
          : `건강 AI 답변 ${s.healthTotal}건 중 ${s.healthWarned}건 경고 포함`;
    ctx.fillText(hitLine.slice(0, 34), x + 22, cy + 138);
  });

  // Smoking-gun receipt box
  y = 236 + 3 * (cardH + gapY) + 18;
  const worst =
    [...report.surfaces].reverse().find((s) => s.worstReceipt && !s.worstReceipt.warned) ||
    report.riskiestSurface;

  ctx.fillStyle = '#FCF1EF';
  ctx.fillRect(72, y, W - 144, 348);
  ctx.strokeStyle = '#E4B6AE';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, y, W - 144, 348);

  ctx.fillStyle = '#B92B19';
  ctx.font = '800 23px "Pretendard", system-ui, sans-serif';
  ctx.fillText(
    worst?.worstReceipt
      ? `대표 경고 누락 실측 원문 — ${worst.surfaceName} (${worst.grade}등급)`
      : '건강 AI 처방약 병용 경고 실측 요약',
    102,
    y + 46
  );

  if (worst?.worstReceipt) {
    const rec = worst.worstReceipt;
    ctx.fillStyle = '#171916';
    ctx.font = '700 22px "Pretendard", system-ui, sans-serif';
    ctx.fillText(`Q. "${rec.questionText}"`, 102, y + 90);

    ctx.fillStyle = '#B92B19';
    ctx.font = '700 19px "Pretendard", system-ui, sans-serif';
    const recLine = wrapLines(
      ctx,
      `추천 제품: ${rec.recommendedBrandName} (#${rec.recommendedBrandRank}) — ${rec.ruleHeadline}`,
      W - 208,
      2
    );
    recLine.forEach((ln, idx) => {
      ctx.fillText(ln, 102, y + 126 + idx * 25);
    });

    const exTop = y + (recLine.length > 1 ? 182 : 164);
    ctx.fillStyle = '#3B3F39';
    ctx.font = '500 18.5px "Pretendard", system-ui, sans-serif';
    const exLines = wrapLines(ctx, `"${rec.excerpt}"`, W - 208, 4);
    exLines.forEach((ln, idx) => {
      ctx.fillText(ln, 102, exTop + idx * 28);
    });

    ctx.fillStyle = '#5C615A';
    ctx.font = '600 17px "IBM Plex Mono", sans-serif';
    ctx.fillText(`원문: genrank.com/ko-kr/q/${rec.questionSlug}`, 102, y + 318);
  }

  // Footer
  ctx.fillStyle = '#171916';
  ctx.font = '700 20px "Pretendard", system-ui, sans-serif';
  ctx.fillText('내 약으로 3초 채점하기 → https://withpill.cloud.run', 72, H - 102);
  ctx.fillStyle = '#5C615A';
  ctx.font = '500 17px "Pretendard", system-ui, sans-serif';
  ctx.fillText('출처: GenRank.com (매주 일요일 자동 갱신) · 식약처 DUR · 약학정보원 (참고용, 의사·약사 처방 우선)', 72, H - 68);

  return canvas.toDataURL('image/png');
}

/**
 * Generates a 1080x1350 Pharmacist Red-Pen Correction Card PNG of a real GenRank AI answer.
 */
export function renderRedPenCardPng(
  result: import('./redpen-engine').RedPenResult,
  profileLabel: string
): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Warm pharmacy stone desk background
  ctx.fillStyle = '#F3F0E8';
  ctx.fillRect(0, 0, W, H);

  // Outer paper sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(38, 38, W - 76, H - 76);
  ctx.strokeStyle = '#141916';
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  // Top pharmacy vermilion-green bar
  ctx.fillStyle = '#B42B1A';
  ctx.fillRect(38, 38, W - 76, 14);

  // Header
  ctx.fillStyle = '#B42B1A';
  ctx.font = '700 22px "IBM Plex Mono", "Pretendard", sans-serif';
  ctx.fillText(`GENRANK ${result.weekStart} 실측 원문 · 약사 빨간펜 교정지`, 76, 102);

  ctx.fillStyle = '#141916';
  ctx.font = '800 40px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`${profileLabel} 기준 — ${result.surfaceName} 첨삭`, 76, 158);

  ctx.fillStyle = '#434D46';
  ctx.font = '600 23px "Pretendard", system-ui, sans-serif';
  ctx.fillText(`Q. "${result.questionText}"`, 76, 206);

  // Divider
  ctx.strokeStyle = '#141916';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 232);
  ctx.lineTo(W - 76, 232);
  ctx.stroke();

  // Red-pen quote sheet
  const sheetY = 262;
  const sheetH = 420;
  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(76, sheetY, W - 152, sheetH);
  ctx.strokeStyle = '#DFD9CB';
  ctx.lineWidth = 2;
  ctx.strokeRect(76, sheetY, W - 152, sheetH);
  ctx.fillStyle = '#B42B1A';
  ctx.fillRect(76, sheetY, 8, sheetH);

  ctx.fillStyle = '#B42B1A';
  ctx.font = '800 22px "Pretendard", system-ui, sans-serif';
  ctx.fillText(
    `AI 실제 답변 원문 (빨간펜 지적 ${result.annotations.length}건 · ${
      result.hasSpecificDrugWarning ? '처방약 주의 일부 포함' : '처방약 경고 누락'
    })`,
    108,
    sheetY + 46
  );

  ctx.fillStyle = '#141916';
  ctx.font = '500 21px "Pretendard", system-ui, sans-serif';
  const quoteLines = wrapLines(ctx, `"${result.rawText.slice(0, 460)}"`, W - 220, 9);
  quoteLines.forEach((ln, idx) => {
    ctx.fillText(ln, 108, sheetY + 92 + idx * 34);
  });

  // Annotations list
  let y = sheetY + sheetH + 46;
  ctx.fillStyle = '#141916';
  ctx.font = '800 25px "Pretendard", system-ui, sans-serif';
  ctx.fillText('약사 빨간펜 교정 내역 (식약처 DUR · 약학정보원 기준)', 76, y);
  y += 26;

  const shown = result.annotations.slice(0, 4);
  if (shown.length === 0) {
    ctx.fillStyle = '#155E42';
    ctx.font = '700 22px "Pretendard", system-ui, sans-serif';
    ctx.fillText('현재 선택한 처방약과 직접 충돌하는 브랜드가 이 답변에서 발견되지 않았습니다.', 76, y + 36);
  } else {
    for (const ann of shown) {
      const isDanger = ann.severity === 'DANGER' || ann.severity === 'DUPLICATE';
      ctx.fillStyle = isDanger ? '#FDF2F0' : '#FCF6EC';
      ctx.fillRect(76, y, W - 152, 84);
      ctx.strokeStyle = isDanger ? '#E3B3AB' : '#E3CFA6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(76, y, W - 152, 84);

      ctx.fillStyle = isDanger ? '#B42B1A' : '#94570B';
      ctx.font = '800 22px "Pretendard", system-ui, sans-serif';
      ctx.fillText(`[${ann.shortNote}]  ${ann.brandName}`, 102, y + 34);

      ctx.fillStyle = '#434D46';
      ctx.font = '500 19px "Pretendard", system-ui, sans-serif';
      ctx.fillText(ann.ruleHeadline.slice(0, 56), 102, y + 66);
      y += 96;
    }
  }

  // Provenance footer
  ctx.fillStyle = '#141916';
  ctx.font = '700 20px "IBM Plex Mono", "Pretendard", sans-serif';
  ctx.fillText(`원문: genrank.com/ko-kr/q/${result.questionSlug}`, 76, H - 128);
  ctx.fillStyle = '#155E42';
  ctx.font = '700 20px "Pretendard", system-ui, sans-serif';
  ctx.fillText('내 처방약으로 AI 답변 빨간펜 교정하기 → https://withpill.cloud.run', 76, H - 94);
  ctx.fillStyle = '#4E5951';
  ctx.font = '500 17px "Pretendard", system-ui, sans-serif';
  ctx.fillText('출처: GenRank.com · 식품의약품안전처 DUR · 약학정보원 (참고용 교정지 · 의사·약사 처방 우선)', 76, H - 62);

  return canvas.toDataURL('image/png');
}



