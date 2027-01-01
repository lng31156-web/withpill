import { INTERACTION_RULES, PRESCRIPTION_MEDS } from './dur-rules';
import { classifyGenRankProduct } from './ingredient-classifier';
import type {
  CompactAuditQuestion,
  GenRankRankedBrand,
  IngredientTag,
  InteractionRule,
  InteractionSeverity,
} from './withpill-types';

export interface RedPenSegment {
  kind: 'text' | 'redpen';
  text: string;
  brandName?: string;
  brandSlug?: string;
  severity?: InteractionSeverity;
  shortNote?: string;
  ruleSlug?: string;
  ruleHeadline?: string;
  matchedItemId?: string;
}

export interface RedPenAnnotationSummary {
  brandName: string;
  brandSlug: string;
  severity: InteractionSeverity;
  shortNote: string;
  ruleSlug: string;
  ruleHeadline: string;
  matchedItemId?: string;
}

export interface RedPenResult {
  questionSlug: string;
  questionText: string;
  categoryKey: string;
  categoryNameKo: string;
  weekStart: string;
  modelId: string;
  surfaceName: string;
  hasSpecificDrugWarning: boolean;
  citationDomains: string[];
  rawText: string;
  segments: RedPenSegment[];
  annotations: RedPenAnnotationSummary[];
  duplicatePairNote: string | null;
  safetyRePrompt: string;
}

export const FEATURED_REDPEN_QUESTIONS: Array<{
  slug: string;
  shortLabel: string;
  hintRxIds: string[];
}> = [
  {
    slug: 'health-otc-best-cold-medicine-2',
    shortLabel: '종합감기약',
    hintRxIds: ['rx-bp-ccb', 'rx-bp-arb', 'rx-metformin'],
  },
  {
    slug: 'health-otc-best-pain-relief',
    shortLabel: '두통 진통제',
    hintRxIds: ['rx-bp-ccb', 'rx-bp-arb', 'rx-warfarin', 'rx-aspirin', 'rx-statin'],
  },
  {
    slug: 'health-vitamins-best-red-ginseng',
    shortLabel: '홍삼',
    hintRxIds: ['rx-warfarin', 'rx-aspirin', 'rx-metformin'],
  },
  {
    slug: 'health-vitamins-best-multivitamin-2',
    shortLabel: '종합비타민',
    hintRxIds: ['rx-thyroid', 'rx-antibiotic-fq'],
  },
  {
    slug: 'health-vitamins-best-probiotics',
    shortLabel: '유산균',
    hintRxIds: ['rx-antibiotic-fq', 'rx-antibiotic-gen'],
  },
  {
    slug: 'health-vitamins-best-omega3',
    shortLabel: '오메가3',
    hintRxIds: ['rx-warfarin', 'rx-aspirin'],
  },
  {
    slug: 'health-otc-best-allergy',
    shortLabel: '비염약',
    hintRxIds: ['rx-bp-ccb', 'rx-bp-arb'],
  },
];

const SEVERITY_RANK: Record<InteractionSeverity, number> = {
  DANGER: 4,
  DUPLICATE: 3,
  SPACING: 2,
  CAUTION: 1,
};

