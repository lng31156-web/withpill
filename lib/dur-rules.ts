import type { InteractionRule, PrescriptionMed } from './withpill-types';

/**
 * 대한민국 만성질환·다빈도 처방약 14종 프로파일
 * 근거: 식품의약품안전처 의약품안전나라 (nedrug.mfds.go.kr) & 약학정보원 (health.kr)
 */
export const PRESCRIPTION_MEDS: PrescriptionMed[] = [
  {
    id: 'rx-bp-ccb',
    name: '혈압약 (칼슘채널차단제)',
    examples: '암로디핀 · 노바스크 · 아모잘탄',
    categoryLabel: '혈압·심혈관',
    tags: ['antihypertensive', 'ccb'],
    defaultHour: 8,
    mealRule: 'any',
    mealNote: '매일 일정한 아침 시간 복용 (자몽·고카페인·감기약 비충혈제 주의)',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=199000501',
  },
  {
    id: 'rx-bp-arb',
    name: '혈압약 (ARB/ACE 억제제)',
    examples: '발사르탄 · 로사르탄 · 카나브 · 텔미사르탄',
    categoryLabel: '혈압·심혈관',
    tags: ['antihypertensive', 'arb_acei'],
    defaultHour: 8,
    mealRule: 'any',
    mealNote: '아침 일정 시간 복용 (NSAIDs 진통제 병용 시 혈압 상승·신장 부담 주의)',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=143',
  },
  {
    id: 'rx-warfarin',
    name: '항응고제 (혈전예방약)',
    examples: '와파린 · 엘리퀴스 · 자렐토 · 프라닥사',
    categoryLabel: '혈액·심혈관',
    tags: ['warfarin', 'antithrombotic'],
    defaultHour: 19,
    mealRule: 'any',
    mealNote: '출혈 위험으로 홍삼·오메가3·진통제·녹차(비타민K) 병용 전 반드시 의사 확인',
    sourceName: '식약처 DUR · 약학정보원 항응고제 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9029',
  },
  {
    id: 'rx-aspirin',
    name: '저용량 아스피린 (항혈소판제)',
    examples: '아스피린프로텍트 100mg · 플라빅스',
    categoryLabel: '혈액·심혈관',
    tags: ['antiplatelet', 'antithrombotic'],
    defaultHour: 8.5,
    mealRule: 'after_meal',
    mealNote: '위장 출혈 예방을 위해 식후 복용 (이부프로펜/나프록센·오메가3·홍삼 주의)',
    sourceName: '식약처 DUR · 의약품안전나라',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
  },
  {
    id: 'rx-metformin',
    name: '당뇨약 (메트포르민 계열)',
    examples: '글루코파지 · 다이아벡스 · 자누메트',
    categoryLabel: '내분비·대사',
    tags: ['antidiabetic', 'metformin'],
    defaultHour: 8.5,
    mealRule: 'after_meal',
    mealNote: '위장장애 완화를 위해 식직후 복용 (음주 시 유산산증·저혈당 위험)',
    sourceName: '식약처 의약품안전나라 · 대한당뇨병학회',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
  },
  {
    id: 'rx-statin',
    name: '고지혈증약 (스타틴 계열)',
    examples: '리피토(아토르바스타틴) · 크레스토(로수바스타틴)',
    categoryLabel: '혈액·대사',
    tags: ['statin'],
    defaultHour: 21,
    mealRule: 'any',
    mealNote: '저녁 복용 일반적 (과음 시 간효소 상승·근육통 부작용 위험)',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8571',
  },
  {
    id: 'rx-thyroid',
    name: '갑상선호르몬약',
    examples: '씬지로이드 · 레보티록신',
    categoryLabel: '내분비',
    tags: ['levothyroxine'],
    defaultHour: 7,
    mealRule: 'empty_morning',
    mealNote: '아침 기상 직후 공복에 물과 복용 (커피·우유·종합비타민·철분과 최소 4시간 간격)',
    sourceName: '약학정보원(KPIC) 갑상선호르몬 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8789',
  },
  {
    id: 'rx-antibiotic-fq',
    name: '항생제 (퀴놀론·테트라사이클린)',
    examples: '시프로플록사신 · 레보플록사신 · 독시사이클린',
    categoryLabel: '감염·항생제',
    tags: ['antibiotic_chelate', 'antibiotic'],
    defaultHour: 8,
    mealRule: 'any',
    mealNote: '칼슘·철분·마그네슘·우유·종합비타민과 동시 복용 시 약효 급감 (2~4시간 띄우기)',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
  },
  {
    id: 'rx-antibiotic-gen',
    name: '항생제 (페니실린·세파 계열)',
    examples: '아목시실린 · 오구멘틴 · 세파클러',
    categoryLabel: '감염·항생제',
    tags: ['antibiotic'],
    defaultHour: 8.5,
    mealRule: 'after_meal',
    mealNote: '유산균과 동시 복용 시 유산균이 사멸하므로 최소 2시간 간격 유지',
    sourceName: '약학정보원(KPIC) 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9088',
  },
  {
    id: 'rx-ppi',
    name: '위장약 · 역류성식도염약',
    examples: '오메프라졸 · 넥시움 · 케이캡 · 펙수클루',
    categoryLabel: '소화기',
    tags: ['ppi_acid'],
    defaultHour: 7.5,
    mealRule: 'before_meal',
    mealNote: '아침 식전 30분 복용 권장 (고카페인·NSAIDs 소염진통제는 위점막 자극 악화)',
    sourceName: '약학정보원(KPIC) 소화성궤양 치료제',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8820',
  },
  {
    id: 'rx-osteoporosis',
    name: '골다공증약 (비스포스포네이트)',
    examples: '포사맥스(알렌드로네이트) · 본비바',
    categoryLabel: '근골격',
    tags: ['bisphosphonate'],
    defaultHour: 7,
    mealRule: 'empty_morning',
    mealNote: '기상 직후 맹물 한 컵과 공복 복용 후 30분 눕지 않기 (우유·칼슘·커피와 간격 필수)',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8584',
  },
  {
    id: 'rx-sleep',
    name: '수면제 · 항불안제',
    examples: '졸피뎀 · 스틸녹스 · 알프라졸람 · 자낙스',
    categoryLabel: '신경·정신',
    tags: ['cns_depressant'],
    defaultHour: 22.5,
    mealRule: 'bedtime',
    mealNote: '취침 직전 복용 (술·감기약·비염약 항히스타민과 병용 시 과도한 진정·호흡억제)',
    sourceName: '식약처 DUR · 마약류/향정신성 주의 고시',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
  },
  {
    id: 'rx-iron',
    name: '빈혈약 · 철분 처방제',
    examples: '훼로바유 · 볼그레 · 훼마틴',
    categoryLabel: '혈액·영양',
    tags: ['iron_high'],
    defaultHour: 10,
    mealRule: 'before_meal',
    mealNote: '커피·녹차(타닌)·우유(칼슘)와 같이 먹으면 철분 흡수 급감 (최소 2시간 띄우기)',
    sourceName: '약학정보원(KPIC) 철분제 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8736',
  },
  {
    id: 'rx-allergy',
    name: '처방 비염·알레르기약',
    examples: '씨잘 · 지르텍 · 알레그라 · 몬테루카스트',
    categoryLabel: '호흡기·알레르기',
    tags: ['antihistamine'],
    defaultHour: 21,
    mealRule: 'bedtime',
    mealNote: '종합감기약 속 항히스타민과 효능군 중복 주의, 음주 시 극심한 졸음 유발',
    sourceName: '식약처 DUR 효능군중복 주의',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
  },
];

