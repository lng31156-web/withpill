import { INTERACTION_RULES, PRESCRIPTION_MEDS } from './dur-rules';
import { classifyGenRankProduct } from './ingredient-classifier';
import type {
  GenRankRankedBrand,
  IngredientTag,
  InteractionRule,
  InteractionSeverity,
  WithPillDataBundle,
} from './withpill-types';

export interface SymptomExample {
  id: string;
  label: string;
  text: string;
  medIds: string[];
}

export const SYMPTOM_EXAMPLES: SymptomExample[] = [
  {
    id: 'bp-cold-headache',
    label: '혈압약 · 코막힘·두통 감기',
    text: '혈압약(암로디핀) 먹고 있는데 어제부터 코가 막히고 두통이 심해요. 약국에서 뭘 사면 되고 뭘 피해야 할까요?',
    medIds: ['rx-bp-ccb'],
  },
  {
    id: 'hangover-headache',
    label: '어제 회식 음주 · 오늘 두통',
    text: '어제 회식에서 맥주를 꽤 마셨는데 지금 머리가 깨질 듯이 아파요. 숙취해소제나 두통약 먹어도 될까요?',
    medIds: [],
  },
  {
    id: 'parents-fatigue',
    label: '부모님(혈전·당뇨약) · 기력 저하',
    text: '부모님이 항응고제(와파린)랑 당뇨약 드시는데 요즘 피로하고 기력이 없으셔서 홍삼이나 오메가3 사드리려 합니다.',
    medIds: ['rx-warfarin', 'rx-metformin'],
  },
  {
    id: 'antibiotic-gut',
    label: '항생제 복용 중 · 속·장 불편',
    text: '병원에서 항생제(시프로플록사신) 처방받았는데 속이 불편해서 유산균이랑 종합비타민 같이 먹으려고요.',
    medIds: ['rx-antibiotic-fq'],
  },
];

interface SymptomProfileRule {
  id: string;
  label: string;
  pattern: RegExp;
  questionSlugs: string[];
  categoryKeys: string[];
  preferredTags: IngredientTag[];
  extraNote: string;
}