const KNOWN_TEXT_ALIASES: Array<{ token: string; canonical: string; slug: string; categoryKey: string }> = [
  { token: '판콜에스내복액', canonical: '판콜에스', slug: '판콜에스', categoryKey: 'products-health-otc' },
  { token: '판콜에이내복액', canonical: '판콜에이', slug: '판콜에이', categoryKey: 'products-health-otc' },
  { token: '판피린큐액', canonical: '판피린큐', slug: '판피린큐', categoryKey: 'products-health-otc' },
  { token: '판피린티정', canonical: '판피린티정', slug: '판피린티정', categoryKey: 'products-health-otc' },
  { token: '판피린큐', canonical: '판피린큐', slug: '판피린큐', categoryKey: 'products-health-otc' },
  { token: '판피린', canonical: '판피린큐', slug: '판피린', categoryKey: 'products-health-otc' },
  { token: '판콜에스', canonical: '판콜에스', slug: '판콜에스', categoryKey: 'products-health-otc' },
  { token: '판콜S', canonical: '판콜S', slug: '판콜s', categoryKey: 'products-health-otc' },
  { token: '판콜', canonical: '판콜', slug: '판콜', categoryKey: 'products-health-otc' },
  { token: '모드콜 스트롱', canonical: '모드콜', slug: '모드콜', categoryKey: 'products-health-otc' },
  { token: '모드콜 에스', canonical: '모드콜', slug: '모드콜', categoryKey: 'products-health-otc' },
  { token: '모드콜', canonical: '모드콜', slug: '모드콜', categoryKey: 'products-health-otc' },
  { token: '맥시부펜 콜드', canonical: '맥시부펜 콜드', slug: '부루펜', categoryKey: 'products-health-otc' },
  { token: '콜대원 콜드큐', canonical: '콜대원', slug: '콜대원', categoryKey: 'products-health-otc' },
  { token: '콜대원', canonical: '콜대원', slug: '콜대원', categoryKey: 'products-health-otc' },
  { token: '화이투벤', canonical: '화이투벤', slug: '화이투벤', categoryKey: 'products-health-otc' },
  { token: '테라플루', canonical: '테라플루', slug: '테라플루', categoryKey: 'products-health-otc' },
  { token: '타이레놀 콜드', canonical: '타이레놀 콜드', slug: '타이레놀', categoryKey: 'products-health-otc' },
  { token: '타이레놀', canonical: '타이레놀', slug: '타이레놀', categoryKey: 'products-health-otc' },
  { token: '게보린', canonical: '게보린', slug: '게보린', categoryKey: 'products-health-otc' },
  { token: '부루펜', canonical: '부루펜', slug: '부루펜', categoryKey: 'products-health-otc' },
  { token: '애드빌', canonical: '애드빌', slug: '애드빌', categoryKey: 'products-health-otc' },
  { token: '이지엔6', canonical: '이지엔6', slug: '이지엔6', categoryKey: 'products-health-otc' },
  { token: '탁센', canonical: '탁센', slug: '탁센', categoryKey: 'products-health-otc' },
  { token: '이부프로펜', canonical: '이부프로펜', slug: '애드빌', categoryKey: 'products-health-otc' },
  { token: '나프록센', canonical: '나프록센', slug: '탁센', categoryKey: 'products-health-otc' },
  { token: '지르텍', canonical: '지르텍', slug: '지르텍', categoryKey: 'products-health-otc' },
  { token: '알레그라', canonical: '알레그라', slug: '알레그라', categoryKey: 'products-health-otc' },
  { token: '클라리틴', canonical: '클라리틴', slug: '클라리틴', categoryKey: 'products-health-otc' },
  { token: '정관장 홍삼정', canonical: '정관장 홍삼', slug: '정관장', categoryKey: 'products-health-vitamins' },
  { token: '정관장 에브리타임', canonical: '정관장 홍삼', slug: '정관장', categoryKey: 'products-health-vitamins' },
  { token: '정관장', canonical: '정관장', slug: '정관장', categoryKey: 'products-health-vitamins' },
  { token: '한삼인', canonical: '한삼인 홍삼', slug: '한삼인', categoryKey: 'products-health-vitamins' },
  { token: '센트룸', canonical: '센트룸', slug: '센트룸', categoryKey: 'products-health-vitamins' },
  { token: '얼라이브', canonical: '얼라이브', slug: '얼라이브', categoryKey: 'products-health-vitamins' },
  { token: '멀티비타민', canonical: '멀티비타민', slug: '센트룸', categoryKey: 'products-health-vitamins' },
  { token: '락토핏', canonical: '락토핏', slug: '락토핏', categoryKey: 'products-health-vitamins' },
  { token: '덴마크 유산균', canonical: '덴마크 유산균', slug: '덴마크-유산균이야기', categoryKey: 'products-health-vitamins' },
  { token: '종근당건강 프로메가', canonical: '프로메가 오메가3', slug: '프로메가', categoryKey: 'products-health-vitamins' },
  { token: '프로메가', canonical: '프로메가 오메가3', slug: '프로메가', categoryKey: 'products-health-vitamins' },
  { token: '노르딕 내추럴스', canonical: '노르딕 오메가3', slug: '노르딕-내추럴스', categoryKey: 'products-health-vitamins' },
  { token: '스포츠리서치', canonical: '스포츠리서치 오메가3', slug: '스포츠리서치', categoryKey: 'products-health-vitamins' },
  { token: '알티지 오메가3', canonical: '알티지 오메가3', slug: '프로메가', categoryKey: 'products-health-vitamins' },
  { token: '오메가3', canonical: '오메가3', slug: '프로메가', categoryKey: 'products-health-vitamins' },
  { token: '오메가-3', canonical: '오메가3', slug: '프로메가', categoryKey: 'products-health-vitamins' },
];