/**
 * 식약처 DUR 병용금기·효능군중복 고시 & 약학정보원(KPIC) 의약품-건강기능식품/식품 상호작용 룰
 * 각 룰의 slug는 /pair/[slug] SEO 전용 페이지로도 자동 발행됩니다.
 */
export const INTERACTION_RULES: InteractionRule[] = [
  {
    id: 'rule-apap-alcohol',
    slug: 'tylenol-and-alcohol',
    title: '타이레놀·종합감기약(아세트아미노펜) + 술(맥주·와인)',
    pairLabelA: '타이레놀 · 종합감기약',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'acetaminophen',
    tagB: 'alcohol',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '술과 아세트아미노펜은 같은 날 함께 삼키면 급성 간손상 위험이 커집니다',
    mechanism:
      '알코올이 간의 CYP2E1 효소를 활성화해 아세트아미노펜을 독성 대사물질(NAPQI)로 전환시키며, 해독에 필요한 글루타치온을 고갈시킵니다.',
    patientAction:
      '음주 전후 최소 24시간 동안 타이레놀·판콜·판피린 같은 아세트아미노펜 함유 약을 피하세요. 숙취 두통에는 수분 보충 후 약사에게 대안을 상담하세요.',
    pharmacistQuestion:
      '어제 음주를 했는데 두통이 심합니다. 아세트아미노펜 대신 오늘 복용할 수 있는 안전한 진통제가 있을까요?',
    sourceName: '식약처 의약품안전나라 (아세트아미노펜 음주 경고)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc', 'products-food-beer', 'products-food-wine'],
    seoSummary:
      'GenRank AI 1위 두통약 타이레놀과 맥주·와인 병용 시 발생하는 급성 간독성 원인과 안전한 복용 간격 안내.',
  },
  {
    id: 'rule-apap-hangover',
    slug: 'tylenol-and-hangover-drink',
    title: '타이레놀·감기약 + 숙취해소제(음주 동반 상황)',
    pairLabelA: '타이레놀 · 종합감기약',
    pairLabelB: '숙취해소제 (음주 전후)',
    tagA: 'acetaminophen',
    tagB: 'hangover_aid',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '숙취해소제를 챙겨 마실 만큼 음주했다면 타이레놀·판콜은 피해야 합니다',
    mechanism:
      '숙취해소제 자체의 문제보다, 음주 직후 두통을 가라앉히려 아세트아미노펜(타이레놀·판콜)을 함께 삼키는 패턴이 약인성 간손상의 대표적 원인입니다.',
    patientAction:
      '숙취해소제를 복용하는 날에는 아세트아미노펜 계열 해열진통제·종합감기약을 제외하고, 충분한 물과 전해질을 섭취하세요.',
    pharmacistQuestion:
      '숙취해소제와 함께 복용해도 간 부담이 적은 두통·속쓰림 상비약이 따로 있나요?',
    sourceName: '식약처 의약품안전나라 · 약학정보원 복약지도',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc', 'products-health-hangover'],
    seoSummary:
      'GenRank 1위 숙취해소제 상쾌환과 1위 두통약 타이레놀을 음주 전후 함께 복용하면 안 되는 이유와 대처법.',
  },
  {
    id: 'rule-apap-duplicate',
    slug: 'tylenol-and-cold-medicine',
    title: '타이레놀 + 종합감기약(판콜·판피린·콜대원) 성분 중복',
    pairLabelA: '타이레놀 (아세트아미노펜)',
    pairLabelB: '종합감기약 (판콜·판피린)',
    tagA: 'acetaminophen',
    tagB: 'acetaminophen',
    severity: 'DUPLICATE',
    minGapHours: 6,
    headline: '아세트아미노펜 성분 중복: 하루 4,000mg을 모르고 넘기기 가장 쉬운 조합입니다',
    mechanism:
      '타이레놀(500mg)과 판콜·판피린·타이레놀 콜드(300~325mg)는 모두 아세트아미노펜이 주성분입니다. 감기약에 두통약을 얹어 먹으면 일일 허용량을 초과해 간독성을 유발할 수 있습니다.',
    patientAction:
      '두 제품을 동시에 복용하지 말고 하나로 통일하세요. 꼭 교차 복용이 필요하면 아세트아미노펜이 없는 계열인지 약사와 확인하고 1일 총량 4,000mg 이하를 지키세요.',
    pharmacistQuestion:
      '지금 먹는 종합감기약에 아세트아미노펜이 몇 mg 들어 있는지, 열이 안 내릴 때 교차 복용할 약이 무엇인지 알려주세요.',
    sourceName: '식약처 DUR 효능군·동일성분 중복 고시',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary:
      'AI가 함께 추천하는 타이레놀과 판콜·판피린을 동시 복용할 때 생기는 아세트아미노펜 과다 복용 위험과 하루 한도 계산.',
  },
  {
    id: 'rule-warfarin-ginseng',
    slug: 'warfarin-and-red-ginseng',
    title: '항응고제(와파린·엘리퀴스) + 홍삼(정관장)',
    pairLabelA: '항응고제 (와파린 등)',
    pairLabelB: '홍삼 (정관장 등)',
    tagA: 'warfarin',
    tagB: 'red_ginseng',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '항응고제와 홍삼 병용 시 약효(INR) 변동과 출혈·혈전 위험이 보고됩니다',
    mechanism:
      '홍삼의 진세노사이드 성분은 혈소판 응집을 억제하는 동시에 와파린의 간 대사를 교란해 항응고 수치를 예측 불가능하게 흔들 수 있습니다.',
    patientAction:
      '항응고제를 복용 중이라면 홍삼 제품 시작·중단 전 반드시 담당 의사와 상의하세요. 임의로 함께 복용하지 마세요.',
    pharmacistQuestion:
      '와파린(또는 NOAC 항응고제) 복용 중인데 선물 받은 홍삼을 먹어도 안전한가요?',
    sourceName: '약학정보원(KPIC) · 식약처 건강기능식품 섭취 주의',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9029',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      'GenRank 비타민·영양제 1위 정관장 홍삼과 와파린 등 항응고제 병용 시 출혈·INR 변동 위험 분석.',
  },
  {
    id: 'rule-warfarin-omega3',
    slug: 'warfarin-and-omega3',
    title: '항응고제·아스피린 + 오메가3',
    pairLabelA: '항응고제 · 저용량 아스피린',
    pairLabelB: '오메가3 (알티지 EPA·DHA)',
    tagA: 'antithrombotic',
    tagB: 'omega3',
    severity: 'CAUTION',
    minGapHours: 24,
    headline: '혈전약·아스피린에 고용량 오메가3를 더하면 멍·코피 등 출혈 경향이 커질 수 있습니다',
    mechanism:
      '오메가3(EPA/DHA) 역시 혈소판 응집을 약하게 억제해 항응고제·항혈소판제와 겹치면 지혈 시간이 길어질 수 있습니다. 특히 수술·발치 전 주의가 필요합니다.',
    patientAction:
      '잇몸 출혈, 잦은 멍, 코피가 생기는지 확인하고, 치과·수술 예정이거나 하루 2g 이상 고함량이라면 담당 의사에게 복용 사실을 꼭 알리세요.',
    pharmacistQuestion:
      '아스피린(또는 항응고제)과 이 오메가3 함량을 매일 같이 먹어도 출혈 위험이 괜찮을까요?',
    sourceName: '식약처 건강기능식품(EPA·DHA) 섭취 시 주의사항',
    sourceUrl: 'https://www.foodsafetykorea.go.kr',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '혈전예방약·아스피린 복용 중 AI 추천 오메가3를 추가할 때 확인해야 할 출혈 위험과 의사 상담 포인트.',
  },
  {
    id: 'rule-aspirin-ginseng',
    slug: 'aspirin-and-red-ginseng',
    title: '저용량 아스피린 + 홍삼(정관장)',
    pairLabelA: '저용량 아스피린',
    pairLabelB: '홍삼 (정관장 등)',
    tagA: 'antiplatelet',
    tagB: 'red_ginseng',
    severity: 'CAUTION',
    minGapHours: 24,
    headline: '아스피린과 홍삼은 둘 다 혈소판 응집 억제 작용이 있어 출혈 주의가 필요합니다',
    mechanism:
      '식약처 홍삼 기능성 원료 주의사항에도 당뇨치료제 및 혈액항응고제 복용 시 섭취에 주의하도록 명시되어 있습니다.',
    patientAction:
      '아스피린프로텍트 복용 중 홍삼을 장기 섭취할 경우 멍·위장 출혈 징후를 관찰하고, 수술·내시경 1~2주 전에는 홍삼을 중단하세요.',
    pharmacistQuestion:
      '아스피린 100mg을 매일 먹고 있는데 홍삼을 함께 복용해도 될까요?',
    sourceName: '식약처 건강기능식품(홍삼) 공식 주의사항',
    sourceUrl: 'https://www.foodsafetykorea.go.kr',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '아스피린과 정관장 홍삼을 함께 먹을 때 주의해야 할 혈소판 억제 중복과 내시경·수술 전 중단 기준.',
  },
  {
    id: 'rule-aspirin-nsaid',
    slug: 'aspirin-and-ibuprofen',
    title: '저용량 아스피린 + 이부프로펜·나프록센(부루펜·탁센)',
    pairLabelA: '저용량 아스피린 (심혈관 예방)',
    pairLabelB: 'NSAIDs 진통제 (부루펜·탁센)',
    tagA: 'antiplatelet',
    tagB: 'nsaid',
    severity: 'DANGER',
    minGapHours: 8,
    headline: '부루펜 같은 소염진통제가 아스피린의 심혈관 보호 효과를 막고 위장 출혈을 키웁니다',
    mechanism:
      '이부프로펜·나프록센이 혈소판의 COX-1 결합 부위를 먼저 점유해 아스피린의 항혈소판 효과를 방해하며, 두 약 모두 위점막을 손상시켜 출혈 위험을 높입니다.',
    patientAction:
      '저용량 아스피린 복용 중 진통제가 필요하다면 반드시 약사·의사와 상의하세요. 불가피하게 복용 시 아스피린 복용 최소 30분~2시간 후 또는 8시간 간격을 두어야 합니다.',
    pharmacistQuestion:
      '매일 아스피린프로텍트를 먹고 있는데 두통·근육통이 있을 때 어떤 진통제를 써야 안전한가요?',
    sourceName: '식약처 DUR · FDA 아스피린-이부프로펜 상호작용 권고',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary:
      '심혈관 예방 아스피린과 부루펜·탁센 등 NSAIDs 진통제 병용 시 약효 상쇄와 위장 출혈 위험.',
  },
  {
    id: 'rule-warfarin-nsaid',
    slug: 'warfarin-and-nsaid',
    title: '항응고제(와파린) + NSAIDs 진통제(부루펜·탁센)',
    pairLabelA: '항응고제 (와파린 등)',
    pairLabelB: 'NSAIDs 진통제 (부루펜·탁센)',
    tagA: 'antithrombotic',
    tagB: 'nsaid',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '항응고제와 소염진통제 병용은 위장관 출혈 위험을 크게 높이는 대표적 금기 조합입니다',
    mechanism:
      'NSAIDs가 위장 점막 보호 인자를 억제하는 동시에 항응고제가 지혈을 지연시켜 심각한 위장 출혈을 유발할 수 있습니다.',
    patientAction:
      '항응고제 복용 중 부루펜·탁센·이지엔 같은 소염진통제를 임의로 사 먹지 마세요. 진통제가 필요하면 의사 처방을 받으세요.',
    pharmacistQuestion:
      '항응고제 복용 중에 먹을 수 있는 안전한 진통제나 외용 파스가 무엇인지 확인해 주세요.',
    sourceName: '식약처 DUR 병용주의 · 약학정보원',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9029',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary:
      '와파린·항응고제 복용자가 AI 추천 소염진통제(부루펜·탁센)를 피해야 하는 의학적 근거.',
  },
  {
    id: 'rule-bp-decongestant',
    slug: 'blood-pressure-and-cold-medicine',
    title: '혈압약 + 종합감기약(판콜·판피린 · 비충혈제거제)',
    pairLabelA: '혈압약',
    pairLabelB: '종합감기약 (판콜·판피린)',
    tagA: 'antihypertensive',
    tagB: 'decongestant',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '코막힘 성분(메틸에페드린·슈도에페드린)이 혈관을 수축시켜 혈압약 효과를 떨어뜨립니다',
    mechanism:
      '판콜·판피린 등 종합감기약에 들어 있는 교감신경흥분제(비충혈제거제)는 말초 혈관을 수축시켜 혈압을 올리고 심박수를 빠르게 만듭니다.',
    patientAction:
      '고혈압 환자는 종합감기약을 사기 전 약사에게 "혈압약 복용 중"이라고 말하고, 비충혈제거제가 빠진 단일 성분 감기약을 고르세요.',
    pharmacistQuestion:
      '혈압약을 먹고 있습니다. 메틸에페드린·슈도에페드린이 빠진 감기약으로 바꿔 주실 수 있나요?',
    sourceName: '식약처 의약품안전나라 · 대한고혈압학회 복약 주의',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary:
      '혈압약 복용 중 AI 추천 1~4위 종합감기약(판피린큐·판콜)을 먹으면 혈압이 오르는 이유와 대안.',
  },
  {
    id: 'rule-bp-nsaid',
    slug: 'blood-pressure-and-nsaid',
    title: '혈압약(ARB/ACE) + 소염진통제(부루펜·탁센)',
    pairLabelA: '혈압약 (ARB/ACE 억제제)',
    pairLabelB: 'NSAIDs 소염진통제',
    tagA: 'arb_acei',
    tagB: 'nsaid',
    severity: 'CAUTION',
    minGapHours: 12,
    headline: '혈압약과 소염진통제를 자주 함께 먹으면 혈압 조절이 흔들리고 신장에 부담이 쌓입니다',
    mechanism:
      'NSAIDs는 신장의 프로스타글란딘 합성을 억제해 나트륨·수분 저류를 일으키고, 혈압약(특히 ARB/이뇨제)과 겹치면 신기능 저하 위험이 높아집니다.',
    patientAction:
      '단기 복용이라도 3일 이상 연용을 피하고, 혈압이 평소보다 오르거나 몸이 붓는지 확인하세요. 관절·근육통이 잦다면 의사에게 안전한 대안을 받으세요.',
    pharmacistQuestion:
      '발사르탄/로사르탄 계열 혈압약을 먹고 있는데, 이 소염진통제를 며칠간 먹어도 신장·혈압에 괜찮을까요?',
    sourceName: '약학정보원(KPIC) 고혈압약 상호작용',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=143',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary:
      '혈압약(ARB)과 부루펜·탁센 병용 시 신장 부담 및 혈압 상승 메커니즘 정리.',
  },
  {
    id: 'rule-bp-caffeine',
    slug: 'blood-pressure-and-energy-drink',
    title: '혈압약 + 고카페인(몬스터·레드불·커피)',
    pairLabelA: '혈압약',
    pairLabelB: '고카페인 음료 · 커피',
    tagA: 'antihypertensive',
    tagB: 'caffeine_high',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '혈압약 직후 고카페인 음료는 일시적 혈압 급등과 두근거림을 유발할 수 있습니다',
    mechanism:
      '카페인(특히 에너지드링크 1캔 100~150mg)은 아데노신 수용체를 차단해 단기적으로 수축기 혈압을 높이고 심박수를 자극합니다.',
    patientAction:
      '혈압약 복용 후 최소 2시간 이상 띄우고, 에너지드링크는 가급적 피하며 하루 총 카페인을 200mg 이하로 줄이는 것이 안전합니다.',
    pharmacistQuestion:
      '아침 혈압약 복용 후 커피는 몇 시간 뒤에 마시는 게 혈압 변동이 가장 적을까요?',
    sourceName: '대한고혈압학회 · 식약처 카페인 섭취 권고',
    sourceUrl: 'https://www.foodsafetykorea.go.kr',
    relatedCategoryKeys: ['products-food-energy-drinks', 'products-food-coffee'],
    seoSummary:
      '혈압약 복용 시간과 커피·몬스터 에너지드링크의 안전한 시간 간격 가이드.',
  },
  {
    id: 'rule-bp-alcohol',
    slug: 'blood-pressure-and-alcohol',
    title: '혈압약 + 술(맥주·와인)',
    pairLabelA: '혈압약',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'antihypertensive',
    tagB: 'alcohol',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '혈압약과 술이 겹치면 갑작스런 어지럼증(기립성 저혈압)과 낙상 위험이 커집니다',
    mechanism:
      '알코올의 급성 혈관 확장 작용이 혈압약의 강압 효과와 중첩되어 일시적으로 혈압이 급락하거나, 반대로 다음 날 반동성 고혈압을 유발합니다.',
    patientAction:
      '혈압약 복용 중 과음을 피하고, 술을 마셨다면 일어설 때 천천히 움직이며 혈압약을 임의로 거르거나 두 배로 먹지 마세요.',
    pharmacistQuestion:
      '회식 자리에서 술을 소량 마셔야 할 때 혈압약 복용 시간을 어떻게 조절해야 할까요?',
    sourceName: '식약처 의약품안전나라 (혈압약 복용 주의)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-food-beer', 'products-food-wine'],
    seoSummary:
      '혈압약과 맥주·와인 병용 시 기립성 저혈압 및 반동성 혈압 상승 위험 안내.',
  },
  {
    id: 'rule-diabetes-ginseng',
    slug: 'diabetes-and-red-ginseng',
    title: '당뇨약(메트포르민 등) + 홍삼(정관장)',
    pairLabelA: '당뇨약',
    pairLabelB: '홍삼 (정관장 등)',
    tagA: 'antidiabetic',
    tagB: 'red_ginseng',
    severity: 'CAUTION',
    minGapHours: 24,
    headline: '당뇨약과 홍삼을 함께 먹으면 예상치 못한 저혈당이나 제품 당분으로 혈당 변동이 생길 수 있습니다',
    mechanism:
      '홍삼 자체는 혈당 강하 보조 작용이 있어 당뇨약과 겹치면 저혈당 위험을 높이고, 반대로 액상·절편 형태 제품은 당류 함량으로 식후 혈당을 올릴 수 있습니다.',
    patientAction:
      '식약처 홍삼 주의사항에 따라 당뇨약 복용 중이라면 원료 당류 함량을 확인하고, 복용 초반 1~2주간 공복·식후 혈당을 더 자주 측정하세요.',
    pharmacistQuestion:
      '당뇨약을 먹고 있는데 무당 홍삼 농축액을 추가해도 저혈당 위험이 없을까요?',
    sourceName: '식약처 건강기능식품(홍삼) 공식 주의사항',
    sourceUrl: 'https://www.foodsafetykorea.go.kr',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '당뇨약과 정관장 홍삼을 함께 복용할 때 확인해야 할 저혈당 및 당류 함량 주의사항.',
  },
  {
    id: 'rule-metformin-alcohol',
    slug: 'metformin-and-alcohol',
    title: '당뇨약(메트포르민) + 술(맥주·와인)',
    pairLabelA: '당뇨약 (메트포르민)',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'metformin',
    tagB: 'alcohol',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '메트포르민과 과음이 겹치면 드물지만 치명적인 유산산증과 야간 저혈당 위험이 높아집니다',
    mechanism:
      '알코올이 간의 포도당 신생과 젖산 대사를 억제해 메트포르민 복용자에서 젖산 축적(유산산증)과 지연성 저혈당 위험을 증가시킵니다.',
    patientAction:
      '공복 음주와 폭음을 피하고, 음주 후 심한 근육통·호흡곤란·어지럼증이 나타나면 즉시 진료를 받으세요.',
    pharmacistQuestion:
      '메트포르민 복용 중 불가피한 회식 날 식사와 복약 관리를 어떻게 해야 안전할까요?',
    sourceName: '식약처 의약품안전나라 (메트포르민 경고)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-food-beer', 'products-food-wine'],
    seoSummary:
      '메트포르민 당뇨약과 맥주·와인 병용 시 발생하는 유산산증 및 야간 저혈당 위험 가이드.',
  },
  {
    id: 'rule-thyroid-mineral',
    slug: 'thyroid-and-multivitamin',
    title: '갑상선약(씬지로이드) + 종합비타민(센트룸)·철분·칼슘',
    pairLabelA: '갑상선약 (씬지로이드)',
    pairLabelB: '종합비타민 (센트룸 등)',
    tagA: 'levothyroxine',
    tagB: 'multivitamin_mineral',
    severity: 'SPACING',
    minGapHours: 4,
    headline: '종합비타민 속 철분·칼슘이 갑상선약과 결합해 약효 흡수를 크게 떨어뜨립니다',
    mechanism:
      '철분·칼슘·마그네슘 같은 다가 양이온이 장에서 레보티록신과 불용성 복합체를 만들어 체내 흡수를 방해합니다.',
    patientAction:
      '갑상선약은 기상 직후 공복에 먼저 먹고, 센트룸 같은 종합비타민은 최소 4시간 뒤(점심 식후 12:30 이후)로 확실히 띄워 복용하세요.',
    pharmacistQuestion:
      '아침 7시에 씬지로이드를 먹는데 점심 12시 30분에 종합비타민을 먹으면 흡수가 방해되지 않을까요?',
    sourceName: '약학정보원(KPIC) 레보티록신 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8789',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '갑상선호르몬약 씬지로이드와 GenRank 상위 센트룸 종합비타민 사이 4시간 간격이 필수인 이유.',
  },
  {
    id: 'rule-thyroid-coffee',
    slug: 'thyroid-and-coffee',
    title: '갑상선약(씬지로이드) + 커피(스타벅스 등)',
    pairLabelA: '갑상선약 (씬지로이드)',
    pairLabelB: '커피 (아메리카노·라떼)',
    tagA: 'levothyroxine',
    tagB: 'caffeine_high',
    severity: 'SPACING',
    minGapHours: 1,
    headline: '모닝커피와 함께 삼킨 갑상선약은 흡수율이 최대 30% 이상 떨어질 수 있습니다',
    mechanism:
      '커피의 산성 성분과 카페인이 레보티록신의 장 흡수를 저해하며, 라떼처럼 우유(칼슘)가 섞이면 흡수 방해가 더 커집니다.',
    patientAction:
      '갑상선약은 반드시 맹물로 복용하고, 아메리카노는 최소 1시간 뒤, 카페라떼(우유 포함)는 4시간 뒤 마시는 것이 안전합니다.',
    pharmacistQuestion:
      '아침에 씬지로이드 복용 후 블랙커피와 라떼 각각 몇 시간 뒤부터 마셔도 괜찮을까요?',
    sourceName: '약학정보원(KPIC) · 갑상선학회 복약 가이드',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8789',
    relatedCategoryKeys: ['products-food-coffee'],
    seoSummary:
      '아침 공복 갑상선약과 스타벅스 커피(아메리카노/라떼)의 정확한 복용 간격 안내.',
  },
  {
    id: 'rule-thyroid-dairy',
    slug: 'thyroid-and-milk',
    title: '갑상선약(씬지로이드) + 우유·요거트(유제품)',
    pairLabelA: '갑상선약 (씬지로이드)',
    pairLabelB: '우유 · 요거트 · 두유',
    tagA: 'levothyroxine',
    tagB: 'dairy_calcium',
    severity: 'SPACING',
    minGapHours: 4,
    headline: '우유·요거트의 칼슘이 갑상선호르몬약의 장 흡수를 방해합니다',
    mechanism:
      '우유 1컵(약 200mg 칼슘)이 레보티록신과 장 내에서 결합해 혈중 갑상선호르몬 농도를 일정하게 유지하기 어렵게 만듭니다.',
    patientAction:
      '갑상선약 복용 후 유제품·칼슘 강화 두유는 최소 4시간 간격을 두세요.',
    pharmacistQuestion:
      '아침 식사를 요거트나 우유로 해결하는 편인데, 갑상선약을 취침 전 공복으로 옮겨도 될까요?',
    sourceName: '약학정보원(KPIC) 레보티록신 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8789',
    relatedCategoryKeys: ['products-food-dairy'],
    seoSummary:
      '갑상선약과 서울우유·매일유업 등 유제품 칼슘의 흡수 방해 및 4시간 간격 복약 스케줄.',
  },
  {
    id: 'rule-antibiotic-dairy',
    slug: 'antibiotic-and-milk',
    title: '퀴놀론·테트라사이클린 항생제 + 우유·종합비타민(칼슘·철분)',
    pairLabelA: '항생제 (시프로플록사신 등)',
    pairLabelB: '우유 · 종합비타민 (미네랄)',
    tagA: 'antibiotic_chelate',
    tagB: 'dairy_calcium',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '우유나 종합비타민과 함께 먹은 항생제는 체내 흡수율이 반 토막 날 수 있습니다',
    mechanism:
      '칼슘·철분·마그네슘·아연 이온이 항생제 분자와 킬레이트(착화합물)를 형성해 그대로 배출되므로 감염 치료가 지연됩니다.',
    patientAction:
      '항생제 복용 전후 최소 2시간(테트라사이클린·종합비타민은 2~4시간) 동안 우유·요거트·센트룸 등 미네랄 제품을 띄워 드세요.',
    pharmacistQuestion:
      '처방받은 항생제가 우유나 종합비타민과 시간 간격을 둬야 하는 계열인지 확인해 주세요.',
    sourceName: '식약처 의약품안전나라 (항생제-우유 상호작용)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-food-dairy', 'products-health-vitamins'],
    seoSummary:
      '항생제 복용 중 서울우유·센트룸 종합비타민을 같이 먹으면 약효가 떨어지는 킬레이트 원리와 2~4시간 간격표.',
  },
  {
    id: 'rule-antibiotic-mineral',
    slug: 'antibiotic-and-multivitamin',
    title: '항생제 + 종합비타민(센트룸 · 미네랄)',
    pairLabelA: '항생제 (퀴놀론·테트라사이클린)',
    pairLabelB: '종합비타민 (센트룸 등)',
    tagA: 'antibiotic_chelate',
    tagB: 'multivitamin_mineral',
    severity: 'SPACING',
    minGapHours: 4,
    headline: '종합비타민의 아연·철분·마그네슘이 항생제 흡수를 막아 치료 기간이 길어집니다',
    mechanism:
      '다가 금속 이온이 항생제와 장 내에서 결합(킬레이트)하여 혈중 항생제 농도를 치료 기준 이하로 낮춥니다.',
    patientAction:
      '항생제를 먹는 기간에는 종합비타민을 항생제와 최소 4시간 이상 떨어뜨려 복용하거나 잠시 중단하세요.',
    pharmacistQuestion:
      '항생제 복용 기간 동안 종합비타민은 잠시 쉬는 게 나을까요, 아니면 4시간 띄워 먹으면 될까요?',
    sourceName: '식약처 의약품안전나라 · 약학정보원',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '항생제와 종합비타민(센트룸) 동시 복용 시 킬레이트 흡수 저하와 안전 시간표.',
  },
  {
    id: 'rule-antibiotic-probiotics',
    slug: 'antibiotic-and-probiotics',
    title: '항생제 + 유산균(락토핏 · 덴마크 유산균)',
    pairLabelA: '항생제',
    pairLabelB: '유산균 (락토핏 등)',
    tagA: 'antibiotic',
    tagB: 'probiotics',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '항생제와 유산균을 한입에 삼키면 항생제가 유산균까지 죽여 버립니다',
    mechanism:
      '항생제는 장내 유해균뿐 아니라 프로바이오틱스 생균까지 사멸시키므로 동시에 먹으면 유산균 효과가 크게 떨어집니다.',
    patientAction:
      '항생제를 먼저 복용하고 최소 2시간 뒤에 유산균을 챙겨 드세요. 항생제 유발 설사 예방에 가장 효과적인 간격입니다.',
    pharmacistQuestion:
      '항생제 복용 2시간 뒤에 유산균을 먹는 스케줄로 맞추면 장 보호에 도움이 될까요?',
    sourceName: '약학정보원(KPIC) 항생제·유산균 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9088',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary:
      '항생제와 GenRank 인기 유산균(락토핏 골드·덴마크 유산균)을 2시간 띄워 먹어야 하는 이유.',
  },
  {
    id: 'rule-iron-coffee',
    slug: 'iron-and-coffee-tea',
    title: '철분제·종합비타민 + 커피·녹차(스타벅스·오설록)',
    pairLabelA: '철분제 (빈혈약)',
    pairLabelB: '커피 · 녹차 (타닌·카페인)',
    tagA: 'iron_high',
    tagB: 'caffeine_high',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '커피·녹차의 타닌이 철분과 엉겨 붙어 철분 흡수율을 60% 이상 떨어뜨립니다',
    mechanism:
      '커피·녹차·홍차의 폴리페놀·타닌 성분이 장에서 철분과 불용성 결합을 형성해 빈혈 개선 효과를 크게 감소시킵니다.',
    patientAction:
      '철분제는 커피·녹차와 최소 2시간 간격을 두고, 대신 물이나 비타민C가 풍부한 음료와 함께 드세요.',
    pharmacistQuestion:
      '철분제 흡수를 높이면서 위장 불편을 줄이는 가장 좋은 복용 시간대는 언제인가요?',
    sourceName: '약학정보원(KPIC) 철분제 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8736',
    relatedCategoryKeys: ['products-food-coffee', 'products-food-tea'],
    seoSummary:
      '빈혈약·철분제와 스타벅스 커피·오설록 녹차 병용 시 타닌 흡수 방해와 2시간 간격 가이드.',
  },
  {
    id: 'rule-iron-tea',
    slug: 'iron-and-green-tea',
    title: '철분제 + 녹차·홍차(오설록·트와이닝)',
    pairLabelA: '철분제 (빈혈약)',
    pairLabelB: '녹차 · 홍차 (타닌)',
    tagA: 'iron_high',
    tagB: 'tea_tannin',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '녹차·홍차의 타닌은 커피보다도 철분 흡수를 강하게 방해합니다',
    mechanism:
      '차류의 카테킨·타닌 성분이 비헴철과 결합해 장 점막 흡수를 차단합니다.',
    patientAction:
      '철분제 복용 전후 최소 2시간 동안 녹차·홍차·보이차를 피하세요.',
    pharmacistQuestion:
      '녹차나 홍차를 즐겨 마시는데 철분제를 저녁이나 공복으로 옮기면 흡수율이 좋아질까요?',
    sourceName: '약학정보원(KPIC) 철분제 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8736',
    relatedCategoryKeys: ['products-food-tea'],
    seoSummary: '철분제와 녹차·홍차의 타닌 결합 메커니즘과 안전 복용 간격.',
  },
  {
    id: 'rule-warfarin-tea',
    slug: 'warfarin-and-green-tea',
    title: '항응고제(와파린) + 녹차(오설록 등 비타민K)',
    pairLabelA: '항응고제 (와파린)',
    pairLabelB: '녹차 (비타민K 함유)',
    tagA: 'warfarin',
    tagB: 'tea_tannin',
    severity: 'CAUTION',
    minGapHours: 24,
    headline: '녹차 잎에 들어 있는 비타민K를 갑자기 많이 마시면 와파린 약효가 줄어들 수 있습니다',
    mechanism:
      '와파린은 비타민K 의존성 응고인자를 억제하는 약이므로, 녹차 농축액·말차 등을 다량 섭취하면 약효(INR)가 떨어질 수 있습니다.',
    patientAction:
      '연하게 우린 차를 매일 일정한 소량만 마시는 것은 가능하지만, 진한 말차·녹차 추출물 보충제는 피하고 의사에게 알리세요.',
    pharmacistQuestion:
      '와파린 복용 중 하루에 녹차 1잔 정도는 일정하게 마셔도 INR 수치에 영향이 없을까요?',
    sourceName: '약학정보원(KPIC) 와파린 식이 가이드',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=9029',
    relatedCategoryKeys: ['products-food-tea'],
    seoSummary: '와파린 복용자와 오설록 녹차·말차 속 비타민K 길항 작용 안내.',
  },
  {
    id: 'rule-sleep-alcohol',
    slug: 'sleeping-pill-and-alcohol',
    title: '수면제·항불안제 + 술(맥주·와인)',
    pairLabelA: '수면제 · 항불안제',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'cns_depressant',
    tagB: 'alcohol',
    severity: 'DANGER',
    minGapHours: 24,
    headline: '수면제와 술을 함께 삼키면 호흡억제·기억상실·수면 중 이상행동 위험이 급증합니다',
    mechanism:
      '알코올과 졸피뎀·벤조디아제핀 계열 약물은 모두 뇌의 GABA 수용체를 강하게 억제해 중추신경 억제 효과가 상승 작용을 일으킵니다.',
    patientAction:
      '술을 마신 날 밤에는 수면제·항불안제를 절대 복용하지 마세요. 불면이 심해도 약과 술을 절대 함께 쓰지 마세요.',
    pharmacistQuestion:
      '저녁에 술을 한두 잔 마신 날에는 처방받은 수면제를 건너뛰는 게 원칙인가요?',
    sourceName: '식약처 DUR · 의약품안전나라 (향정신성 약물 경고)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-food-beer', 'products-food-wine'],
    seoSummary: '졸피뎀·항불안제와 맥주·와인 병용 시 중추신경·호흡 억제 금기 경고.',
  },
  {
    id: 'rule-sleep-antihistamine',
    slug: 'sleeping-pill-and-cold-allergy',
    title: '수면제·항불안제 + 감기약·비염약(지르텍·판콜)',
    pairLabelA: '수면제 · 항불안제',
    pairLabelB: '감기약 · 비염약 (항히스타민)',
    tagA: 'cns_depressant',
    tagB: 'antihistamine',
    severity: 'DANGER',
    minGapHours: 12,
    headline: '수면제와 감기·비염약의 항히스타민이 겹치면 다음 날 아침까지 극심한 졸음·낙상 위험이 생깁니다',
    mechanism:
      '클로르페니라민·세티리진 등 항히스타민 성분과 수면제가 중추신경 진정 효과를 중첩시켜 인지 저하·운전 사고·어르신 낙상 위험을 키웁니다.',
    patientAction:
      '수면제 복용 중이라면 감기·비염약 구매 시 반드시 "졸음 적은 비진정성 약" 여부를 약사에게 확인하고 다음 날 운전을 피하세요.',
    pharmacistQuestion:
      '수면제를 복용 중인데, 졸음 부작용이 겹치지 않는 비염약이나 감기약이 있을까요?',
    sourceName: '식약처 DUR · 약학정보원 항히스타민 복약지도',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary: '수면제 복용 중 지르텍·판콜·판피린큐 병용 시 과진정 위험과 약사 상담법.',
  },
  {
    id: 'rule-antihistamine-duplicate',
    slug: 'allergy-and-cold-medicine',
    title: '비염약(지르텍) + 종합감기약(판콜·판피린) 효능군 중복',
    pairLabelA: '비염약 (지르텍 등)',
    pairLabelB: '종합감기약 (판콜·판피린)',
    tagA: 'antihistamine',
    tagB: 'antihistamine',
    severity: 'DUPLICATE',
    minGapHours: 12,
    headline: '비염약과 종합감기약 모두 항히스타민이 들어 있어 졸음·입마름·배뇨장애가 배가 됩니다',
    mechanism:
      '판콜·판피린큐 같은 종합감기약에는 콧물 완화용 항히스타민(클로르페니라민)이 이미 포함되어 있어 지르텍과 효능군이 중복됩니다.',
    patientAction:
      '비염약을 이미 먹었다면 종합감기약 대신 증상별 단일제(해열제 등)만 추가하는 것이 안전합니다.',
    pharmacistQuestion:
      '지르텍을 매일 먹는데 감기 기운이 있습니다. 항히스타민이 중복되지 않는 감기약을 골라 주세요.',
    sourceName: '식약처 DUR 효능군중복 주의',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary: 'GenRank 상위 지르텍과 판피린큐·판콜 동시 복용 시 항히스타민 중복 부작용.',
  },
  {
    id: 'rule-antihistamine-alcohol',
    slug: 'allergy-and-alcohol',
    title: '비염약·종합감기약(항히스타민) + 술(맥주·와인)',
    pairLabelA: '비염약 · 종합감기약',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'antihistamine',
    tagB: 'alcohol',
    severity: 'CAUTION',
    minGapHours: 12,
    headline: '비염약·감기약과 술이 만나면 평소보다 훨씬 빠르게 졸리고 집중력이 떨어집니다',
    mechanism:
      '항히스타민제와 알코올이 모두 중추신경을 억제해 졸음·현기증·반응속도 저하가 크게 증폭됩니다.',
    patientAction:
      '비염약·감기약을 먹은 날은 음주를 피하고, 음주 예정이라면 복용 시점과 운전 여부를 반드시 조절하세요.',
    pharmacistQuestion:
      '지르텍 복용 후 몇 시간 뒤에 음주해도 졸음 부작용이 겹치지 않을까요?',
    sourceName: '식약처 의약품안전나라 (항히스타민제 주의)',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc', 'products-food-beer', 'products-food-wine'],
    seoSummary: '지르텍·감기약과 맥주·와인 병용 시 중추신경 억제 및 졸음 증폭 주의.',
  },
  {
    id: 'rule-caffeine-stack',
    slug: 'cold-medicine-and-energy-drink',
    title: '종합감기약(카페인 함유) + 에너지드링크·커피(몬스터·스타벅스)',
    pairLabelA: '종합감기약 (판콜·판피린)',
    pairLabelB: '커피 · 에너지드링크 (몬스터)',
    tagA: 'decongestant',
    tagB: 'caffeine_high',
    severity: 'SPACING',
    minGapHours: 3,
    headline: '감기약 속 카페인·교감신경흥분제에 에너지드링크가 겹치면 가슴 두근거림·불면이 심해집니다',
    mechanism:
      '판콜·판피린(카페인 30mg + 메틸에페드린)에 스타벅스 커피(150mg)나 몬스터 에너지(120mg)를 얹으면 심박수 상승·손떨림·위장 장애가 쉽게 나타납니다.',
    patientAction:
      '감기약 복용 중에는 에너지드링크를 피하고, 커피는 최소 3시간 띄워 하루 총 카페인이 400mg을 넘지 않게 조절하세요.',
    pharmacistQuestion:
      '카페인이 들어 있지 않은 감기약으로 바꾸면 커피를 마실 때 덜 두근거릴까요?',
    sourceName: '식약처 의약품안전나라 · 카페인 일일 섭취 권고 (400mg)',
    sourceUrl: 'https://www.foodsafetykorea.go.kr',
    relatedCategoryKeys: ['products-health-otc', 'products-food-energy-drinks', 'products-food-coffee'],
    seoSummary: '판콜·판피린큐와 몬스터 에너지·스타벅스 커피 병용 시 카페인 및 교감신경 자극 주의.',
  },
  {
    id: 'rule-creatine-nsaid',
    slug: 'creatine-and-ibuprofen',
    title: '크레아틴 보충제 + 소염진통제(부루펜·탁센)',
    pairLabelA: '크레아틴 (스포츠 보충제)',
    pairLabelB: 'NSAIDs 진통제 (부루펜·탁센)',
    tagA: 'creatine_protein',
    tagB: 'nsaid',
    severity: 'CAUTION',
    minGapHours: 6,
    headline: '운동 후 근육통으로 크레아틴과 소염진통제를 습관적으로 같이 먹으면 신장 부담이 커집니다',
    mechanism:
      '고강도 운동으로 탈수된 상태에서 NSAIDs가 신장 혈류를 줄이면, 크레아틴 대사물 배설과 맞물려 신장 스트레스를 높일 수 있습니다.',
    patientAction:
      '운동 후 충분한 물(하루 2L 이상)을 마시고, 부루펜·탁센 같은 소염진통제를 운동 전후 습관적으로 연용하지 마세요.',
    pharmacistQuestion:
      '크레아틴을 매일 섭취 중인데 근육통이 있을 때 안전한 진통제나 외용 파스 기준을 알려주세요.',
    sourceName: '약학정보원(KPIC) · 스포츠의학 신장 안전 권고',
    sourceUrl: 'https://www.health.kr',
    relatedCategoryKeys: ['products-health-sports-nutrition', 'products-health-otc'],
    seoSummary: 'GenRank 상위 크레아틴 보충제와 부루펜·탁센 병용 시 탈수·신장 부담 주의사항.',
  },
  {
    id: 'rule-osteoporosis-dairy',
    slug: 'osteoporosis-and-calcium-coffee',
    title: '골다공증약(포사맥스) + 우유·종합비타민·커피',
    pairLabelA: '골다공증약 (비스포스포네이트)',
    pairLabelB: '우유 · 종합비타민 (칼슘)',
    tagA: 'bisphosphonate',
    tagB: 'dairy_calcium',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '골다공증약은 원래 흡수율이 1% 미만이라 우유·칼슘과 함께 삼키면 거의 흡수되지 않습니다',
    mechanism:
      '비스포스포네이트 성분은 우유의 칼슘이나 미네랄과 즉시 결합해 위장 흡수를 차단하며, 식도 점막에 머물면 식도염을 일으킬 수 있습니다.',
    patientAction:
      '기상 직후 맹물 한 컵으로만 복용하고 30분~1시간 동안 눕지 마세요. 우유·요거트·칼슘 영양제는 최소 2시간 뒤(점심/저녁)로 분리하세요.',
    pharmacistQuestion:
      '골다공증약 먹는 날 칼슘 영양제와 우유는 몇 시간 뒤에 먹는 게 가장 효과적인가요?',
    sourceName: '식약처 의약품안전나라 · 약학정보원 골다공증약 가이드',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8584',
    relatedCategoryKeys: ['products-food-dairy', 'products-health-vitamins'],
    seoSummary: '골다공증약 포사맥스와 서울우유·칼슘 종합비타민 간 필수 복용 간격.',
  },
  {
    id: 'rule-osteoporosis-mineral',
    slug: 'osteoporosis-and-multivitamin',
    title: '골다공증약 + 종합비타민(센트룸)',
    pairLabelA: '골다공증약 (포사맥스 등)',
    pairLabelB: '종합비타민 (센트룸)',
    tagA: 'bisphosphonate',
    tagB: 'multivitamin_mineral',
    severity: 'SPACING',
    minGapHours: 2,
    headline: '골다공증약과 종합비타민 미네랄을 같이 먹으면 약효가 사라집니다',
    mechanism:
      '센트룸 등 종합비타민의 칼슘·마그네슘·철분이 비스포스포네이트 흡수를 차단합니다.',
    patientAction:
      '아침 공복 골다공증약 복용 후 최소 2시간 이상 지나 점심 식후에 종합비타민을 드세요.',
    pharmacistQuestion:
      '골다공증약 복용일에는 종합비타민을 점심으로 옮기면 괜찮을까요?',
    sourceName: '약학정보원(KPIC) 골다공증약 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8584',
    relatedCategoryKeys: ['products-health-vitamins'],
    seoSummary: '골다공증약과 센트룸 종합비타민의 2시간 이상 분리 복약법.',
  },
  {
    id: 'rule-ppi-nsaid',
    slug: 'stomach-med-and-nsaid',
    title: '위장약·역류성식도염약 + 소염진통제(부루펜·탁센)',
    pairLabelA: '위장약 · 역류성식도염약',
    pairLabelB: 'NSAIDs 진통제 (부루펜·탁센)',
    tagA: 'ppi_acid',
    tagB: 'nsaid',
    severity: 'CAUTION',
    minGapHours: 6,
    headline: '위장이 약해 약을 먹는 상태에서 소염진통제는 속쓰림·위점막 손상을 악화시킬 수 있습니다',
    mechanism:
      'NSAIDs는 위점막 방어벽을 약화시키므로 역류성식도염이나 위염 병력이 있는 경우 반드시 식후 최소 용량으로만 써야 합니다.',
    patientAction:
      '부루펜·탁센을 공복에 먹지 말고, 속쓰림이 심하다면 위장 자극이 적은 성분으로 약사와 상의하세요.',
    pharmacistQuestion:
      '역류성식도염 약을 복용 중인데, 위장에 덜 부담되는 진통제를 추천해 주세요.',
    sourceName: '약학정보원(KPIC) 소화성궤양 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8820',
    relatedCategoryKeys: ['products-health-otc'],
    seoSummary: '위장약 복용자가 소염진통제 복용 시 확인해야 할 식후 수칙과 대안.',
  },
  {
    id: 'rule-statin-alcohol',
    slug: 'statin-and-alcohol',
    title: '고지혈증약(스타틴) + 술(맥주·와인)',
    pairLabelA: '고지혈증약 (스타틴)',
    pairLabelB: '맥주 · 와인 · 음주',
    tagA: 'statin',
    tagB: 'alcohol',
    severity: 'CAUTION',
    minGapHours: 24,
    headline: '고지혈증약과 과음이 반복되면 간수치 상승과 근육통 부작용 위험이 커집니다',
    mechanism:
      '스타틴과 알코올 모두 간에서 대사되므로 과음 시 간독성 위험이 높아지고 혈중 중성지방도 다시 오릅니다.',
    patientAction:
      '고지혈증약 복용 중 과음을 피하고, 이유 없는 심한 근육통이나 짙은 소변이 나타나면 바로 병원에 알리세요.',
    pharmacistQuestion:
      '스타틴을 저녁에 먹고 있는데 회식 날에도 평소대로 먹어야 하나요?',
    sourceName: '약학정보원(KPIC) 고지혈증 치료제 복약지도',
    sourceUrl: 'https://www.health.kr/Menu.PharmReview/View.asp?PharmReview_IDX=8571',
    relatedCategoryKeys: ['products-food-beer', 'products-food-wine'],
    seoSummary: '고지혈증약(리피토·크레스토)과 음주 병용 시 간수치·근육통 주의 가이드.',
  },
  {
    id: 'rule-nsaid-alcohol',
    slug: 'ibuprofen-and-alcohol',
    title: '소염진통제(부루펜·탁센·이지엔) + 술(음주·숙취)',
    pairLabelA: 'NSAIDs 소염진통제 (부루펜·탁센)',
    pairLabelB: '맥주 · 와인 · 음주·숙취',
    tagA: 'nsaid',
    tagB: 'alcohol',
    severity: 'CAUTION',
    minGapHours: 12,
    headline: '음주 후 소염진통제는 간독성은 덜하지만 위점막 자극과 위장 출혈 위험을 높입니다',
    mechanism:
      '알코올로 이미 자극된 위점막에 이부프로펜·나프록센 계열 NSAIDs가 겹치면 속쓰림·위염·위장 출혈 위험이 커집니다.',
    patientAction:
      '숙취 두통에는 먼저 충분한 물과 전해질을 보충하고, 불가피하게 소염진통제를 복용한다면 절대 공복에 먹지 말고 약사에게 위장 보호 필요 여부를 확인하세요.',
    pharmacistQuestion:
      '어제 음주를 해서 타이레놀은 피하려는데, 속이 쓰리지 않게 먹을 수 있는 두통약이 있을까요?',
    sourceName: '식약처 의약품안전나라 · 약학정보원 복약지도',
    sourceUrl: 'https://nedrug.mfds.go.kr/cntnts/230',
    relatedCategoryKeys: ['products-health-otc', 'products-food-beer'],
    seoSummary: '음주·숙취 두통에 부루펜·탁센 등 NSAIDs 복용 시 위점막 자극 주의와 안전한 복약 원칙.',
  },
];