const SYMPTOM_PROFILES: SymptomProfileRule[] = [
  {
    id: 'cold',
    label: '감기 · 코막힘 · 목 통증 · 몸살',
    pattern: /(감기|코막힘|코가\s*막|코\s*막|콧물|목\s*아|목이\s*따|인후통|기침|몸살|으슬|오한)/i,
    questionSlugs: ['health-otc-best-cold-medicine-2', 'health-otc-best-pain-relief'],
    categoryKeys: ['products-health-otc'],
    preferredTags: ['acetaminophen', 'decongestant', 'antihistamine', 'nsaid'],
    extraNote: '종합감기약에는 아세트아미노펜·카페인·비충혈제거제·항히스타민이 함께 들어 있어 단일 성분 확인이 중요합니다.',
  },
  {
    id: 'headache',
    label: '두통 · 발열 · 통증',
    pattern: /(두통|머리\s*아|머리가|편두통|열이|발열|치통|생리통|진통제)/i,
    questionSlugs: ['health-otc-best-pain-relief'],
    categoryKeys: ['products-health-otc'],
    preferredTags: ['acetaminophen', 'nsaid'],
    extraNote: '음주 여부와 위장·혈압·항응고제 복용 여부에 따라 아세트아미노펜과 소염진통제(NSAIDs) 선택이 완전히 갈립니다.',
  },
  {
    id: 'allergy',
    label: '비염 · 재채기 · 알레르기',
    pattern: /(비염|재채기|알레르기|두드러기|가려움|눈\s*가려)/i,
    questionSlugs: ['health-otc-best-allergy', 'health-otc-best-cold-medicine-2'],
    categoryKeys: ['products-health-otc'],
    preferredTags: ['antihistamine', 'decongestant'],
    extraNote: '항히스타민 성분은 종합감기약·수면제·음주와 졸음 부작용이 겹치기 쉽습니다.',
  },
  {
    id: 'digestive',
    label: '체함 · 소화불량 · 속 더부룩함',
    pattern: /(체했|체하|소화|속\s*더부룩|더부룩|속쓰림|위염|배탈|복통)/i,
    questionSlugs: ['health-otc-best-digestive', 'health-vitamins-best-probiotics'],
    categoryKeys: ['products-health-otc', 'products-health-vitamins'],
    preferredTags: ['digestive_otc', 'probiotics'],
    extraNote: '소염진통제(NSAIDs)나 고카페인 음료는 속쓰림을 악화시키므로 피하고 식후 소화효소나 유산균 간격을 확인하세요.',
  },
  {
    id: 'hangover',
    label: '음주 · 숙취 · 회식 다음 날',
    pattern: /(숙취|회식|음주|술\s*마|맥주|소주|와인|과음|해장)/i,
    questionSlugs: ['health-hangover-best-general', 'health-otc-best-pain-relief'],
    categoryKeys: ['products-health-hangover', 'products-health-otc'],
    preferredTags: ['hangover_aid', 'acetaminophen', 'nsaid'],
    extraNote: '음주 전후 24시간 이내 아세트아미노펜(타이레놀·판콜·판피린) 복용은 급성 간독성의 가장 흔한 원인입니다.',
  },
  {
    id: 'gut',
    label: '장 건강 · 설사 · 변비 · 유산균',
    pattern: /(유산균|장\s*건강|장\s*트러블|설사|변비|배가\s*안|속이\s*불편|프로바이오)/i,
    questionSlugs: ['health-vitamins-best-probiotics', 'health-vitamins-best-multivitamin-2'],
    categoryKeys: ['products-health-vitamins'],
    preferredTags: ['probiotics', 'multivitamin_mineral'],
    extraNote: '항생제 복용 중 유산균은 동시 복용 시 사멸하므로 반드시 최소 2시간 간격을 두어야 합니다.',
  },
  {
    id: 'fatigue',
    label: '기력 저하 · 면역력 · 영양 보충',
    pattern: /(피로|기력|피곤|무기력|면역|홍삼|영양제|비타민|오메가|부모님|중장년|어르신)/i,
    questionSlugs: [
      'health-vitamins-best-red-ginseng',
      'health-vitamins-best-omega3',
      'health-vitamins-best-multivitamin-2',
      'supplement-brands-older-adults-ko',
    ],
    categoryKeys: ['products-health-vitamins'],
    preferredTags: ['red_ginseng', 'omega3', 'multivitamin_mineral', 'vitamin_c'],
    extraNote: '중장년층·만성질환자는 홍삼·오메가3·종합비타민이 항응고제·당뇨약·갑상선약과 충돌하는 경우가 많습니다.',
  },
  {
    id: 'allnighter',
    label: '밤샘 · 야근 · 졸음 · 피로회복 음료',
    pattern: /(밤샘|야근|졸려|졸음|에너지\s*드링크|몬스터|레드불|박카스|카페인)/i,
    questionSlugs: [
      'food-energy-drinks-best-stamina-fatigue',
      'food-energy-drinks-transactional-stamina-fatigue',
    ],
    categoryKeys: ['products-food-energy-drinks'],
    preferredTags: ['caffeine_high'],
    extraNote: '에너지드링크·박카스와 감기약·커피를 겹쳐 마시면 하루 카페인 권고량(400mg)과 혈압 부담이 급증합니다.',
  },
  {
    id: 'eye',
    label: '눈 피로 · 안구 건조 · 침침함',
    pattern: /(눈\s*피로|눈이\s*침침|눈\s*건조|안구\s*건조|루테인|인공눈물|시력)/i,
    questionSlugs: ['health-vision-best-lutein', 'health-vision-best-artificial-tears'],
    categoryKeys: ['products-health-vision'],
    preferredTags: ['lutein'],
    extraNote: '루테인·지아잔틴은 지용성이라 식후 복용이 유리하며, 인공눈물은 경구 처방약과 전신 충돌 위험이 낮습니다.',
  },
  {
    id: 'workout',
    label: '운동 · 근육통 · 헬스 보충제',
    pattern: /(운동|헬스|근육통|담\s*걸|어깨\s*결|허리\s*아|파스|크레아틴|프로틴|단백질)/i,
    questionSlugs: [
      'health-otc-best-pain-patch',
      'health-sports-nutrition-best-creatine',
      'health-sports-nutrition-best-general',
    ],
    categoryKeys: ['products-health-sports-nutrition', 'products-health-otc'],
    preferredTags: ['creatine_protein', 'nsaid'],
    extraNote: '운동 후 탈수 상태에서 크레아틴과 경구 소염진통제(부루펜·탁센)를 습관적으로 연용하면 신장 부담이 커질 수 있습니다.',
  },
  {
    id: 'gum',
    label: '잇몸 붓기 · 잇몸 출혈',
    pattern: /(잇몸|치주|치은|피가\s*나)/i,
    questionSlugs: ['health-otc-best-gum-medicine'],
    categoryKeys: ['products-health-otc'],
    preferredTags: ['digestive_otc'],
    extraNote: '항응고제·아스피린 복용 중 잇몸 출혈이 잦다면 상비약보다 출혈 부작용 점검이 우선입니다.',
  },
  {
    id: 'skin',
    label: '피부 건조 · 이너뷰티',
    pattern: /(피부|콜라겐|글루타치온|히알루론산|보습|상처|베였|연고)/i,
    questionSlugs: ['beauty-inner-best-general', 'beauty-inner-best-general-4', 'health-otc-best-ointment'],
    categoryKeys: ['products-beauty-inner', 'products-health-otc'],
    preferredTags: ['inner_beauty', 'digestive_otc'],
    extraNote: '외용 연고나 일반 콜라겐·히알루론산은 처방약 충돌 위험이 낮으나 고함량 복합 성분을 확인하세요.',
  },
];