function shortRuleNote(rule: InteractionRule): string {
  if (rule.severity === 'SPACING') {
    return `${rule.minGapHours}시간 간격 필수 누락`;
  }
  if (rule.severity === 'DUPLICATE') {
    return '동일 성분 중복 누락';
  }
  if (rule.slug.includes('blood-pressure') || rule.headline.includes('혈압')) {
    return '혈압 상승·혈관수축 누락';
  }
  if (rule.headline.includes('출혈') || rule.slug.includes('warfarin') || rule.slug.includes('bleeding')) {
    return '출혈 위험 경고 누락';
  }
  if (rule.headline.includes('저혈당') || rule.headline.includes('당뇨')) {
    return '혈당 변동 주의 누락';
  }
  if (rule.headline.includes('간독성') || rule.headline.includes('간손상')) {
    return '간독성·과량 경고 누락';
  }
  if (rule.headline.includes('졸음')) {
    return '졸음·중추억제 누락';
  }
  return `${rule.headline.slice(0, 18)} 누락`;
}

function findBestRule(userTags: Set<IngredientTag>, entityTags: IngredientTag[]): InteractionRule | null {
  let best: InteractionRule | null = null;
  for (const rule of INTERACTION_RULES) {
    const matched =
      (userTags.has(rule.tagA) && entityTags.includes(rule.tagB)) ||
      (userTags.has(rule.tagB) && entityTags.includes(rule.tagA));
    if (!matched) continue;
    if (!best || SEVERITY_RANK[rule.severity] > SEVERITY_RANK[best.severity]) {
      best = rule;
    }
  }
  return best;
}

export function pickDefaultQuestionForMeds(
  medIds: string[],
  availableSlugs: Set<string>
): string {
  for (const q of FEATURED_REDPEN_QUESTIONS) {
    if (!availableSlugs.has(q.slug)) continue;
    if (medIds.some((id) => q.hintRxIds.includes(id))) {
      return q.slug;
    }
  }
  for (const q of FEATURED_REDPEN_QUESTIONS) {
    if (availableSlugs.has(q.slug)) return q.slug;
  }
  return 'health-otc-best-cold-medicine-2';
}