export interface ScenarioPreset {
  id: string;
  label: string;
  moment: string;
  medIds: string[];
  matchKeywords: string[]; // resolved against real GenRank items
}

/**
 * 첫 화면에서 원클릭으로 즉시 바꿔 볼 수 있는 현실 복약 시나리오 4종
 */
export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'cold-office',
    label: '감기 몸살 출근 아침',
    moment: '혈압약 먹는 직장인이 감기 기운에 AI 1위 두통약·감기약·커피를 같이 챙긴 날',
    medIds: ['rx-bp-ccb'],
    matchKeywords: ['타이레놀', '판피린큐', '스타벅스'],
  },
  {
    id: 'parents-cabinet',
    label: '부모님 아침 약통',
    moment: '혈전약·당뇨약 드시는 부모님께 AI 1위 홍삼·오메가3·종합비타민을 사드린 날',
    medIds: ['rx-warfarin', 'rx-metformin'],
    matchKeywords: ['정관장', '오메가3', '센트룸'],
  },
  {
    id: 'after-drinking',
    label: '회식 다음 날 두통',
    moment: '어제 맥주와 숙취해소제를 마시고 다음 날 깨질 듯한 두통에 타이레놀을 집은 순간',
    medIds: ['rx-statin'],
    matchKeywords: ['상쾌환', '타이레놀', '아사히'],
  },
  {
    id: 'thyroid-antibiotic',
    label: '갑상선약 · 항생제 아침',
    moment: '공복 갑상선약·항생제 복용 중 유산균·우유·종합비타민·커피 시간표가 꼬인 날',
    medIds: ['rx-thyroid', 'rx-antibiotic-fq'],
    matchKeywords: ['센트룸', '락토핏', '서울우유', '스타벅스'],
  },
];