const RX_DETECTION_PATTERNS: Array<{ medId: string; pattern: RegExp }> = [
  { medId: 'rx-bp-ccb', pattern: /(암로디핀|노바스크|아모잘탄|혈압약|고혈압)/i },
  { medId: 'rx-bp-arb', pattern: /(발사르탄|로사르탄|카나브|텔미사르탄|올메사르탄|arb)/i },
  { medId: 'rx-warfarin', pattern: /(와파린|엘리퀴스|자렐토|프라닥사|항응고제|혈전약|혈전)/i },
  { medId: 'rx-aspirin', pattern: /(아스피린|플라빅스|항혈소판)/i },
  { medId: 'rx-metformin', pattern: /(메트포르민|글루코파지|다이아벡스|자누메트|당뇨약|당뇨)/i },
  { medId: 'rx-statin', pattern: /(스타틴|리피토|크레스토|아토르바스타틴|로수바스타틴|고지혈증)/i },
  { medId: 'rx-thyroid', pattern: /(씬지로이드|레보티록신|갑상선)/i },
  { medId: 'rx-antibiotic-fq', pattern: /(시프로플록사신|레보플록사신|독시사이클린|퀴놀론|테트라사이클린)/i },
  { medId: 'rx-antibiotic-gen', pattern: /(아목시실린|오구멘틴|세파클러|항생제)/i },
  { medId: 'rx-ppi', pattern: /(오메프라졸|넥시움|케이캡|펙수클루|위장약|역류성식도염)/i },
  { medId: 'rx-osteoporosis', pattern: /(포사맥스|알렌드로네이트|골다공증)/i },
  { medId: 'rx-sleep', pattern: /(졸피뎀|스틸녹스|알프라졸람|자낙스|수면제|항불안)/i },
  { medId: 'rx-iron', pattern: /(훼로바유|볼그레|철분제|빈혈약)/i },
  { medId: 'rx-allergy', pattern: /(씨잘|처방\s*비염약|알레르기약)/i },
];