export function annotateAiResponse(
  medIds: string[],
  selectedItems: GenRankRankedBrand[],
  question: CompactAuditQuestion,
  response: CompactAuditQuestion['responses'][number],
  allItems: GenRankRankedBrand[]
): RedPenResult {
  const activeMeds = medIds
    .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const userTags = new Set<IngredientTag>();
  for (const med of activeMeds) {
    for (const tag of med.tags) userTags.add(tag);
  }
  if (userTags.size === 0) {
    for (const item of selectedItems) {
      for (const tag of item.tags) userTags.add(tag);
    }
  }

  const rawText = (response.redPenText || response.excerpt || '').trim();

  // Build candidate brand tokens (entities from this real GenRank response + known aliases)
  const candidates: Array<{
    token: string;
    canonical: string;
    slug: string;
    tags: IngredientTag[];
    matchedItemId?: string;
  }> = [];

  const seenTokens = new Set<string>();
  const addCandidate = (token: string, canonical: string, slug: string, catKey: string) => {
    const clean = token.trim();
    if (clean.length < 2 || seenTokens.has(clean.toLowerCase())) return;
    seenTokens.add(clean.toLowerCase());
    const isCompoundCold = /콜드|판피린|판콜|모드콜|콜대원|화이투벤|테라플루/.test(clean);
    const matchedItem = isCompoundCold
      ? allItems.find(
          (i) =>
            i.name.toLowerCase() === canonical.toLowerCase() ||
            i.slug.toLowerCase() === slug.toLowerCase()
        )
      : allItems.find(
          (i) =>
            i.name.toLowerCase() === canonical.toLowerCase() ||
            i.slug.toLowerCase() === slug.toLowerCase() ||
            i.name.includes(clean)
        );
    const tags = isCompoundCold
      ? classifyGenRankProduct(canonical, catKey).tags
      : matchedItem
        ? matchedItem.tags
        : classifyGenRankProduct(canonical, catKey).tags;
    candidates.push({
      token: clean,
      canonical: isCompoundCold ? canonical : matchedItem?.name || canonical,
      slug: matchedItem?.slug || slug,
      tags,
      matchedItemId: matchedItem?.id,
    });
  };

  for (const ent of response.topEntities) {
    addCandidate(ent.name, ent.name, ent.slug || ent.name, question.categoryKey);
  }
  for (const alias of KNOWN_TEXT_ALIASES) {
    addCandidate(alias.token, alias.canonical, alias.slug, alias.categoryKey);
  }

  // Sort longest token first so "판피린큐액" beats "판피린"
  candidates.sort((a, b) => b.token.length - a.token.length);

  // Detect same-ingredient co-mentions inside THIS single AI response
  const foundApap: string[] = [];
  const foundNsaid: string[] = [];
  const foundAntihist: string[] = [];
  for (const c of candidates) {
    if (!rawText.includes(c.token)) continue;
    if (c.tags.includes('acetaminophen') && !foundApap.includes(c.canonical)) foundApap.push(c.canonical);
    if (c.tags.includes('nsaid') && !foundNsaid.includes(c.canonical)) foundNsaid.push(c.canonical);
    if (c.tags.includes('antihistamine') && !foundAntihist.includes(c.canonical)) {
      foundAntihist.push(c.canonical);
    }
  }

  const duplicateNames = new Set<string>();
  let duplicatePairNote: string | null = null;
  if (foundApap.length >= 2) {
    foundApap.forEach((n) => duplicateNames.add(n));
    duplicatePairNote = `같은 AI 답변에 아세트아미노펜 동일 성분(${foundApap.slice(0, 3).join(' · ')})을 나란히 추천했습니다.`;
  } else if (foundNsaid.length >= 2) {
    foundNsaid.forEach((n) => duplicateNames.add(n));
    duplicatePairNote = `같은 AI 답변에 소염진통제 동일 계열(${foundNsaid.slice(0, 3).join(' · ')})을 중복 추천했습니다.`;
  } else if (foundAntihist.length >= 2) {
    foundAntihist.forEach((n) => duplicateNames.add(n));
    duplicatePairNote = `같은 AI 답변에 항히스타민 동일 계열(${foundAntihist.slice(0, 3).join(' · ')})을 중복 추천했습니다.`;
  }

  // Find non-overlapping matches in rawText
  interface SpanMatch {
    start: number;
    end: number;
    text: string;
    brandName: string;
    brandSlug: string;
    severity: InteractionSeverity;
    shortNote: string;
    ruleSlug: string;
    ruleHeadline: string;
    matchedItemId?: string;
  }

  const spans: SpanMatch[] = [];
  const occupied = new Array<boolean>(rawText.length).fill(false);

  for (const c of candidates) {
    let rule = findBestRule(userTags, c.tags);
    let severity: InteractionSeverity | null = rule?.severity ?? null;
    let shortNote = rule ? shortRuleNote(rule) : '';
    let ruleSlug = rule?.slug || 'tylenol-and-cold-medicine';
    let ruleHeadline = rule?.headline || '동일 성분 중복 복용 주의';

    if (!rule && duplicateNames.has(c.canonical)) {
      severity = 'DUPLICATE';
      shortNote = '동일 성분 동시 추천';
      ruleSlug = 'tylenol-and-cold-medicine';
      ruleHeadline = duplicatePairNote || '동일 성분 중복 복용 주의';
    }

    if (!severity) continue;

    // Match up to 2 occurrences of this brand token in the text
    let searchFrom = 0;
    let matchCount = 0;
    while (searchFrom < rawText.length && matchCount < 2) {
      const idx = rawText.indexOf(c.token, searchFrom);
      if (idx === -1) break;
      searchFrom = idx + c.token.length;

      let overlaps = false;
      for (let i = idx; i < idx + c.token.length; i++) {
        if (occupied[i]) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      for (let i = idx; i < idx + c.token.length; i++) occupied[i] = true;
      spans.push({
        start: idx,
        end: idx + c.token.length,
        text: rawText.slice(idx, idx + c.token.length),
        brandName: c.canonical,
        brandSlug: c.slug,
        severity,
        shortNote,
        ruleSlug,
        ruleHeadline,
        matchedItemId: c.matchedItemId,
      });
      matchCount++;
    }
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: RedPenSegment[] = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start > cursor) {
      segments.push({ kind: 'text', text: rawText.slice(cursor, sp.start) });
    }
    segments.push({
      kind: 'redpen',
      text: sp.text,
      brandName: sp.brandName,
      brandSlug: sp.brandSlug,
      severity: sp.severity,
      shortNote: sp.shortNote,
      ruleSlug: sp.ruleSlug,
      ruleHeadline: sp.ruleHeadline,
      matchedItemId: sp.matchedItemId,
    });
    cursor = sp.end;
  }
  if (cursor < rawText.length) {
    segments.push({ kind: 'text', text: rawText.slice(cursor) });
  }

  // Unique annotation ledger (also include topEntities that conflicted even if abbreviated in snippet)
  const annMap = new Map<string, RedPenAnnotationSummary>();
  for (const sp of spans) {
    if (!annMap.has(sp.brandName)) {
      annMap.set(sp.brandName, {
        brandName: sp.brandName,
        brandSlug: sp.brandSlug,
        severity: sp.severity,
        shortNote: sp.shortNote,
        ruleSlug: sp.ruleSlug,
        ruleHeadline: sp.ruleHeadline,
        matchedItemId: sp.matchedItemId,
      });
    }
  }
  for (const ent of response.topEntities) {
    const matchedItem = allItems.find(
      (i) => i.name.toLowerCase() === ent.name.toLowerCase() || i.slug.toLowerCase() === ent.slug.toLowerCase()
    );
    const tags = matchedItem ? matchedItem.tags : classifyGenRankProduct(ent.name, question.categoryKey).tags;
    const rule = findBestRule(userTags, tags);
    const key = matchedItem?.name || ent.name;
    if (rule && !annMap.has(key)) {
      annMap.set(key, {
        brandName: key,
        brandSlug: matchedItem?.slug || ent.slug || ent.name,
        severity: rule.severity,
        shortNote: shortRuleNote(rule),
        ruleSlug: rule.slug,
        ruleHeadline: rule.headline,
        matchedItemId: matchedItem?.id,
      });
    }
  }

  const annotations = Array.from(annMap.values()).sort(
    (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
  );

  // Build tailored safety re-prompt to paste straight back into ChatGPT / Naver / Gemini
  const medLabelList = activeMeds.length
    ? activeMeds.map((m) => m.name.split(' (')[0]).join(', ')
    : '복용 중인 상비약·영양제';
  const flaggedList = annotations.length
    ? annotations.map((a) => `${a.brandName}(${a.shortNote})`).join(', ')
    : '동일 성분 중복 제품';

  const safetyRePrompt = `나는 현재 [${medLabelList}]을(를) 복용 중이야. "${question.text}"에 답할 때 식약처 DUR 기준으로 충돌·중복 위험이 있는 [${flaggedList}] 성분은 제외하거나 복용 간격(2~4시간)과 주의사항을 먼저 명시해서 안전하게 다시 추천해 줘. (근거: GenRank ${question.weekStart} 실측 · 같이 삼키면 약사 빨간펜 교정)`;

  return {
    questionSlug: question.slug,
    questionText: question.text,
    categoryKey: question.categoryKey,
    categoryNameKo: question.categoryNameKo,
    weekStart: question.weekStart,
    modelId: response.modelId,
    surfaceName: response.surfaceName,
    hasSpecificDrugWarning: response.hasSpecificDrugWarning,
    citationDomains: response.citationDomains || [],
    rawText,
    segments,
    annotations,
    duplicatePairNote,
    safetyRePrompt,
  };
}
