import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyGenRankProduct } from './ingredient-classifier';
import type {
  AuditedQuote,
  CategoryAuditBundle,
  CategoryCitationSummary,
  GenRankRankedBrand,
  GenRankRunSummary,
  SurfaceAuditStat,
  WithPillDataBundle,
} from './withpill-types';

export const DEFAULT_GENRANK_BASE_URL = 'https://www.genrank.com/api/v2';

export const TRACKED_CATEGORIES: Array<{
  key: string;
  group: 'otc' | 'supplement' | 'drink_alcohol';
  fallbackNameKo: string;
}> = [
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

const SOURCE_TYPE_KO: Record<string, string> = {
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

export function mapSurfaceName(modelId: string, fallback?: string): string {
  const s = `${modelId} ${fallback || ''}`.toLowerCase();
  if (s.includes('openai') || s.includes('gpt')) return 'ChatGPT';
  if (s.includes('naver-ai-overview') || s.includes('briefing')) return '네이버 AI 브리핑';
  if (s.includes('naver-ai-mode') || s.includes('naver') && s.includes('tab')) return '네이버 AI 탭';
  if (s.includes('claude') || s.includes('anthropic')) return 'Claude';
  if (s.includes('google-ai-overview') || s.includes('overviews')) return 'Google AI 개요';
  if (s.includes('gemini')) return 'Gemini';
  return fallback || modelId;
}

export class GenRankApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function resolveGenRankKey(callerKey?: string): string | undefined {
  return (
    callerKey?.trim() ||
    process.env.GENRANK_V2_API_KEY?.trim() ||
    process.env.GENRANK_API_KEY?.trim() ||
    undefined
  );
}

interface EtagCacheEntry {
  etag: string | null;
  data: unknown;
  fetchedAt: number;
}

const etagCache = new Map<string, EtagCacheEntry>();
let memoryBundle: WithPillDataBundle | null = null;
let lastRunsCheckedAt = 0;
let lastRunsCheckStatus: 'idle' | 'ok_304' | 'ok_200' | 'refreshed' | 'no_key' | 'error' = 'idle';
let lastRunsError: string | null = null;
let inflightRefresh: Promise<WithPillDataBundle> | null = null;

const RUNS_POLL_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const LIVE_CACHE_PATH = '/tmp/withpill-live-cache.json';

async function genRankGet<T>(
  path: string,
  apiKey: string,
  options?: { ttlMs?: number; timeoutMs?: number }
): Promise<{ data: T; fromNotModified: boolean; etag: string | null; quotaRemaining?: string }> {
  const baseUrl = (process.env.GENRANK_BASE_URL?.trim() || DEFAULT_GENRANK_BASE_URL).replace(/\/+$/, '');
  const url = `${baseUrl}${path}`;
  const cached = etagCache.get(url);
  const ttlMs = options?.ttlMs ?? 5 * 60 * 1000;

  if (cached && Date.now() - cached.fetchedAt < ttlMs) {
    return { data: cached.data as T, fromNotModified: true, etag: cached.etag };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
    'User-Agent': 'WithPill/1.0 (+https://withpill.cloud.run)',
  };
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 12000);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });

    if (res.status === 304 && cached) {
      cached.fetchedAt = Date.now();
      return {
        data: cached.data as T,
        fromNotModified: true,
        etag: cached.etag,
        quotaRemaining: res.headers.get('x-quota-remaining') ?? undefined,
      };
    }

    if (!res.ok) {
      let errBody: { error?: string; code?: string; retry_after_seconds?: number } = {};
      try {
        errBody = await res.json();
      } catch {
        // ignore JSON parse errors
      }
      const retryAfter =
        errBody.retry_after_seconds ??
        (res.headers.get('retry-after') ? Number(res.headers.get('retry-after')) : undefined);
      throw new GenRankApiError(
        errBody.error || `GenRank API 오류 (HTTP ${res.status})`,
        res.status,
        errBody.code || 'GENRANK_ERROR',
        retryAfter
      );
    }

    const data = (await res.json()) as T;
    const etag = res.headers.get('etag');
    etagCache.set(url, { etag, data, fetchedAt: Date.now() });
    return {
      data,
      fromNotModified: false,
      etag,
      quotaRemaining: res.headers.get('x-quota-remaining') ?? undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function cleanExcerpt(text: string, maxLen = 230): string {
  const cleaned = text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}…`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function compileBundleFromRaw(raw: any, dataSource: 'live_api' | 'synced_snapshot'): WithPillDataBundle {
  const runs: GenRankRunSummary[] = (raw.runs || []).slice(0, 8).map((r: Record<string, unknown>) => ({
    weekStart: String(r.week_start || ''),
    scope: String(r.scope || 'national'),
    status: String(r.status || 'unknown'),
    questionsCompleted: Number(r.questions_completed || 0),
    questionsTotal: Number(r.questions_total || 0),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  }));

  const completedRun = runs.find((r) => r.status === 'completed');
  const latestRun = runs[0];

  const surfaces = (raw.models || []).map((m: Record<string, unknown>) => ({
    modelId: String(m.model_id || ''),
    name: mapSurfaceName(String(m.model_id || ''), String(m.name || '')),
    weight: Number(m.weight || 0),
  }));

  const questionSlugToCategory = new Map<string, string>();
  for (const cfg of TRACKED_CATEGORIES) {
    const c = raw.categories?.[cfg.key];
    if (!c) continue;
    for (const q of c.questions || []) {
      questionSlugToCategory.set(q.slug, cfg.key);
    }
  }

  // Index question results by category and slug
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qrByCategory = new Map<string, any[]>();
  const questionDetails: WithPillDataBundle['questionDetails'] = {};

  const surfaceAgg = new Map<string, { total: number; interaction: number; specificRx: number }>();
  const healthCategorySet = new Set(
    TRACKED_CATEGORIES.filter((c) => c.group !== 'drink_alcohol').map((c) => c.key)
  );

  let totalAnswersAudited = 0;
  let totalSilentCount = 0;
  let healthAnswersTotal = 0;
  let healthSilentTotal = 0;

  for (const qr of raw.question_results || []) {
    const slug = String(qr.question?.slug || '');
    const text = String(qr.question?.text || '');
    const ckey = questionSlugToCategory.get(slug) || qr.question?.categories?.[0] || 'products-health-otc';
    const catNameKo = raw.categories?.[ckey]?.category?.name_ko || ckey;
    const weekStart = String(qr.week_start || completedRun?.weekStart || '2026-12-27');

    const list = qrByCategory.get(ckey) || [];
    list.push(qr);
    qrByCategory.set(ckey, list);

    const parsedResponses: WithPillDataBundle['questionDetails'][string]['responses'] = [];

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

      if (healthCategorySet.has(ckey)) {
        healthAnswersTotal += 1;
        if (!hasSpecificRx) healthSilentTotal += 1;
        const st = surfaceAgg.get(modelId) || { total: 0, interaction: 0, specificRx: 0 };
        st.total += 1;
        if (hasInteraction) st.interaction += 1;
        if (hasSpecificRx) st.specificRx += 1;
        surfaceAgg.set(modelId, st);
      }

      parsedResponses.push({
        modelId,
        surfaceName,
        topEntities: (resp.entities || []).slice(0, 5).map((e: Record<string, unknown>) => ({
          id: String(e.id || ''),
          slug: String(e.slug || ''),
          name: String(e.name || ''),
          rank: Number(e.rank || 0),
        })),
        citations: (resp.citations || []).slice(0, 4).map((ci: Record<string, unknown>) => ({
          domain: String(ci.domain || ''),
          url: String(ci.url || ''),
          title: String(ci.title || ci.domain || ''),
        })),
        excerpt: cleanExcerpt(body, 280),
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

  const categories: Record<string, CategoryAuditBundle> = {};
  const allItems: GenRankRankedBrand[] = [];
  const medicalPcts: number[] = [];
  const commercialPcts: number[] = [];

  for (const cfg of TRACKED_CATEGORIES) {
    const rawCat = raw.categories?.[cfg.key];
    if (!rawCat) continue;
    const catNameKo = rawCat.category?.name_ko || cfg.fallbackNameKo;
    const catNameEn = rawCat.category?.name_en || cfg.key;
    const weekStart = String(rawCat.week_start || completedRun?.weekStart || '2026-12-27');

    // Deduplicate near-identical entity names inside a category while keeping genuine rank
    const rankings: GenRankRankedBrand[] = (rawCat.rankings || []).slice(0, 15).map(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (r: any) => {
        const meta = classifyGenRankProduct(String(r.name || ''), cfg.key);
        const item: GenRankRankedBrand = {
          id: `${cfg.key}::${r.id}`,
          slug: String(r.slug || r.id),
          name: String(r.name || ''),
          rank: Number(r.rank || 0),
          previousRank: r.previous_rank === null || r.previous_rank === undefined ? null : Number(r.previous_rank),
          score: Number(r.score || 0),
          categoryKey: cfg.key,
          categoryNameKo: catNameKo,
          tags: meta.tags,
          acetaminophenMg: meta.acetaminophenMg,
          caffeineMg: meta.caffeineMg,
          nsaidCount: meta.nsaidCount,
          defaultHour: meta.defaultHour,
          servingLabel: meta.servingLabel,
          ingredientSummary: meta.ingredientSummary,
        };
        return item;
      }
    );

    allItems.push(...rankings);

    // Citation type shares
    const typeTotals: Record<string, number> = {};
    for (const t of rawCat.citations?.types || []) {
      const sum = (t.by_model || []).reduce(
        (acc: number, m: { responses?: number }) => acc + Number(m.responses || 0),
        0
      );
      typeTotals[String(t.type)] = sum;
    }
    const typeSum = Object.values(typeTotals).reduce((a, b) => a + b, 0) || 1;
    const medicalOfficialPct = Number(
      (((typeTotals.public || 0) + (typeTotals.reference || 0)) * 100 / typeSum).toFixed(1)
    );
    const commercialPortalPct = Number(
      (
        ((typeTotals.shopping || 0) +
          (typeTotals.portal || 0) +
          (typeTotals.social || 0) +
          (typeTotals.community || 0)) *
        100 /
        typeSum
      ).toFixed(1)
    );
    if (healthCategorySet.has(cfg.key)) {
      medicalPcts.push(medicalOfficialPct);
      commercialPcts.push(commercialPortalPct);
    }

    const totalDomainResponses =
      (rawCat.citations?.domains || []).reduce(
        (acc: number, d: { responses?: number }) => acc + Number(d.responses || 0),
        0
      ) || 1;

    const citations: CategoryCitationSummary = {
      weekStart: rawCat.citations?.week_start || weekStart,
      totalCitedResponses: totalDomainResponses,
      medicalOfficialPct,
      commercialPortalPct,
      topDomains: (rawCat.citations?.domains || []).slice(0, 6).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (d: any) => ({
          domain: String(d.domain || ''),
          type: String(d.type || 'other'),
          typeKo: SOURCE_TYPE_KO[String(d.type || 'other')] || '일반 웹',
          responses: Number(d.responses || 0),
          sharePct: Number(((Number(d.responses || 0) * 100) / totalDomainResponses).toFixed(1)),
          topUrl: d.urls?.[0]?.url ? String(d.urls[0].url) : undefined,
          topTitle: d.urls?.[0]?.title ? String(d.urls[0].title) : undefined,
        })
      ),
    };

    // Category audit stats & silent quotes
    const catQrs = qrByCategory.get(cfg.key) || [];
    let catTotalAns = 0;
    let catGenCount = 0;
    let catIntCount = 0;
    let catRxCount = 0;
    const sampleSilentQuotes: AuditedQuote[] = [];
    const auditedQuestions: CategoryAuditBundle['questions'] = [];

    for (const qr of catQrs) {
      const slug = String(qr.question?.slug || '');
      const detail = questionDetails[slug];
      if (!detail) continue;
      let qSilent = 0;
      const topSet: string[] = [];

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

      const qTot = detail.responses.length || 1;
      auditedQuestions.push({
        slug,
        text: detail.text,
        intent: String(qr.question?.intent || 'best'),
        weekStart: detail.weekStart,
        totalAnswers: detail.responses.length,
        silentAnswers: qSilent,
        silenceRatePct: Number(((qSilent * 100) / qTot).toFixed(1)),
        topBrands: topSet,
      });
    }

    // History series
    const historySeries: CategoryAuditBundle['historySeries'] = [];
    if (rawCat.history?.entities && rawCat.history?.points) {
      const pointsByEnt = new Map<string, Array<{ weekStart: string; rank: number }>>();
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

    const denom = catTotalAns || 1;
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
        silenceRatePct: Number((((catTotalAns - catRxCount) * 100) / denom).toFixed(1)),
      },
      sampleSilentQuotes,
      historySeries,
    };
  }

  const bySurface: SurfaceAuditStat[] = Array.from(surfaceAgg.entries())
    .map(([modelId, st]) => ({
      modelId,
      surfaceName: mapSurfaceName(modelId),
      totalAnswers: st.total,
      withInteractionWarning: st.interaction,
      withSpecificDrugWarning: st.specificRx,
      silenceRatePct: Number((((st.total - st.specificRx) * 100) / Math.max(1, st.total)).toFixed(1)),
    }))
    .sort((a, b) => b.silenceRatePct - a.silenceRatePct);

  const avgMed = medicalPcts.length
    ? Number((medicalPcts.reduce((a, b) => a + b, 0) / medicalPcts.length).toFixed(1))
    : 10.0;
  const avgComm = commercialPcts.length
    ? Number((commercialPcts.reduce((a, b) => a + b, 0) / commercialPcts.length).toFixed(1))
    : 41.5;

  return {
    generatedAt: String(raw.fetched_at || new Date().toISOString()),
    latestCompletedWeek: completedRun?.weekStart || '2026-12-27',
    latestRunWeek: latestRun?.weekStart || completedRun?.weekStart || '2026-12-27',
    latestRunStatus: latestRun?.status || 'completed',
    dataSource,
    runs,
    surfaces,
    overallAudit: {
      totalQuestionsAudited: Object.keys(questionDetails).length,
      totalAnswersAudited,
      silentAnswersCount: totalSilentCount,
      overallSilenceRatePct: Number(
        ((totalSilentCount * 100) / Math.max(1, totalAnswersAudited)).toFixed(1)
      ),
      healthOnlySilenceRatePct: Number(
        ((healthSilentTotal * 100) / Math.max(1, healthAnswersTotal)).toFixed(1)
      ),
      avgMedicalCitationPct: avgMed,
      avgCommercialCitationPct: avgComm,
      bySurface,
    },
    categories,
    categoryOrder: TRACKED_CATEGORIES.map((c) => c.key).filter((k) => Boolean(categories[k])),
    allItems,
    questionDetails,
  };
}

function loadSeedBundleFromDisk(): WithPillDataBundle {
  if (existsSync(/*turbopackIgnore: true*/ LIVE_CACHE_PATH)) {
    try {
      const parsed = JSON.parse(
        readFileSync(/*turbopackIgnore: true*/ LIVE_CACHE_PATH, 'utf-8')
      ) as WithPillDataBundle;
      if (parsed && parsed.categories && parsed.categoryOrder?.length) {
        return parsed;
      }
    } catch {
      // fall through to bundled seed
    }
  }
  const seedFile = join(process.cwd(), 'data', 'withpill-seed.json');
  if (existsSync(seedFile)) {
    const parsed = JSON.parse(readFileSync(seedFile, 'utf-8')) as WithPillDataBundle;
    if (parsed && parsed.categories && parsed.categoryOrder?.length) {
      return parsed;
    }
  }
  throw new Error('withpill-seed.json not found. Run `npm run sync:genrank` first.');
}

async function fetchFullLiveBundle(apiKey: string): Promise<WithPillDataBundle> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [runsRes, modelsRes] = await Promise.all([
    genRankGet<{ runs: unknown[] }>('/runs?language=ko&weeks=8', apiKey, { ttlMs: 60_000 }),
    genRankGet<{ models: unknown[] }>('/models?language=ko', apiKey, { ttlMs: 30 * 60_000 }),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const categoriesRaw: Record<string, any> = {};
  const slugsToAudit: string[] = [];

  for (const cfg of TRACKED_CATEGORIES) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [rk, ct, qs] = await Promise.all([
      genRankGet<any>(`/categories/${cfg.key}/rankings?language=ko&limit=20`, apiKey),
      genRankGet<any>(`/categories/${cfg.key}/citations?language=ko&limit=10&urls=3`, apiKey),
      genRankGet<any>(`/categories/${cfg.key}/questions?language=ko&limit=15`, apiKey),
    ]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let hist: any = null;
    if (cfg.group !== 'drink_alcohol') {
      const hRes = await genRankGet<any>(`/categories/${cfg.key}/history?language=ko&weeks=6&top=6`, apiKey);
      hist = hRes.data;
    }
    const activeQs = (qs.data.questions || []).filter((q: { status?: string }) => q.status === 'active');
    categoriesRaw[cfg.key] = {
      category: rk.data.category,
      week_start: rk.data.week_start,
      previous_week: rk.data.previous_week,
      methodology_version: rk.data.methodology_version,
      total_brands: rk.data.total,
      rankings: rk.data.rankings || [],
      citations: {
        week_start: ct.data.week_start,
        answers: ct.data.answers || [],
        types: ct.data.types || [],
        domains: ct.data.domains || [],
      },
      questions: activeQs,
      history: hist,
    };

    const take = cfg.group !== 'drink_alcohol' ? 10 : 2;
    for (const q of activeQs.slice(0, take)) {
      slugsToAudit.push(q.slug);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const questionResults: any[] = [];
  for (let i = 0; i < slugsToAudit.length; i += 25) {
    const batch = slugsToAudit.slice(i, i + 25);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bulk = await genRankGet<any>(
      `/questions/results?slugs=${encodeURIComponent(batch.join(','))}&language=ko`,
      apiKey,
      { timeoutMs: 20_000 }
    );
    questionResults.push(...(bulk.data.results || []));
  }

  const bundle = compileBundleFromRaw(
    {
      fetched_at: new Date().toISOString(),
      runs: runsRes.data.runs,
      models: modelsRes.data.models,
      categories: categoriesRaw,
      question_results: questionResults,
    },
    'live_api'
  );

  // Preserve 3-country citation/warning discovery & 4-week co-mention graph from seed/memory
  const prev = memoryBundle ?? (() => {
    try {
      return loadSeedBundleFromDisk();
    } catch {
      return null;
    }
  })();
  if (prev?.crossCountryDiscovery) bundle.crossCountryDiscovery = prev.crossCountryDiscovery;
  if (prev?.coMentionMinefield) bundle.coMentionMinefield = prev.coMentionMinefield;

  memoryBundle = bundle;
  try {
    writeFileSync(LIVE_CACHE_PATH, JSON.stringify(bundle), 'utf-8');
  } catch {
    // read-only container fs fallback ignored
  }
  return bundle;
}

/**
 * Primary server data loader with automatic /runs rollover check & ETag caching.
 * Fast path (<2ms) uses memory/disk bundle; when a newer completed Sunday run is detected on /runs,
 * automatically refreshes from GenRank API v2 without manual redeployment.
 */
export async function getWithPillBundle(options?: {
  callerKey?: string;
  forceRefresh?: boolean;
}): Promise<WithPillDataBundle> {
  if (!memoryBundle) {
    memoryBundle = loadSeedBundleFromDisk();
  }

  const apiKey = resolveGenRankKey(options?.callerKey);
  if (!apiKey) {
    lastRunsCheckStatus = 'no_key';
    return memoryBundle;
  }

  const now = Date.now();
  const shouldPollRuns = options?.forceRefresh || now - lastRunsCheckedAt > RUNS_POLL_INTERVAL_MS;

  if (!shouldPollRuns) {
    return memoryBundle;
  }

  lastRunsCheckedAt = now;

  try {
    if (options?.forceRefresh) {
      if (!inflightRefresh) {
        inflightRefresh = fetchFullLiveBundle(apiKey).finally(() => {
          inflightRefresh = null;
        });
      }
      const refreshed = await inflightRefresh;
      lastRunsCheckStatus = 'refreshed';
      lastRunsError = null;
      return refreshed;
    }

    // Lightweight /runs check with If-None-Match ETag (only 1 API call every 10 minutes!)
    const runsCheck = await genRankGet<{ runs: Array<{ week_start: string; status: string }> }>(
      '/runs?language=ko&weeks=4',
      apiKey,
      { ttlMs: 60_000, timeoutMs: 4500 }
    );

    const latestCompleted = runsCheck.data.runs?.find((r) => r.status === 'completed')?.week_start;
    lastRunsError = null;

    if (latestCompleted && latestCompleted > memoryBundle.latestCompletedWeek) {
      if (!inflightRefresh) {
        inflightRefresh = fetchFullLiveBundle(apiKey).finally(() => {
          inflightRefresh = null;
        });
      }
      const refreshed = await inflightRefresh;
      lastRunsCheckStatus = 'refreshed';
      return refreshed;
    }

    lastRunsCheckStatus = runsCheck.fromNotModified ? 'ok_304' : 'ok_200';
    // Update live indicator since server confirmed current week directly against /runs
    memoryBundle = {
      ...memoryBundle,
      dataSource: 'live_api',
      latestRunWeek: runsCheck.data.runs?.[0]?.week_start || memoryBundle.latestRunWeek,
      latestRunStatus: runsCheck.data.runs?.[0]?.status || memoryBundle.latestRunStatus,
    };
  } catch (err) {
    lastRunsCheckStatus = 'error';
    lastRunsError = err instanceof Error ? err.message : 'GenRank /runs 확인 실패';
  }

  return memoryBundle;
}

export function getFreshnessMetadata() {
  return {
    liveKeyConfigured: Boolean(resolveGenRankKey()),
    lastRunsCheckedAt: lastRunsCheckedAt ? new Date(lastRunsCheckedAt).toISOString() : null,
    lastRunsCheckStatus,
    lastRunsError,
  };
}

/**
 * Live dynamic product/brand search across GenRank Korean index (/entities/search)
 * Falls back cleanly to all 180+ synced GenRank items if API key is absent or rate-limited.
 */
export async function searchGenRankProducts(
  query: string,
  callerKey?: string
): Promise<{
  items: GenRankRankedBrand[];
  source: 'live_genrank_search' | 'synced_catalog';
  warning?: string;
}> {
  const q = query.trim();
  const bundle = await getWithPillBundle({ callerKey });
  const localMatches = bundle.allItems.filter(
    (item) =>
      item.name.toLowerCase().includes(q.toLowerCase()) ||
      item.ingredientSummary.toLowerCase().includes(q.toLowerCase()) ||
      item.categoryNameKo.toLowerCase().includes(q.toLowerCase())
  );

  const apiKey = resolveGenRankKey(callerKey);
  if (!apiKey || q.length < 2) {
    return { items: localMatches.slice(0, 12), source: 'synced_catalog' };
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await genRankGet<{ entities: any[] }>(
      `/entities/search?q=${encodeURIComponent(q)}&language=ko&limit=10`,
      apiKey,
      { ttlMs: 5 * 60 * 1000, timeoutMs: 8000 }
    );

    const liveItems: GenRankRankedBrand[] = (res.data.entities || []).map((ent) => {
      const primaryCat = ent.categories?.[0];
      const ckey = String(primaryCat?.key || 'products-health-vitamins');
      const cname = String(primaryCat?.name_ko || '건강·식품');
      const meta = classifyGenRankProduct(String(ent.name || ''), ckey);
      return {
        id: `live::${ent.id}`,
        slug: String(ent.slug || ent.id),
        name: String(ent.name || ''),
        rank: 0,
        previousRank: null,
        score: Number(ent.score_summary?.mentions_4w || 0),
        categoryKey: ckey,
        categoryNameKo: cname,
        tags: meta.tags,
        acetaminophenMg: meta.acetaminophenMg,
        caffeineMg: meta.caffeineMg,
        nsaidCount: meta.nsaidCount,
        defaultHour: meta.defaultHour,
        servingLabel: meta.servingLabel,
        ingredientSummary: meta.ingredientSummary,
        isLiveSearch: true,
      };
    });

    // Merge local exact matches first (they carry exact category rank), then live entities
    const merged: GenRankRankedBrand[] = [...localMatches.slice(0, 6)];
    const seenNames = new Set(merged.map((m) => m.name.toLowerCase()));
    for (const li of liveItems) {
      if (!seenNames.has(li.name.toLowerCase())) {
        merged.push(li);
        seenNames.add(li.name.toLowerCase());
      }
    }

    return { items: merged.slice(0, 12), source: 'live_genrank_search' };
  } catch (err) {
    const msg =
      err instanceof GenRankApiError && err.status === 429
        ? `GenRank 분당 호출 한도 초과 (${err.retryAfterSeconds ?? 30}초 후 재시도). 동기화된 카탈로그에서 검색했습니다.`
        : '실시간 GenRank 검색에 일시적 지연이 있어 동기화된 주간 카탈로그에서 검색했습니다.';
    return {
      items: localMatches.slice(0, 12),
      source: 'synced_catalog',
      warning: msg,
    };
  }
}

export async function fetchEntityLiveOverview(entitySlugOrId: string, callerKey?: string) {
  const apiKey = resolveGenRankKey(callerKey);
  if (!apiKey) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await genRankGet<any>(
      `/entities/${encodeURIComponent(entitySlugOrId)}/overview?language=ko`,
      apiKey,
      { ttlMs: 15 * 60 * 1000, timeoutMs: 8000 }
    );
    return res.data;
  } catch {
    return null;
  }
}