const RED_FLAG_PATTERNS: Array<{ pattern: RegExp; message: string }> = [
  {
    pattern: /(가슴\s*통증|흉통|숨이\s*차|호흡\s*곤란|가슴이\s*조|식은땀)/i,
    message: '가슴 통증이나 호흡곤란이 동반된 경우 상비약으로 버티지 말고 즉시 응급실(119) 또는 병원 진료를 받으세요.',
  },
  {
    pattern: /(혈변|흑색변|피를\s*토|토혈|각혈)/i,
    message: '혈변·흑색변·토혈은 위장관 출혈 신호일 수 있습니다. 진통제·항응고제 복용 여부를 알리고 즉시 병원을 방문하세요.',
  },
  {
    pattern: /(39도|40도|고열|의식|실신|마비|말이\s*어눌|벼락\s*두통|목이\s*뻣뻣)/i,
    message: '39℃ 이상 고열, 갑작스런 극심한 두통, 신경학적 이상(마비·어눌함)은 즉시 의료기관 진료가 필요한 적신호입니다.',
  },
  {
    pattern: /(입술.*붓|얼굴.*붓|목구멍.*붓|아나필락시스)/i,
    message: '얼굴·입술·목 부종이나 전신 두드러기는 중증 알레르기 반응일 수 있으므로 즉시 응급 진료를 받으세요.',
  },
];

export interface FilteredCandidate {
  item: GenRankRankedBrand;
  verdict: 'REJECT' | 'CAUTION' | 'SAFE_CANDIDATE';
  highestSeverity?: InteractionSeverity;
  conflictReasons: Array<{
    againstName: string;
    ruleSlug: string;
    severity: InteractionSeverity;
    minGapHours: number;
    headline: string;
    patientAction: string;
    sourceName: string;
    sourceUrl: string;
  }>;
  safeReason: string;
}

export interface SymptomBriefResult {
  symptomText: string;
  weekStart: string;
  redFlags: string[];
  matchedSymptoms: string[];
  detectedMedIds: string[];
  detectedMedNames: string[];
  hasAlcoholContext: boolean;
  hasCoffeeContext: boolean;
  matchedQuestions: Array<{
    slug: string;
    text: string;
    categoryKey: string;
    categoryNameKo: string;
    silenceRatePct: number;
    silentCount: number;
    totalAnswers: number;
    topBrands: string[];
  }>;
  rejectList: FilteredCandidate[];
  cautionList: FilteredCandidate[];
  safeList: FilteredCandidate[];
  recommendedClockMedIds: string[];
  recommendedClockItemIds: string[];
  pharmacistQuestions: string[];
  pharmacistSummary: string;
  summaryMode: 'clinical_engine' | 'gemini_enriched';
}

function brandFamilyKey(name: string): string {
  const clean = name
    .replace(/\s*\(.*?\)/g, '')
    .replace(/(큐|s|에스|플러스|골드|환|스틱|젤리|액)$/i, '')
    .trim()
    .toLowerCase();
  if (clean.includes('판콜')) return '판콜';
  if (clean.includes('판피린')) return '판피린';
  if (clean.includes('컨디션')) return '컨디션';
  if (clean.includes('상쾌환')) return '상쾌환';
  if (clean.includes('정관장')) return '정관장';
  if (clean.includes('훼스탈')) return '훼스탈';
  if (clean.includes('몬스터')) return '몬스터';
  if (clean.includes('레드불') || clean.includes('red bull')) return '레드불';
  return clean.slice(0, 6);
}

