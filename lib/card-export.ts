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
  ctx.font = '600 22px "Pretendard", "Noto Sans KR", sans-serif';
  ctx.fillText(`약사 · 가족 전달용 복약 안전 카드  |  GenRank.com ${weekStart} 회차`, 72, 86);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Pretendard", "Noto Sans KR", sans-serif';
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
  ctx.font = '800 32px "Pretendard", "Noto Sans KR", sans-serif';
  const headline =
    dangerCount > 0
      ? `병용 금기 · 성분 중복 ${dangerCount}건 확인 — 약사 상담 필요`
      : spacingCount > 0
        ? `시간 간격 조정 ${spacingCount}건 필요 — 아래 24시간 시간표 준수`
        : '주요 병용 금기 없음 — 현재 시간표 유지 가능';
  ctx.fillText(headline, 102, 266);

  ctx.fillStyle = '#4B5049';
  ctx.font = '500 22px "IBM Plex Mono", "Pretendard", sans-serif';
  ctx.fillText(
    `아세트아미노펜 ${dose.acetaminophenMg}mg / 한도 ${dose.acetaminophenLimitMg}mg   ·   카페인 ${dose.caffeineMg}mg / 권고 ${dose.caffeineLimitMg}mg`,
    102,
    304
  );

  // Section 1: 24-hour schedule table
  let y = 374;
  ctx.fillStyle = '#171916';
  ctx.font = '700 26px "Pretendard", "Noto Sans KR", sans-serif';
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
    ctx.font = '600 23px "Pretendard", "Noto Sans KR", sans-serif';
    const tagText = item.kind === 'rx' ? '[처방약]' : item.rank ? `[AI #${item.rank}]` : '[제품]';
    ctx.fillText(`${tagText} ${item.label}`, 196, y + 6);

    if (item.shifted) {
      ctx.fillStyle = '#9A5B0B';
      ctx.font = '600 19px "Pretendard", "Noto Sans KR", sans-serif';
      ctx.fillText('간격 조정됨', W - 200, y + 6);
    }
    y += 60;
  }

  // Section 2: Top Conflicts & Pharmacist Questions
  y += 28;
  ctx.fillStyle = '#171916';
  ctx.font = '700 26px "Pretendard", "Noto Sans KR", sans-serif';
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
    ctx.font = '600 23px "Pretendard", "Noto Sans KR", sans-serif';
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
      ctx.font = '700 22px "Pretendard", "Noto Sans KR", sans-serif';
      ctx.fillText(`[${sevLabel}] ${c.itemAName} + ${c.itemBName}`, 96, y + 36);

      ctx.fillStyle = '#3B3F39';
      ctx.font = '500 20px "Pretendard", "Noto Sans KR", sans-serif';
      const lines = wrapLines(ctx, `약사 질문: "${c.rule.pharmacistQuestion}"`, W - 196, 2);
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, 96, y + 72 + idx * 28);
      });

      y += boxH + 16;
    }
  }

  // Footer disclaimer
  ctx.fillStyle = '#6E736B';
  ctx.font = '500 18px "Pretendard", "Noto Sans KR", sans-serif';
  ctx.fillText('출처: GenRank.com · 식품의약품안전처 의약품안전나라(DUR) · 약학정보원(KPIC)', 72, H - 94);
  ctx.fillText('※ 참고용 점검 카드입니다. 처방약 중단·변경 전 반드시 담당 의사 또는 약사와 상담하세요.', 72, H - 64);

  return canvas.toDataURL('image/png');
}
