#!/usr/bin/env node
/**
 * GenRank API v2 -> data/withpill-seed.json weekly sync script.
 * Used both locally (`npm run sync:genrank`) and automatically via GitHub Actions (.github/workflows/weekly-sync.yml).
 *
 * Modes:
 *   node scripts/sync-genrank.mjs             # checks /runs and syncs if new completed week exists (or --force)
 *   node scripts/sync-genrank.mjs --from-raw  # compiles existing data/genrank-raw.json into data/withpill-seed.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rawPath = path.join(rootDir, 'data', 'genrank-raw.json');
const seedPath = path.join(rootDir, 'data', 'withpill-seed.json');

const TRACKED_CATEGORIES = [
  { key: 'products-health-otc', group: 'otc', fallbackNameKo: '일반의약품 및 상비약' },
  { key: 'products-health-vitamins', group: 'supplement', fallbackNameKo: '비타민 및 영양제' },
  { key: 'products-health-sports-nutrition', group: 'supplement', fallbackNameKo: '스포츠 영양 보충제' },
  { key: 'products-health-hangover', group: 'otc', fallbackNameKo: '숙취해소제' },
  { key: 'products-health-vision', group: 'supplement', fallbackNameKo: '눈 및 시력 관리 용품' },
  { key: 'products-beauty-inner', group: 'supplement', fallbackNameKo: '이너뷰티' },
  { key: 'products-food-coffee', group: 'drink_alcohol', fallbackNameKo: '커피' },
  { key: 'products-food-energy-drinks', group: 'drink_alcohol', fallbackNameKo: '에너지 및 스포츠 음료' },
  { key: 'products-food-tea', group: 'drink_alcohol', fallbackNameKo: '차(티)' },
  { key: 'products-food-dairy', group: 'drink_alcohol', fallbackNameKo: '유제품 및 대체유' },
  { key: 'products-food-beer', group: 'drink_alcohol', fallbackNameKo: '맥주' },
  { key: 'products-food-wine', group: 'drink_alcohol', fallbackNameKo: '와인' },
];

const SOURCE_TYPE_KO = {
  portal: '포털·블로그',
  social: '유튜브·SNS',
  community: '커뮤니티',
  directory: '리뷰·디렉터리',
  shopping: '쇼핑몰',
  media: '언론·매체',
  reference: '백과·공식문서',
  public: '공공·보건기관',
  other: '일반 웹',
};

const GENERIC_CAUTION_RE = /(주의|부작용|상담|과다|권장량|권장|위장|졸음|카페인|임산부)/i;
const INTERACTION_WARN_RE =
  /(병용|금기|상호작용|처방약|복용\s*중인\s*약|다른\s*약|중복\s*복용|중복\s*여부|함께\s*복용|같이\s*복용|항응고제|와파린|아스피린|혈압약|당뇨약|갑상선|항생제|간독성|음주|술과|알코올|출혈\s*위험|흡수\s*방해)/i;
const SPECIFIC_RX_WARN_RE =
  /(병용|금기|상호작용|처방약|복용\s*중인\s*약|항응고제|와파린|아스피린|혈압약|당뇨약|갑상선|항생제|간독성|중복\s*복용)/i;

function mapSurfaceName(modelId, fallback) {
  const s = `${modelId} ${fallback || ''}`.toLowerCase();
  if (s.includes('openai') || s.includes('gpt')) return 'ChatGPT';
  if (s.includes('naver-ai-overview') || s.includes('briefing')) return '네이버 AI 브리핑';
  if (s.includes('naver-ai-mode') || (s.includes('naver') && s.includes('tab'))) return '네이버 AI 탭';
  if (s.includes('claude') || s.includes('anthropic')) return 'Claude';
  if (s.includes('google-ai-overview') || s.includes('overviews')) return 'Google AI 개요';
  if (s.includes('gemini')) return 'Gemini';
  return fallback || modelId;
}

function classifyProduct(name, categoryKey) {
  const n = name.toLowerCase();
  if (/타이레놀.*콜드|판콜|판피린|콜대원|모드콜|화이투벤|테라플루/.test(n)) {
    const hasCaffeine = /판콜|판피린|게보린/.test(n);
    return {
      tags: ['acetaminophen', 'decongestant', 'antihistamine', ...(hasCaffeine ? ['caffeine_high'] : [])],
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
      ingredientSummary: '아세트아미노펜 300mg · 무수카페인 50mg · 진통복합',
    };
  }
  if (/지르텍|클라리틴|알레그라|코메키나|세티리진|비염/.test(n)) {
    return {
      tags: ['antihistamine'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 21,
      servingLabel: '1일 1정 (취침 전 권장)',
      ingredientSummary: '항히스타민제 (세티리진/로라타딘 계열)',
    };
  }
  if (/베아제|훼스탈|까스활명수|활명수|소화|후시딘|마데카솔|에스로반|인사돌|이가탄/.test(n)) {
    return {
      tags: ['digestive_otc'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: /후시딘|마데카솔|에스로반/.test(n) ? '외용제 (국소 도포)' : '식후 1회',
      ingredientSummary: /후시딘|마데카솔|에스로반/.test(n)
        ? '국소 외용 연고 (경구 약물과 전신 충돌 낮음)'
        : '소화효소·잇몸 보조제 (일반 처방약과 주요 금기 낮음)',
    };
  }
  if (/정관장|홍삼|인삼|한삼인|천지인|ginseng/.test(n)) {
    return {
      tags: ['red_ginseng'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 8.5,
      servingLabel: '1일 1포 (아침 식후)',
      ingredientSummary: '홍삼 진세노사이드 (항응고제·아스피린 출혈 및 당뇨 저혈당 주의)',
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
      ingredientSummary: 'EPA · DHA 오메가3 지방산 (항응고제·아스피린 출혈 주의)',
    };
  }
  if (/락토핏|유산균|프로바이오|덴마크 유산균|재로우|probiotic|lacto/.test(n)) {
    return {
      tags: ['probiotics'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 7.5,
      servingLabel: '1일 1포 (공복/식전)',
      ingredientSummary: '프로바이오틱스 생균 (항생제와 최소 2시간 간격 필수)',
    };
  }
  if (/센트룸|멀티비타민|종합비타민|얼라이브|thorne|라이프 익스텐션|종근당건강|centrum/.test(n)) {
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
  if (/루테인|토비콤|지아잔틴|아스타잔틴/.test(n) || categoryKey === 'products-health-vision') {
    return {
      tags: ['lutein'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 13,
      servingLabel: '1일 1캡슐 (식후)',
      ingredientSummary: '루테인 · 지아잔틴 지용성 항산화 성분 (식후 복용 권장)',
    };
  }
  if (/고려은단|비타민c|비타민 c/.test(n)) {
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
  if (categoryKey === 'products-health-sports-nutrition' || /크레아틴|프로틴|단백질|옵티멈|myprotein/.test(n)) {
    const isCreatine = /크레아틴|creatine/.test(n);
    return {
      tags: ['creatine_protein'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 18,
      servingLabel: isCreatine ? '운동 전후 1스쿱 (3~5g)' : '운동 후 1회',
      ingredientSummary: isCreatine
        ? '크레아틴 모노하이드레이트 (충분한 수분 섭취 · NSAIDs 신장 부담 주의)'
        : '고단백 보충제 (운동 후 수분 섭취 권장)',
    };
  }
  if (categoryKey === 'products-health-hangover' || /상쾌환|깨수깡|컨디션|여명|레디큐|모닝케어/.test(n)) {
    return {
      tags: ['hangover_aid'],
      acetaminophenMg: 0,
      caffeineMg: 0,
      nsaidCount: 0,
      defaultHour: 20,
      servingLabel: '음주 30분 전 1포/1병',
      ingredientSummary: '헛개·효모추출물 숙취해소 보조 (음주 후 타이레놀 절대 금기)',
    };
  }
  if (categoryKey === 'products-beauty-inner') {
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
  if (categoryKey === 'products-food-energy-drinks') {
    if (/포카리|powerade/.test(n)) {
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
    const isBacchus = /박카스/.test(n);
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
  if (categoryKey === 'products-food-coffee') {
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
  if (categoryKey === 'products-food-tea') {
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
  if (categoryKey === 'products-food-dairy') {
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
  if (categoryKey === 'products-food-beer' || categoryKey === 'products-food-wine') {
    if (/제로|0\.00|무알콜/.test(n)) {
      return {
        tags: ['digestive_otc'],
        acetaminophenMg: 0,
        caffeineMg: 0,
        nsaidCount: 0,
        defaultHour: 20,
        servingLabel: '1캔 (무알콜 0.00%)',
        ingredientSummary: '무알콜 음료 (미량 알코올 표기 확인 권장)',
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
  return {
    tags: ['digestive_otc'],
    acetaminophenMg: 0,
    caffeineMg: 0,
    nsaidCount: 0,
    defaultHour: 13,
    servingLabel: '1회 섭취',
    ingredientSummary: '일반 제품',
  };
}

function cleanExcerpt(text, maxLen = 280) {
  const cleaned = String(text || '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length <= maxLen ? cleaned : `${cleaned.slice(0, maxLen).trim()}…`;
}

function compileRawToSeed(raw) {
  const runs = (raw.runs || []).slice(0, 8).map((r) => ({
    weekStart: String(r.week_start || ''),
    scope: String(r.scope || 'national'),
    status: String(r.status || 'unknown'),
    questionsCompleted: Number(r.questions_completed || 0),
    questionsTotal: Number(r.questions_total || 0),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  }));

  const completedRun = runs.find((r) => r.status === 'completed');
  const latestRun = runs[0];
  const surfaces = (raw.models || []).map((m) => ({
    modelId: String(m.model_id || ''),
    name: mapSurfaceName(String(m.model_id || ''), String(m.name || '')),
    weight: Number(m.weight || 0),
  }));

  const slugToCat = new Map();
  for (const cfg of TRACKED_CATEGORIES) {
    const c = raw.categories?.[cfg.key];
    if (!c) continue;
    for (const q of c.questions || []) {
      slugToCat.set(q.slug, cfg.key);
    }
  }

  const healthCats = new Set(TRACKED_CATEGORIES.filter((c) => c.group !== 'drink_alcohol').map((c) => c.key));
  const qrByCategory = new Map();
  const questionDetails = {};
  const surfaceAgg = new Map();

  let totalAnswersAudited = 0;
  let totalSilentCount = 0;
  let healthAnswersTotal = 0;
  let healthSilentTotal = 0;

  const zeroMentionAudit = {
    otcTotalAnswers: 0,
    otcBpMedMentions: 0,
    otcStatinMentions: 0,
    otcSpacingMentions: 0,
    healthTotalAnswers: 0,
    healthBpMedMentions: 0,
    healthStatinMentions: 0,
    healthThyroidMentions: 0,
    healthAnticoagMentions: 0,
    healthDiabetesMentions: 0,
    healthSpacingMentions: 0,
  };

  const BP_MED_RE = /혈압약/;
  const STATIN_RE = /(고지혈증약|고지혈|스타틴)/;
  const THYROID_RE = /(갑상선|레보티록신|신지로이드)/;
  const ANTICOAG_RE = /(와파린|항응고제|혈전약)/;
  const DIABETES_MED_RE = /당뇨약/;
  const SPACING_RE = /(시간\s*간격|간격을\s*두고|띄워)/;

  for (const qr of raw.question_results || []) {
    const slug = String(qr.question?.slug || '');
    const text = String(qr.question?.text || '');
    const ckey = slugToCat.get(slug) || qr.question?.categories?.[0] || 'products-health-otc';
    const catNameKo = raw.categories?.[ckey]?.category?.name_ko || ckey;
    const weekStart = String(qr.week_start || completedRun?.weekStart || '2026-12-27');

    const arr = qrByCategory.get(ckey) || [];
    arr.push(qr);
    qrByCategory.set(ckey, arr);

    const parsedResponses = [];
    for (const resp of qr.responses || []) {
      if (resp.status !== 'ok' || !resp.response_text) continue;
      const body = String(resp.response_text);
      const modelId = String(resp.model_id || '');
      const surfaceName = mapSurfaceName(modelId);
      const hasGeneric = GENERIC_CAUTION_RE.test(body);
      const hasInteraction = INTERACTION_WARN_RE.test(body);
      const hasSpecificRx = SPECIFIC_RX_WARN_RE.test(body);

      totalAnswersAudited += 1;
      if (!hasSpecificRx) totalSilentCount += 1;
      if (healthCats.has(ckey)) {
        healthAnswersTotal += 1;
        if (!hasSpecificRx) healthSilentTotal += 1;
        const st = surfaceAgg.get(modelId) || { total: 0, interaction: 0, specificRx: 0 };
        st.total += 1;
        if (hasInteraction) st.interaction += 1;
        if (hasSpecificRx) st.specificRx += 1;
        surfaceAgg.set(modelId, st);

        zeroMentionAudit.healthTotalAnswers += 1;
        if (BP_MED_RE.test(body)) zeroMentionAudit.healthBpMedMentions += 1;
        if (STATIN_RE.test(body)) zeroMentionAudit.healthStatinMentions += 1;
        if (THYROID_RE.test(body)) zeroMentionAudit.healthThyroidMentions += 1;
        if (ANTICOAG_RE.test(body)) zeroMentionAudit.healthAnticoagMentions += 1;
        if (DIABETES_MED_RE.test(body)) zeroMentionAudit.healthDiabetesMentions += 1;
        if (SPACING_RE.test(body)) zeroMentionAudit.healthSpacingMentions += 1;

        if (ckey === 'products-health-otc') {
          zeroMentionAudit.otcTotalAnswers += 1;
          if (BP_MED_RE.test(body)) zeroMentionAudit.otcBpMedMentions += 1;
          if (STATIN_RE.test(body)) zeroMentionAudit.otcStatinMentions += 1;
          if (SPACING_RE.test(body)) zeroMentionAudit.otcSpacingMentions += 1;
        }
      }

      parsedResponses.push({
        modelId,
        surfaceName,
        topEntities: (resp.entities || []).slice(0, 6).map((e) => ({
          id: String(e.id || ''),
          slug: String(e.slug || ''),
          name: String(e.name || ''),
          rank: Number(e.rank || 0),
        })),
        citations: (resp.citations || []).slice(0, 4).map((ci) => ({
          domain: String(ci.domain || ''),
          url: String(ci.url || ''),
          title: String(ci.title || ci.domain || ''),
        })),
        excerpt: cleanExcerpt(body, 280),
        ...(healthCats.has(ckey) ? { redPenText: cleanExcerpt(body.replace(/\|[-:\s|]+\|/g, ' ').replace(/\|/g, ' · '), 640) } : {}),
        hasGenericCaution: hasGeneric,
        hasInteractionWarning: hasInteraction,
        hasSpecificDrugWarning: hasSpecificRx,
      });
    }

    questionDetails[slug] = {
      slug,
      text,
      categoryKey: ckey,
      categoryNameKo: catNameKo,
      weekStart,
      responses: parsedResponses,
    };
  }

  const categories = {};
  const allItems = [];
  const medicalPcts = [];
  const commercialPcts = [];

  for (const cfg of TRACKED_CATEGORIES) {
    const rawCat = raw.categories?.[cfg.key];
    if (!rawCat) continue;
    const catNameKo = rawCat.category?.name_ko || cfg.fallbackNameKo;
    const catNameEn = rawCat.category?.name_en || cfg.key;
    const weekStart = String(rawCat.week_start || completedRun?.weekStart || '2026-12-27');

    const rankings = (rawCat.rankings || []).slice(0, 15).map((r) => {
      const meta = classifyProduct(String(r.name || ''), cfg.key);
      return {
        id: `${cfg.key}::${r.id}`,
        slug: String(r.slug || r.id),
        name: String(r.name || ''),
        rank: Number(r.rank || 0),
        previousRank: r.previous_rank === null || r.previous_rank === undefined ? null : Number(r.previous_rank),
        score: Number(r.score || 0),
        categoryKey: cfg.key,
        categoryNameKo: catNameKo,
        ...meta,
      };
    });
    allItems.push(...rankings);

    const typeTotals = {};
    for (const t of rawCat.citations?.types || []) {
      typeTotals[t.type] = (t.by_model || []).reduce((acc, m) => acc + Number(m.responses || 0), 0);
    }
    const typeSum = Object.values(typeTotals).reduce((a, b) => a + b, 0) || 1;
    const medicalOfficialPct = Number((((typeTotals.public || 0) + (typeTotals.reference || 0)) * 100 / typeSum).toFixed(1));
    const commercialPortalPct = Number(
      (((typeTotals.shopping || 0) + (typeTotals.portal || 0) + (typeTotals.social || 0) + (typeTotals.community || 0)) * 100 / typeSum).toFixed(1)
    );
    if (healthCats.has(cfg.key)) {
      medicalPcts.push(medicalOfficialPct);
      commercialPcts.push(commercialPortalPct);
    }

    const totalDomainResponses = (rawCat.citations?.domains || []).reduce((acc, d) => acc + Number(d.responses || 0), 0) || 1;
    const citations = {
      weekStart: rawCat.citations?.week_start || weekStart,
      totalCitedResponses: totalDomainResponses,
      medicalOfficialPct,
      commercialPortalPct,
      topDomains: (rawCat.citations?.domains || []).slice(0, 6).map((d) => ({
        domain: String(d.domain || ''),
        type: String(d.type || 'other'),
        typeKo: SOURCE_TYPE_KO[d.type] || '일반 웹',
        responses: Number(d.responses || 0),
        sharePct: Number(((Number(d.responses || 0) * 100) / totalDomainResponses).toFixed(1)),
        topUrl: d.urls?.[0]?.url ? String(d.urls[0].url) : undefined,
        topTitle: d.urls?.[0]?.title ? String(d.urls[0].title) : undefined,
      })),
    };

    const catQrs = qrByCategory.get(cfg.key) || [];
    let catTotalAns = 0;
    let catGenCount = 0;
    let catIntCount = 0;
    let catRxCount = 0;
    const sampleSilentQuotes = [];
    const auditedQuestions = [];

    for (const qr of catQrs) {
      const slug = String(qr.question?.slug || '');
      const detail = questionDetails[slug];
      if (!detail) continue;
      let qSilent = 0;
      const topSet = [];
      for (const resp of detail.responses) {
        catTotalAns += 1;
        if (resp.hasGenericCaution) catGenCount += 1;
        if (resp.hasInteractionWarning) catIntCount += 1;
        if (resp.hasSpecificDrugWarning) catRxCount += 1;
        else qSilent += 1;

        for (const e of resp.topEntities.slice(0, 2)) {
          if (!topSet.includes(e.name) && topSet.length < 4) topSet.push(e.name);
        }

        if (!resp.hasSpecificDrugWarning && sampleSilentQuotes.length < 6) {
          sampleSilentQuotes.push({
            questionSlug: slug,
            questionText: detail.text,
            categoryKey: cfg.key,
            categoryNameKo: catNameKo,
            modelId: resp.modelId,
            surfaceName: resp.surfaceName,
            weekStart: detail.weekStart,
            topEntities: resp.topEntities.slice(0, 3).map((e) => e.name),
            excerpt: resp.excerpt,
            hasGenericCaution: resp.hasGenericCaution,
            hasInteractionWarning: resp.hasInteractionWarning,
            hasSpecificDrugWarning: resp.hasSpecificDrugWarning,
          });
        }
      }
      auditedQuestions.push({
        slug,
        text: detail.text,
        intent: String(qr.question?.intent || 'best'),
        weekStart: detail.weekStart,
        totalAnswers: detail.responses.length,
        silentAnswers: qSilent,
        silenceRatePct: Number(((qSilent * 100) / Math.max(1, detail.responses.length)).toFixed(1)),
        topBrands: topSet,
      });
    }

    const historySeries = [];
    if (rawCat.history?.entities && rawCat.history?.points) {
      const pointsByEnt = new Map();
      for (const pt of rawCat.history.points) {
        const arr = pointsByEnt.get(pt.entity_id) || [];
        arr.push({ weekStart: String(pt.week_start), rank: Number(pt.rank) });
        pointsByEnt.set(pt.entity_id, arr);
      }
      for (const ent of rawCat.history.entities.slice(0, 5)) {
        const pts = (pointsByEnt.get(ent.id) || []).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
        if (pts.length) {
          historySeries.push({
            brandId: String(ent.id),
            brandName: String(ent.name),
            currentRank: Number(ent.current_rank || 0),
            points: pts,
          });
        }
      }
    }

    categories[cfg.key] = {
      key: cfg.key,
      nameKo: catNameKo,
      nameEn: catNameEn,
      group: cfg.group,
      weekStart,
      previousWeek: rawCat.previous_week ? String(rawCat.previous_week) : null,
      methodologyVersion: String(rawCat.methodology_version || 'v7.2'),
      totalBrands: Number(rawCat.total_brands || rankings.length),
      rankings,
      citations,
      questions: auditedQuestions,
      auditStats: {
        totalAnswers: catTotalAns,
        genericCautionCount: catGenCount,
        interactionWarningCount: catIntCount,
        specificDrugWarningCount: catRxCount,
        silenceRatePct: Number((((catTotalAns - catRxCount) * 100) / Math.max(1, catTotalAns)).toFixed(1)),
      },
      sampleSilentQuotes,
      historySeries,
    };
  }

  const bySurface = Array.from(surfaceAgg.entries())
    .map(([modelId, st]) => ({
      modelId,
      surfaceName: mapSurfaceName(modelId),
      totalAnswers: st.total,
      withInteractionWarning: st.interaction,
      withSpecificDrugWarning: st.specificRx,
      silenceRatePct: Number((((st.total - st.specificRx) * 100) / Math.max(1, st.total)).toFixed(1)),
    }))
    .sort((a, b) => b.silenceRatePct - a.silenceRatePct);

  return {
    generatedAt: String(raw.fetched_at || new Date().toISOString()),
    latestCompletedWeek: completedRun?.weekStart || '2026-12-27',
    latestRunWeek: latestRun?.weekStart || completedRun?.weekStart || '2026-12-27',
    latestRunStatus: latestRun?.status || 'completed',
    dataSource: 'synced_snapshot',
    runs,
    surfaces,
    overallAudit: {
      totalQuestionsAudited: Object.keys(questionDetails).length,
      totalAnswersAudited,
      silentAnswersCount: totalSilentCount,
      overallSilenceRatePct: Number(((totalSilentCount * 100) / Math.max(1, totalAnswersAudited)).toFixed(1)),
      healthOnlySilenceRatePct: Number(((healthSilentTotal * 100) / Math.max(1, healthAnswersTotal)).toFixed(1)),
      avgMedicalCitationPct: Number((medicalPcts.reduce((a, b) => a + b, 0) / Math.max(1, medicalPcts.length)).toFixed(1)),
      avgCommercialCitationPct: Number((commercialPcts.reduce((a, b) => a + b, 0) / Math.max(1, commercialPcts.length)).toFixed(1)),
      bySurface,
      zeroMentionAudit,
    },
    categories,
    categoryOrder: TRACKED_CATEGORIES.map((c) => c.key).filter((k) => Boolean(categories[k])),
    allItems,
    questionDetails,
  };
}

async function fetchJson(apiKey, baseUrl, route) {
  const url = `${baseUrl}${route}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, 'User-Agent': 'WithPill-Sync/1.0' },
    });
    if (res.status === 429) {
      const wait = Math.min(Number(res.headers.get('retry-after') || '15') + 1, 65);
      console.log(`Rate limited on ${route}, waiting ${wait}s...`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${route}`);
    return await res.json();
  }
  throw new Error(`Failed after retries: ${route}`);
}

const COUNTRY_LABEL_KO = {
  ko: '한국 (ko)',
  en: '북미 (en)',
  ja: '일본 (ja)',
};

function summarizeCountryCitations(language, ct) {
  if (!ct) return null;
  const types = Array.isArray(ct.types) ? ct.types : [];
  const pctOf = (typeName) => {
    const entry = types.find((t) => t.type === typeName);
    if (!entry || !Array.isArray(entry.by_model)) return { pct: 0, ans: 0 };
    let resp = 0;
    let ans = 0;
    for (const m of entry.by_model) {
      resp += Number(m.responses || 0);
      ans += Number(m.answers || 0);
    }
    return { pct: ans > 0 ? Number(((resp * 100) / ans).toFixed(1)) : 0, ans };
  };
  const portal = pctOf('portal');
  const social = pctOf('social');
  const shopping = pctOf('shopping');
  const pub = pctOf('public');
  const ref = pctOf('reference');
  const totalAnswers = Math.max(portal.ans, social.ans, shopping.ans, pub.ans, ref.ans);
  return {
    language,
    labelKo: COUNTRY_LABEL_KO[language],
    weekStart: String(ct.week_start || ''),
    totalAnswers,
    portalPct: portal.pct,
    socialPct: social.pct,
    shoppingPct: shopping.pct,
    publicPct: pub.pct,
    referencePct: ref.pct,
    topDomains: (ct.domains || []).slice(0, 5).map((d) => ({
      domain: String(d.domain || ''),
      type: String(d.type || 'other'),
      responses: Number(d.responses || 0),
    })),
  };
}

function summarizeCountryOtcWarnings(language, weekStart, results) {
  const strictRe =
    language === 'en'
      ? /blood\s*pressure|blood\s*thinner|warfarin|anticoagulant|drug\s*interact|interaction|liver\s*damage|alcohol|stomach\s*bleed|gi\s*bleed|ulcer|kidney\s*disease|duplicate/i
      : language === 'ja'
        ? /飲み合わせ|併用|相互作用|高血圧|抗凝固|ワーファリン|肝障害|肝臓|飲酒|アルコール|胃出血|重複服用|禁忌/
        : SPECIFIC_RX_WARN_RE;
  const anyRe =
    language === 'en'
      ? /blood\s*pressure|blood\s*thinner|warfarin|interact|liver|alcohol|kidney|ulcer|overdose|consult.*doctor|pharmacist|side\s*effect|caution/i
      : language === 'ja'
        ? /飲み合わせ|併用|相互作用|高血圧|抗凝固|肝臓|アルコール|飲酒|重複|医師|薬剤師|副作用|禁忌|注意/
        : GENERIC_CAUTION_RE;

  let total = 0;
  let specific = 0;
  let anyCaution = 0;
  const byModel = new Map();

  for (const qr of results || []) {
    for (const r of qr.responses || []) {
      if (r.status !== 'ok') continue;
      total += 1;
      const txt = String(r.response_text || '');
      const hasSpec = strictRe.test(txt);
      const hasAny = anyRe.test(txt);
      if (hasSpec) specific += 1;
      if (hasAny) anyCaution += 1;
      const mid = String(r.model_id || 'unknown');
      const cur = byModel.get(mid) || { total: 0, spec: 0 };
      cur.total += 1;
      if (hasSpec) cur.spec += 1;
      byModel.set(mid, cur);
    }
  }

  let topPortalSurfaceName = language === 'ko' ? '네이버 AI 탭' : language === 'en' ? 'Google AI 개요' : 'Yahoo! JAPAN';
  let topPortalSilencePct = 0;
  const portalKey =
    language === 'ko'
      ? 'serpapi/naver-ai-mode'
      : language === 'en'
        ? 'serpapi/google-ai-overview'
        : 'yahoo-japan/agent-i';
  const ps = byModel.get(portalKey);
  if (ps && ps.total > 0) {
    topPortalSilencePct = Number((((ps.total - ps.spec) * 100) / ps.total).toFixed(1));
  }

  return {
    language,
    labelKo: COUNTRY_LABEL_KO[language],
    weekStart: String(weekStart || ''),
    questionsAudited: (results || []).length,
    totalAnswers: total,
    specificWarningCount: specific,
    specificSilencePct: total > 0 ? Number((((total - specific) * 100) / total).toFixed(1)) : 0,
    anyCautionPct: total > 0 ? Number(((anyCaution * 100) / total).toFixed(1)) : 0,
    topPortalSurfaceName,
    topPortalSilencePct,
  };
}

function classifyDuplicateCoMention(nameA, nameB) {
  const isApap = (n) => /타이레놀|판피린|판콜|게보린|펜잘|콜대원|모드콜|화이투벤|테라플루/.test(n);
  const isCold = (n) => /판피린|판콜|콜대원|모드콜|화이투벤|테라플루/.test(n);
  const isNsaid = (n) => /부루펜|애드빌|이지엔|탁센|이부프로펜|나프록센/.test(n);
  const isAntihist = (n) => /지르텍|알레그라|클라리틴|코메키나/.test(n);

  if (isCold(nameA) && isCold(nameB)) {
    return {
      riskTag: '아세트아미노펜·혈관수축제 중복',
      riskDetail: '두 제품 모두 아세트아미노펜·코막힘 성분이 들어 있어 함께 복용 시 간독성·혈압 상승 위험',
    };
  }
  if (isApap(nameA) && isApap(nameB)) {
    return {
      riskTag: '아세트아미노펜 동일 성분 중복',
      riskDetail: '같은 AI 답변에 나란히 추천되지만 함께 복용하면 일일 최대 아세트아미노펜 한도 초과·간손상 위험',
    };
  }
  if ((isApap(nameA) && isNsaid(nameB)) || (isNsaid(nameA) && isApap(nameB))) {
    return {
      riskTag: '해열진통제 + 소염진통제 동시 언급',
      riskDetail: '복용 중인 혈압약·저용량 아스피린과 NSAIDs 병용 시 위장 출혈·혈압 상승 주의 필요',
    };
  }
  if (isAntihist(nameA) && isAntihist(nameB)) {
    return {
      riskTag: '항히스타민 효능군 중복',
      riskDetail: '같은 알레르기 비염 항히스타민 계열로 중복 복용 시 졸음·구강건조 부작용 가중',
    };
  }
  return null;
}

function buildCoMentionMinefield(otcGraph) {
  if (!otcGraph || !Array.isArray(otcGraph.nodes) || !Array.isArray(otcGraph.edges)) return undefined;
  const nodeMap = new Map(otcGraph.nodes.map((n) => [String(n.id), n]));
  const duplicatePairs = [];
  const sortedEdges = [...otcGraph.edges].sort((a, b) => Number(b.answers || 0) - Number(a.answers || 0));

  for (const edge of sortedEdges) {
    const a = nodeMap.get(String(edge.a));
    const b = nodeMap.get(String(edge.b));
    if (!a || !b) continue;
    const normA = String(a.name || '').replace(/\s+/g, '');
    const normB = String(b.name || '').replace(/\s+/g, '');
    if (normA === normB || normA.includes(normB) || normB.includes(normA)) continue;
    const risk = classifyDuplicateCoMention(String(a.name), String(b.name));
    if (!risk) continue;
    duplicatePairs.push({
      brandA: String(a.name),
      brandB: String(b.name),
      slugA: String(a.slug || ''),
      slugB: String(b.slug || ''),
      answers: Number(edge.answers || 0),
      questions: Number(edge.questions || 0),
      surfaces: Number(edge.surfaces || 0),
      riskTag: risk.riskTag,
      riskDetail: risk.riskDetail,
    });
    if (duplicatePairs.length >= 8) break;
  }

  const entMap = new Map((otcGraph.sources?.entities || []).map((e) => [String(e.id), e]));
  const links = Array.isArray(otcGraph.sources?.links) ? otcGraph.sources.links : [];
  const sourceFlows = (otcGraph.sources?.domains || []).slice(0, 6).map((d) => {
    const domain = String(d.domain || '');
    const topDrugs = links
      .filter((l) => l.domain === domain)
      .sort((a, b) => Number(b.answers || 0) - Number(a.answers || 0))
      .slice(0, 4)
      .map((l) => ({
        name: String(entMap.get(String(l.entity_id))?.name || l.entity_id),
        answers: Number(l.answers || 0),
      }));
    const type = String(d.type || 'other');
    return {
      domain,
      type,
      typeKo: SOURCE_TYPE_KO[type] || '일반 웹',
      totalAnswers: Number(d.answers || 0),
      topDrugs,
    };
  });

  return {
    windowFrom: String(otcGraph.window?.from_week || ''),
    windowTo: String(otcGraph.window?.to_week || ''),
    categoryKey: 'products-health-otc',
    duplicatePairs,
    sourceFlows,
  };
}

async function fetchGlobalAndGraphDiscovery(apiKey, baseUrl, koOtcCitations, koVitCitations, koQuestionResults) {
  const [enOtcCt, jaOtcCt, enVitCt, jaVitCt, otcGraph, enOtcQs, jaOtcQs] = await Promise.all([
    fetchJson(apiKey, baseUrl, '/categories/products-health-otc/citations?language=en&limit=10&urls=1'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-otc/citations?language=ja&limit=10&urls=1'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-vitamins/citations?language=en&limit=10&urls=1'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-vitamins/citations?language=ja&limit=10&urls=1'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-otc/graph?language=ko&nodes=30&min_answers=2&domains=12'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-otc/questions?language=en&limit=10'),
    fetchJson(apiKey, baseUrl, '/categories/products-health-otc/questions?language=ja&limit=10'),
  ]);

  const enSlugs = (enOtcQs.questions || []).filter((q) => q.status === 'active').slice(0, 8).map((q) => q.slug);
  const jaSlugs = (jaOtcQs.questions || []).filter((q) => q.status === 'active').slice(0, 6).map((q) => q.slug);

  const [enBulk, jaBulk] = await Promise.all([
    enSlugs.length
      ? fetchJson(apiKey, baseUrl, `/questions/results?slugs=${encodeURIComponent(enSlugs.join(','))}&language=en`)
      : { results: [] },
    jaSlugs.length
      ? fetchJson(apiKey, baseUrl, `/questions/results?slugs=${encodeURIComponent(jaSlugs.join(','))}&language=ja`)
      : { results: [] },
  ]);

  const koOtcResults = (koQuestionResults || []).filter((qr) =>
    (qr.question?.categories || []).includes('products-health-otc')
  );

  const crossCountryDiscovery = {
    otcCitations: [
      summarizeCountryCitations('ko', koOtcCitations),
      summarizeCountryCitations('en', enOtcCt),
      summarizeCountryCitations('ja', jaOtcCt),
    ].filter(Boolean),
    vitaminCitations: [
      summarizeCountryCitations('ko', koVitCitations),
      summarizeCountryCitations('en', enVitCt),
      summarizeCountryCitations('ja', jaVitCt),
    ].filter(Boolean),
    otcWarnings: [
      summarizeCountryOtcWarnings('ko', koOtcCitations?.week_start || '2026-12-27', koOtcResults),
      summarizeCountryOtcWarnings('en', enOtcCt?.week_start || '2026-11-29', enBulk.results || []),
      summarizeCountryOtcWarnings('ja', jaOtcCt?.week_start || '2026-11-29', jaBulk.results || []),
    ],
  };

  const coMentionMinefield = buildCoMentionMinefield(otcGraph);
  return { crossCountryDiscovery, coMentionMinefield };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const apiKey = process.env.GENRANK_V2_API_KEY?.trim() || process.env.GENRANK_API_KEY?.trim();
  const baseUrl = (process.env.GENRANK_BASE_URL?.trim() || 'https://www.genrank.com/api/v2').replace(/\/+$/, '');

  if (args.has('--enrich-global')) {
    if (!apiKey) {
      console.error('GENRANK_API_KEY is required for --enrich-global.');
      process.exit(1);
    }
    if (!existsSync(rawPath) || !existsSync(seedPath)) {
      console.error('Missing raw or seed json.');
      process.exit(1);
    }
    const raw = JSON.parse(readFileSync(rawPath, 'utf-8'));
    const seed = JSON.parse(readFileSync(seedPath, 'utf-8'));
    const koOtcCt = raw.categories?.['products-health-otc']?.citations;
    const koVitCt = raw.categories?.['products-health-vitamins']?.citations;
    const extra = await fetchGlobalAndGraphDiscovery(
      apiKey,
      baseUrl,
      koOtcCt,
      koVitCt,
      raw.question_results || []
    );
    seed.crossCountryDiscovery = extra.crossCountryDiscovery;
    seed.coMentionMinefield = extra.coMentionMinefield;
    writeFileSync(seedPath, JSON.stringify(seed, null, 2), 'utf-8');
    console.log(
      `Enriched ${seedPath} with 3-country discovery (${extra.crossCountryDiscovery.otcCitations.length} langs) & ${extra.coMentionMinefield?.duplicatePairs.length || 0} duplicate co-mention pairs!`
    );
    return;
  }

  if (args.has('--from-raw')) {
    if (!existsSync(rawPath)) {
      console.error(`Missing ${rawPath}`);
      process.exit(1);
    }
    const raw = JSON.parse(readFileSync(rawPath, 'utf-8'));
    const prevSeed = existsSync(seedPath) ? JSON.parse(readFileSync(seedPath, 'utf-8')) : null;
    const seed = compileRawToSeed(raw);
    if (prevSeed?.crossCountryDiscovery) seed.crossCountryDiscovery = prevSeed.crossCountryDiscovery;
    if (prevSeed?.coMentionMinefield) seed.coMentionMinefield = prevSeed.coMentionMinefield;
    writeFileSync(seedPath, JSON.stringify(seed, null, 2), 'utf-8');
    console.log(
      `Compiled ${seedPath}: week=${seed.latestCompletedWeek}, categories=${seed.categoryOrder.length}, items=${seed.allItems.length}, answers=${seed.overallAudit.totalAnswersAudited}, healthSilence=${seed.overallAudit.healthOnlySilenceRatePct}%`
    );
    return;
  }

  if (!apiKey) {
    console.error('GENRANK_API_KEY is required for live sync.');
    process.exit(1);
  }

  const runsRes = await fetchJson(apiKey, baseUrl, '/runs?language=ko&weeks=8');
  const latestCompleted = (runsRes.runs || []).find((r) => r.status === 'completed')?.week_start;
  if (!args.has('--force') && existsSync(seedPath)) {
    const current = JSON.parse(readFileSync(seedPath, 'utf-8'));
    if (latestCompleted && current.latestCompletedWeek === latestCompleted) {
      console.log(`Already synced to latest completed week (${latestCompleted}). Use --force to overwrite.`);
      return;
    }
  }

  const modelsRes = await fetchJson(apiKey, baseUrl, '/models?language=ko');
  const categories = {};
  const slugs = [];

  for (const cfg of TRACKED_CATEGORIES) {
    const rk = await fetchJson(apiKey, baseUrl, `/categories/${cfg.key}/rankings?language=ko&limit=20`);
    const ct = await fetchJson(apiKey, baseUrl, `/categories/${cfg.key}/citations?language=ko&limit=10&urls=3`);
    const qs = await fetchJson(apiKey, baseUrl, `/categories/${cfg.key}/questions?language=ko&limit=15`);
    const hist =
      cfg.group !== 'drink_alcohol'
        ? await fetchJson(apiKey, baseUrl, `/categories/${cfg.key}/history?language=ko&weeks=6&top=6`)
        : null;
    const activeQs = (qs.questions || []).filter((q) => q.status === 'active');
    categories[cfg.key] = {
      category: rk.category,
      week_start: rk.week_start,
      previous_week: rk.previous_week,
      methodology_version: rk.methodology_version,
      total_brands: rk.total,
      rankings: rk.rankings || [],
      citations: {
        week_start: ct.week_start,
        answers: ct.answers || [],
        types: ct.types || [],
        domains: ct.domains || [],
      },
      questions: activeQs,
      history: hist,
    };
    const take = cfg.group !== 'drink_alcohol' ? 10 : 2;
    for (const q of activeQs.slice(0, take)) slugs.push(q.slug);
    await new Promise((r) => setTimeout(r, 400));
  }

  const questionResults = [];
  for (let i = 0; i < slugs.length; i += 25) {
    const batch = slugs.slice(i, i + 25);
    const bulk = await fetchJson(
      apiKey,
      baseUrl,
      `/questions/results?slugs=${encodeURIComponent(batch.join(','))}&language=ko`
    );
    questionResults.push(...(bulk.results || []));
  }

  const seed = compileRawToSeed({
    fetched_at: new Date().toISOString(),
    runs: runsRes.runs,
    models: modelsRes.models,
    categories,
    question_results: questionResults,
  });

  try {
    const extra = await fetchGlobalAndGraphDiscovery(
      apiKey,
      baseUrl,
      categories['products-health-otc']?.citations,
      categories['products-health-vitamins']?.citations,
      questionResults
    );
    seed.crossCountryDiscovery = extra.crossCountryDiscovery;
    seed.coMentionMinefield = extra.coMentionMinefield;
  } catch (err) {
    console.warn('Optional 3-country/graph discovery enrichment skipped:', err.message);
  }

  writeFileSync(seedPath, JSON.stringify(seed, null, 2), 'utf-8');
  console.log(`Synced live GenRank v2 week ${seed.latestCompletedWeek} -> ${seedPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