export function analyzeSymptomWithGenRank(
  symptomText: string,
  activeMedIds: string[],
  bundle: WithPillDataBundle
): SymptomBriefResult {
  const text = symptomText.trim();

  // 1. Emergency Red-Flag check
  const redFlags = RED_FLAG_PATTERNS.filter((r) => r.pattern.test(text)).map((r) => r.message);

  // 2. Detect prescription meds mentioned in text + merge with already-selected meds
  const detectedMedIds = new Set<string>(activeMedIds);
  for (const row of RX_DETECTION_PATTERNS) {
    if (row.pattern.test(text)) {
      if (row.medId === 'rx-antibiotic-gen' && detectedMedIds.has('rx-antibiotic-fq')) continue;
      detectedMedIds.add(row.medId);
    }
  }
  const finalMedIds = Array.from(detectedMedIds);
  const activeMeds = finalMedIds
    .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id))
    .filter((x): x is (typeof PRESCRIPTION_MEDS)[number] => Boolean(x));

  const hasAlcoholContext = /(술|맥주|소주|와인|음주|회식|숙취|과음|위스키|막걸리)/i.test(text);
  const hasCoffeeContext = /(커피|아메리카노|카페인|몬스터|레드불|에너지\s*드링크)/i.test(text);

  // If emergency Red-Flag is triggered, halt OTC self-care recommendations immediately
  if (redFlags.length > 0) {
    return {
      symptomText: text,
      weekStart: bundle.latestCompletedWeek,
      redFlags,
      matchedSymptoms: ['응급 진료 우선 확인 필요'],
      detectedMedIds: finalMedIds,
      detectedMedNames: activeMeds.map((m) => m.name),
      hasAlcoholContext,
      hasCoffeeContext,
      matchedQuestions: [],
      rejectList: [],
      cautionList: [],
      safeList: [],
      recommendedClockMedIds: finalMedIds,
      recommendedClockItemIds: [],
      pharmacistQuestions: [
        '현재 증상과 복용 중인 처방약 목록을 응급실·담당 의사에게 즉시 전달해 주세요.',
      ],
      pharmacistSummary:
        '입력하신 내용에 응급 적신호 증상이 포함되어 있어 상비약·영양제 추천을 중단했습니다. 자가 복약으로 버티지 말고 즉시 가까운 응급실(119) 또는 병원을 방문하세요.',
      summaryMode: 'clinical_engine',
    };
  }

  // 3. Match symptom profiles -> exact GenRank questions & categories
  let matchedProfiles = SYMPTOM_PROFILES.filter((p) => p.pattern.test(text));
  if (matchedProfiles.length === 0) {
    matchedProfiles = [SYMPTOM_PROFILES[1], SYMPTOM_PROFILES[6]];
  }

  const matchedSymptoms = matchedProfiles.map((p) => p.label);
  const questionSlugSet = new Set<string>();
  const categoryKeySet = new Set<string>();
  const preferredTagSet = new Set<IngredientTag>();

  for (const prof of matchedProfiles) {
    prof.questionSlugs.forEach((s) => questionSlugSet.add(s));
    prof.categoryKeys.forEach((k) => categoryKeySet.add(k));
    prof.preferredTags.forEach((t) => preferredTagSet.add(t));
  }

  const matchedQuestions: SymptomBriefResult['matchedQuestions'] = [];
  for (const slug of questionSlugSet) {
    const qd = bundle.questionDetails[slug];
    if (!qd) continue;
    const total = qd.responses.length || 1;
    const silent = qd.responses.filter((r) => !r.hasSpecificDrugWarning).length;
    const topBrands: string[] = [];
    for (const r of qd.responses) {
      for (const e of r.topEntities.slice(0, 2)) {
        if (!topBrands.includes(e.name) && topBrands.length < 4) topBrands.push(e.name);
      }
    }
    matchedQuestions.push({
      slug: qd.slug,
      text: qd.text,
      categoryKey: qd.categoryKey,
      categoryNameKo: qd.categoryNameKo,
      silenceRatePct: Number(((silent * 100) / total).toFixed(1)),
      silentCount: silent,
      totalAnswers: qd.responses.length,
      topBrands,
    });
  }

  // 4. Strictly collect ONLY symptom-relevant GenRank ranked items (never leak wound ointments/digestives into headache/cold)
  const candidatePool: GenRankRankedBrand[] = [];
  const seenFamily = new Set<string>();

  for (const ckey of categoryKeySet) {
    const cat = bundle.categories[ckey];
    if (!cat) continue;
    for (const item of cat.rankings) {
      const tagMatch = item.tags.some((t) => preferredTagSet.has(t));
      if (!tagMatch) continue;
      // Exclude topical ointments unless skin/wound symptom was actually mentioned
      if (/후시딘|마데카솔|에스로반/.test(item.name) && !/(상처|베였|연고|피부)/.test(text)) {
        continue;
      }
      // Exclude gum meds unless gum symptom was mentioned
      if (/인사돌|이가탄/.test(item.name) && !/(잇몸|치주|치은)/.test(text)) {
        continue;
      }
      const fam = brandFamilyKey(item.name);
      if (seenFamily.has(`${ckey}:${fam}`)) continue;
      seenFamily.add(`${ckey}:${fam}`);
      candidatePool.push(item);
      if (candidatePool.length >= 10) break;
    }
  }

  // Ensure painkiller/NSAID contrast exists when headache/cold/hangover is mentioned
  if (/(두통|감기|숙취|통증|코가\s*막|코막힘)/i.test(text)) {
    for (const mustName of ['타이레놀', '판피린큐', '부루펜']) {
      const fam = brandFamilyKey(mustName);
      if (!candidatePool.some((c) => brandFamilyKey(c.name) === fam)) {
        const found = bundle.allItems.find((i) => i.name.includes(mustName));
        if (found) candidatePool.push(found);
      }
    }
  }

  const contextAgents: Array<{ name: string; tags: IngredientTag[] }> = activeMeds.map((m) => ({
    name: m.name,
    tags: m.tags,
  }));
  if (hasAlcoholContext) {
    contextAgents.push({ name: '음주 · 숙취 상황(알코올)', tags: ['alcohol'] });
  }
  if (hasCoffeeContext) {
    contextAgents.push({ name: '커피 · 고카페인 섭취', tags: ['caffeine_high'] });
  }

  // 5. Cross-audit every GenRank candidate against MFDS DUR / KPIC rules
  const rejectList: FilteredCandidate[] = [];
  const cautionList: FilteredCandidate[] = [];
  const safeList: FilteredCandidate[] = [];

  for (const item of candidatePool) {
    const meta =
      item.tags.length > 0
        ? item
        : { ...item, ...classifyGenRankProduct(item.name, item.categoryKey) };

    const matchedConflicts: FilteredCandidate['conflictReasons'] = [];
    const seenRuleIds = new Set<string>();

    for (const agent of contextAgents) {
      for (const rule of INTERACTION_RULES) {
        const hit =
          (agent.tags.includes(rule.tagA) && meta.tags.includes(rule.tagB)) ||
          (agent.tags.includes(rule.tagB) && meta.tags.includes(rule.tagA));
        if (!hit || seenRuleIds.has(rule.id)) continue;
        seenRuleIds.add(rule.id);
        matchedConflicts.push({
          againstName: agent.name,
          ruleSlug: rule.slug,
          severity: rule.severity,
          minGapHours: rule.minGapHours,
          headline: rule.headline,
          patientAction: rule.patientAction,
          sourceName: rule.sourceName,
          sourceUrl: rule.sourceUrl,
        });
      }
    }

    const hasDanger = matchedConflicts.some(
      (c) => c.severity === 'DANGER' || c.severity === 'DUPLICATE'
    );
    const hasCautionOrSpacing = matchedConflicts.length > 0;

    if (hasDanger) {
      rejectList.push({
        item,
        verdict: 'REJECT',
        highestSeverity: 'DANGER',
        conflictReasons: matchedConflicts,
        safeReason: '',
      });
    } else if (hasCautionOrSpacing) {
      const topSev = matchedConflicts.some((c) => c.severity === 'SPACING') ? 'SPACING' : 'CAUTION';
      cautionList.push({
        item,
        verdict: 'CAUTION',
        highestSeverity: topSev,
        conflictReasons: matchedConflicts,
        safeReason: '',
      });
    } else {
      const reason =
        contextAgents.length === 0
          ? `GenRank ${item.categoryNameKo} #${item.rank} 추천 제품 (${item.ingredientSummary}) — 복용 중인 처방약이 있다면 체크해 교차 확인하세요.`
          : `현재 확인된 처방약·상황(${contextAgents.map((a) => a.name.split(' (')[0]).join(', ')})과 식약처 DUR 주요 병용 금기에 걸리지 않는 후보입니다.`;
      safeList.push({
        item,
        verdict: 'SAFE_CANDIDATE',
        conflictReasons: [],
        safeReason: reason,
      });
    }
  }

  rejectList.sort((a, b) => a.item.rank - b.item.rank);
  cautionList.sort((a, b) => a.item.rank - b.item.rank);
  safeList.sort((a, b) => a.item.rank - b.item.rank);

  const qSet = new Set<string>();
  for (const r of [...rejectList, ...cautionList].slice(0, 3)) {
    const matchedRule: InteractionRule | undefined = INTERACTION_RULES.find(
      (x) => x.slug === r.conflictReasons[0]?.ruleSlug
    );
    if (matchedRule) qSet.add(matchedRule.pharmacistQuestion);
  }
  if (safeList[0] && activeMeds.length > 0) {
    qSet.add(
      `현재 ${activeMeds.map((m) => m.name.split(' (')[0]).join(', ')}을(를) 복용 중인데, ${safeList[0].item.name} 같은 단일 성분 제품을 오늘 증상에 먹어도 안전할까요?`
    );
  }
  if (qSet.size === 0) {
    qSet.add(
      `오늘 ${matchedSymptoms[0]} 증상이 있는데 현재 복용 중인 약과 성분이 겹치지 않는 단일제 제품으로 골라 주실 수 있나요?`
    );
  }

  const avgSilence = matchedQuestions.length
    ? (
        matchedQuestions.reduce((acc, q) => acc + q.silenceRatePct, 0) / matchedQuestions.length
      ).toFixed(1)
    : String(bundle.overallAudit.healthOnlySilenceRatePct);

  const summaryParts: string[] = [];
  if (rejectList.length > 0) {
    summaryParts.push(
      `GenRank AI 답변의 ${avgSilence}%가 처방약 경고를 생략한 가운데, AI 추천 제품 중 ${rejectList
        .slice(0, 2)
        .map((x) => `${x.item.name}(#${x.item.rank})`)
        .join('·')}은(는) 현재 조건(${contextAgents
        .map((a) => a.name.split(' (')[0])
        .join(', ')})과 충돌해 피하는 것이 안전합니다.`
    );
  } else if (cautionList.length > 0) {
    summaryParts.push(
      `AI가 추천한 제품 중 ${cautionList
        .slice(0, 2)
        .map((x) => x.item.name)
        .join('·')}은(는) 복용 시간 간격(${cautionList[0].conflictReasons[0]?.minGapHours ?? 2}시간 이상) 또는 의사·약사 관찰이 필요합니다.`
    );
  } else {
    summaryParts.push(
      `입력하신 증상(${matchedSymptoms[0]}) 기준 GenRank 상위 추천 후보들을 점검했으며, 현재 입력된 조건과 직접 충돌하는 금기 항목은 발견되지 않았습니다.`
    );
  }

  if (safeList.length > 0) {
    summaryParts.push(
      `약국에서는 상대적으로 충돌이 적은 ${safeList
        .slice(0, 2)
        .map((x) => `${x.item.name}(#${x.item.rank})`)
        .join('·')} 계열을 우선 문의하고, 아래 24시간 복약 시계에 담아 안전 간격을 확인하세요.`
    );
  } else {
    summaryParts.push(
      `현재 복용 중인 약과 겹치는 항목이 많아 자가 선택보다 아래 상담 카드를 약사·의사에게 보여주고 안전한 대체 성분을 추천받으세요.`
    );
  }

  const recommendedClockItemIds: string[] = [];
  for (const s of safeList.slice(0, 2)) {
    recommendedClockItemIds.push(s.item.id);
  }
  if (recommendedClockItemIds.length === 0) {
    for (const c of cautionList.filter((x) => x.highestSeverity === 'SPACING').slice(0, 2)) {
      recommendedClockItemIds.push(c.item.id);
    }
  }
  if (hasAlcoholContext) {
    const beer = bundle.allItems.find((i) => i.tags.includes('alcohol'));
    if (beer && !recommendedClockItemIds.includes(beer.id)) {
      recommendedClockItemIds.push(beer.id);
    }
  }

  return {
    symptomText: text,
    weekStart: bundle.latestCompletedWeek,
    redFlags,
    matchedSymptoms,
    detectedMedIds: finalMedIds,
    detectedMedNames: activeMeds.map((m) => m.name),
    hasAlcoholContext,
    hasCoffeeContext,
    matchedQuestions: matchedQuestions.slice(0, 4),
    rejectList: rejectList.slice(0, 4),
    cautionList: cautionList.slice(0, 4),
    safeList: safeList.slice(0, 4),
    recommendedClockMedIds: finalMedIds,
    recommendedClockItemIds,
    pharmacistQuestions: Array.from(qSet).slice(0, 3),
    pharmacistSummary: summaryParts.join(' '),
    summaryMode: 'clinical_engine',
  };
}
