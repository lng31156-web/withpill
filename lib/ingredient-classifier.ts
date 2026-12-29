import type { IngredientTag } from './withpill-types';

export interface ClassifiedProductMeta {
  tags: IngredientTag[];
  acetaminophenMg: number;
  caffeineMg: number;
  nsaidCount: number;
  defaultHour: number;
  servingLabel: string;
  ingredientSummary: string;
}

/**
 * Classifies any GenRank-ranked brand/product (from seed categories or live /entities/search)
 * into active pharmacological / nutritional ingredient tags and standard single-dose estimates.
 */
export function classifyGenRankProduct(
  name: string,
  categoryKey: string
): ClassifiedProductMeta {
  const n = name.toLowerCase();

  // --- OTC Medicines ---
  if (/타이레놀.*콜드|판콜|판피린|콜대원|모드콜|화이투벤|테라플루/.test(n)) {
    const hasCaffeine = /판콜|판피린|게보린/.test(n);
    return {
      tags: [
        'acetaminophen',
        'decongestant',
        'antihistamine',
        ...(hasCaffeine ? (['caffeine_high'] as IngredientTag[]) : []),
      ],
      acetaminophenMg: 300,
      caffeineMg: hasCaffeine ? 30 : 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1회 복용 (1병/2정)',
      ingredientSummary: hasCaffeine
        ? '아세트아미노펜 300mg · 무수카페인 30mg · 항히스타민 · 비충혈제거제'
        : '아세트아미노펜 300~325mg · 항히스타민 · 비충혈제거제',
    };
  }

  if (/타이레놀|타세놀|세토펜|아세트아미노펜|tylenol/.test(n)) {
    return {
      tags: ['acetaminophen'],
      acetaminophenMg: 500,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 9,
      servingLabel: '1회 1정 (500mg 기준)',
      ingredientSummary: '아세트아미노펜 500mg (해열·진통)',
    };
  }

  if (/부루펜|탁센|이지엔|애드빌|나프록센|이부프로펜|덱시부프로펜|맥시부펜|캐롤|advil|brufen/.test(n)) {
    return {
      tags: ['nsaid'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 1,
      defaultHour: 13,
      servingLabel: '1회 1정 (식후)',
      ingredientSummary: 'NSAIDs 소염진통제 (이부프로펜/나프록센 계열)',
    };
  }

  if (/게보린|펜잘/.test(n)) {
    return {
      tags: ['acetaminophen', 'caffeine_high', 'nsaid'],
      acetaminophenMg: 300,
      caffeineMg: 50,
      nsaidCount: 1,
      defaultHour: 13,
      servingLabel: '1회 1정',
      ingredientSummary: '아세트아미노펜 300mg · 무수카페인 50mg · 이소프로필안티피린',
    };
  }

  if (/지르텍|클라리틴|알레그라|코메키나|세티리진|비염/.test(n)) {
    return {
      tags: ['antihistamine'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 21,
      servingLabel: '1일 1회 1정 (취침 전 권장)',
      ingredientSummary: '항히스타민제 (세티리진/로라타딘 계열)',
    };
  }

  if (/베아제|훼스탈|까스활명수|활명수|소화/.test(n)) {
    return {
      tags: ['digestive_otc'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: '식후 1회',
      ingredientSummary: '소화효소제 · 가스제거 성분',
    };
  }

  if (/후시딘|마데카솔|에스로반|연고|파스/.test(n)) {
    return {
      tags: ['digestive_otc'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 20,
      servingLabel: '외용제 (국소 도포)',
      ingredientSummary: '국소 외용제 (경구 약물과 전신 상호작용 낮음)',
    };
  }

  // --- Vitamins & Supplements ---
  if (/정관장|홍삼|인삼|한삼인|천지인|ginseng/.test(n)) {
    return {
      tags: ['red_ginseng'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1일 1포 (아침 식후)',
      ingredientSummary: '홍삼 진세노사이드 (혈소판 응집 억제·혈당/혈압 변동 주의)',
    };
  }

  if (/오메가|omega|알티지|rtg|피쉬오일|크릴/.test(n)) {
    return {
      tags: ['omega3'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: '1일 1~2캡슐 (식후)',
      ingredientSummary: 'EPA · DHA 오메가3 지방산 (지용성 · 출혈 경향 주의)',
    };
  }

  if (/락토핏|유산균|프로바이오|덴마크 유산균|재로우|probiotic|lacto|비에날씬/.test(n)) {
    return {
      tags: ['probiotics'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 7.5,
      servingLabel: '1일 1포 (식전/공복)',
      ingredientSummary: '프로바이오틱스 생균 (항생제와 최소 2시간 간격 필수)',
    };
  }

  if (/센트룸|멀티비타민|종합비타민|얼라이브|thorne|라이프 익스텐션|종근당건강|centrum|multivitamin/.test(n)) {
    return {
      tags: ['multivitamin_mineral'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1일 1정 (식후)',
      ingredientSummary: '멀티비타민 · 철분·칼슘·마그네슘·아연 복합 미네랄',
    };
  }

  if (/고려은단.*루테인|토비콤|루테인|지아잔틴|아스타잔틴/.test(n) || categoryKey === 'products-health-vision') {
    return {
      tags: ['lutein'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: '1일 1캡슐 (식후)',
      ingredientSummary: '루테인 · 지아잔틴 지용성 항산화 성분 (식후 흡수 유리)',
    };
  }

  if (/고려은단|비타민c|비타민 c|vitamin c/.test(n)) {
    return {
      tags: ['vitamin_c'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: '1일 1정 (1,000mg 식후)',
      ingredientSummary: '고함량 비타민C 1,000mg (철분 흡수 촉진 · 공복 위장자극 주의)',
    };
  }

  // --- Sports Nutrition ---
  if (
    /크레아틴|프로틴|단백질|옵티멈|myprotein|마이프로틴|더단백|셀렉스|하이뮨|뉴욕웨이|transparent|creatine|protein/.test(n) ||
    categoryKey === 'products-health-sports-nutrition'
  ) {
    const isCreatine = /크레아틴|creatine/.test(n);
    return {
      tags: ['creatine_protein'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 18,
      servingLabel: isCreatine ? '운동 전후 1스쿱 (3~5g)' : '운동 후 1회 (단백질 20~25g)',
      ingredientSummary: isCreatine
        ? '크레아틴 모노하이드레이트 (충분한 수분 섭취 · NSAIDs 신장 부담 주의)'
        : '고단백 보충제 (충분한 수분 섭취 · 일부 미네랄 포함)',
    };
  }

  // --- Hangover Aids ---
  if (
    /상쾌환|깨수깡|컨디션|여명|레디큐|모닝케어|헤포스|파티스마트/.test(n) ||
    categoryKey === 'products-health-hangover'
  ) {
    return {
      tags: ['hangover_aid'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 20,
      servingLabel: '음주 30분 전 1포/1병',
      ingredientSummary: '헛개나무·효모추출물 등 숙취해소 보조 (음주 후 타이레놀 절대 금기)',
    };
  }

  // --- Inner Beauty ---
  if (categoryKey === 'products-beauty-inner' || /콜라겐|글루타치온|히알루론산|바이탈뷰티|비비랩|이너비/.test(n)) {
    return {
      tags: ['inner_beauty'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 21.5,
      servingLabel: '1일 1포/1정',
      ingredientSummary: '저분자 콜라겐 · 글루타치온 · 히알루론산 이너뷰티',
    };
  }

  // --- Energy Drinks ---
  if (
    categoryKey === 'products-food-energy-drinks' ||
    /몬스터|레드불|red bull|핫식스|박카스/.test(n)
  ) {
    const isBacchus = /박카스/.test(n);
    const isSports = /포카리|powerade|파워에이드|게토레이/.test(n);
    if (isSports) {
      return {
        tags: ['vitamin_c'],
        acetaminophenMg: 0,
        caffeineMg: 0,
        nsaidCount: 0,
        defaultHour: 15,
        servingLabel: '1병 (500mL)',
        ingredientSummary: '전해질 · 당류 이온음료 (당뇨약 복용 시 혈당 주의)',
      };
    }
    return {
      tags: ['caffeine_high'],
      acetaminophenMg: 0,
      caffeineMg: isBacchus ? 30 : 120,
      nsaidCount: 0,
      defaultHour: 14,
      servingLabel: isBacchus ? '1병 (100mL)' : '1캔 (355mL)',
      ingredientSummary: isBacchus
        ? '무수카페인 30mg · 타우린 1,000mg'
        : '고카페인 100~150mg · 타우린 (감기약·혈압약·철분제 간격 필수)',
    };
  }

  // --- Coffee ---
  if (categoryKey === 'products-food-coffee' || /스타벅스|커피|테라로사|블루보틀|모모스|메가커피|프릳츠|coffee/.test(n)) {
    return {
      tags: ['caffeine_high'],
      acetaminophenMg: 0,
      caffeineMg: 150,
      nsaidCount: 0,
      defaultHour: 9,
      servingLabel: '아메리카노 1잔 (Tall 기준)',
      ingredientSummary: '카페인 약 150mg · 폴리페놀 (갑상선약·철분제·감기약과 충돌 주의)',
    };
  }

  // --- Tea ---
  if (categoryKey === 'products-food-tea' || /osulloc|오설록|트와이닝|twg|녹차|홍차|티젠|요기티/.test(n)) {
    return {
      tags: ['tea_tannin', 'caffeine_high'],
      acetaminophenMg: 0,
      caffeineMg: 45,
      nsaidCount: 0,
      defaultHour: 15,
      servingLabel: '차 1잔 (250mL)',
      ingredientSummary: '타닌·카테킨 · 카페인 약 45mg · 비타민K (철분 흡수 저해 · 와파린 주의)',
    };
  }

  // --- Dairy ---
  if (categoryKey === 'products-food-dairy' || /우유|요거트|두유|아몬드 브리즈|오트/.test(n)) {
    return {
      tags: ['dairy_calcium'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1컵 (200mL)',
      ingredientSummary: '칼슘 약 200mg (항생제·갑상선약·골다공증약·철분제와 2~4시간 간격 필수)',
    };
  }

  // --- Alcohol (Beer & Wine) ---
  if (categoryKey === 'products-food-beer' || categoryKey === 'products-food-wine') {
    if (/제로|0\.00|무알콜|non-alc/.test(n)) {
      return {
        tags: ['digestive_otc'],
        acetaminophenMg: 0,
        caffeineMg: 0,
        nsaidCount: 0,
        defaultHour: 20,
        servingLabel: '1캔 (무알콜 0.00%)',
        ingredientSummary: '무알콜 음료 (단, 0.0% 표기는 미량 알코올 포함 여부 확인 필요)',
      };
    }
    return {
      tags: ['alcohol'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 20,
      servingLabel: categoryKey === 'products-food-wine' ? '와인 1~2잔' : '맥주 1캔 (500mL)',
      ingredientSummary: '에탄올(알코올) · 타이레놀·감기약 간독성 및 수면제·당뇨약·혈압약 금기',
    };
  }

  // Fallback for unknown live-search products
  if (categoryKey.startsWith('products-health-vitamins')) {
    return {
      tags: ['multivitamin_mineral'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1일 1회',
      ingredientSummary: '건강기능식품 (처방약과 2시간 이상 간격 확인 권장)',
    };
  }

  return {
    tags: ['digestive_otc'],
    acetaminophenMg: 0,
    caffeineMg: 0,
    nsaidCount: 0,
    defaultHour: 13,
    servingLabel: '1회 섭취 기준',
    ingredientSummary: '일반 제품 (복용 중인 처방약이 있다면 성분표 확인 권장)',
  };
}
