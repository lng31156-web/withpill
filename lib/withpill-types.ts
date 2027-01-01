export type InteractionSeverity = 'DANGER' | 'DUPLICATE' | 'SPACING' | 'CAUTION';

export type IngredientTag =
  | 'warfarin'
  | 'antithrombotic'
  | 'antiplatelet'
  | 'antihypertensive'
  | 'ccb'
  | 'arb_acei'
  | 'antidiabetic'
  | 'metformin'
  | 'statin'
  | 'levothyroxine'
  | 'antibiotic_chelate'
  | 'antibiotic'
  | 'ppi_acid'
  | 'bisphosphonate'
  | 'cns_depressant'
  | 'iron_high'
  | 'antihistamine'
  | 'acetaminophen'
  | 'nsaid'
  | 'caffeine_high'
  | 'decongestant'
  | 'red_ginseng'
  | 'omega3'
  | 'multivitamin_mineral'
  | 'probiotics'
  | 'creatine_protein'
  | 'alcohol'
  | 'hangover_aid'
  | 'tea_tannin'
  | 'dairy_calcium'
  | 'vitamin_c'
  | 'lutein'
  | 'inner_beauty'
  | 'digestive_otc';

export interface PrescriptionMed {
  id: string;
  name: string;
  examples: string;
  categoryLabel: string;
  tags: IngredientTag[];
  defaultHour: number; // 0..23.5
  mealRule: 'empty_morning' | 'before_meal' | 'after_meal' | 'bedtime' | 'any';
  mealNote: string;
  sourceName: string;
  sourceUrl: string;
}

export interface GenRankRankedBrand {
  id: string;
  slug: string;
  name: string;
  rank: number;
  previousRank: number | null;
  score: number;
  categoryKey: string;
  categoryNameKo: string;
  tags: IngredientTag[];
  acetaminophenMg: number;
  caffeineMg: number;
  nsaidCount: number;
  defaultHour: number;
  servingLabel: string;
  ingredientSummary: string;
  isLiveSearch?: boolean;
}

export interface AuditedQuote {
  questionSlug: string;
  questionText: string;
  categoryKey: string;
  categoryNameKo: string;
  modelId: string;
  surfaceName: string;
  weekStart: string;
  topEntities: string[];
  excerpt: string;
  hasGenericCaution: boolean;
  hasInteractionWarning: boolean;
  hasSpecificDrugWarning: boolean;
}

export interface SurfaceAuditStat {
  modelId: string;
  surfaceName: string;
  totalAnswers: number;
  withInteractionWarning: number;
  withSpecificDrugWarning: number;
  silenceRatePct: number; // % of answers that OMIT specific drug/interaction warning
}

export interface CategoryCitationSummary {
  weekStart: string | null;
  totalCitedResponses: number;
  medicalOfficialPct: number; // public + reference
  commercialPortalPct: number; // shopping + portal + social + community
  topDomains: Array<{
    domain: string;
    type: string;
    typeKo: string;
    responses: number;
    sharePct: number;
    topUrl?: string;
    topTitle?: string;
  }>;
}

export interface CategoryAuditBundle {
  key: string;
  nameKo: string;
  nameEn: string;
  group: 'otc' | 'supplement' | 'drink_alcohol';
  weekStart: string;
  previousWeek: string | null;
  methodologyVersion: string;
  totalBrands: number;
  rankings: GenRankRankedBrand[];
  citations: CategoryCitationSummary;
  questions: Array<{
    slug: string;
    text: string;
    intent: string;
    weekStart: string;
    totalAnswers: number;
    silentAnswers: number;
    silenceRatePct: number;
    topBrands: string[];
  }>;
  auditStats: {
    totalAnswers: number;
    genericCautionCount: number;
    interactionWarningCount: number;
    specificDrugWarningCount: number;
    silenceRatePct: number;
  };
  sampleSilentQuotes: AuditedQuote[];
  historySeries: Array<{
    brandId: string;
    brandName: string;
    currentRank: number;
    points: Array<{ weekStart: string; rank: number }>;
  }>;
}

export interface CompactAuditQuestion {
  slug: string;
  text: string;
  categoryKey: string;
  categoryNameKo: string;
  weekStart: string;
  responses: Array<{
    modelId: string;
    surfaceName: string;
    topEntities: Array<{ slug: string; name: string; rank: number }>;
    excerpt: string;
    redPenText?: string;
    citationDomains?: string[];
    hasInteractionWarning: boolean;
    hasSpecificDrugWarning: boolean;
  }>;
}

export interface ZeroMentionAudit {
  otcTotalAnswers: number;
  otcBpMedMentions: number;
  otcStatinMentions: number;
  otcSpacingMentions: number;
  healthTotalAnswers: number;
  healthBpMedMentions: number;
  healthStatinMentions: number;
  healthThyroidMentions: number;
  healthAnticoagMentions: number;
  healthDiabetesMentions: number;
  healthSpacingMentions: number;
}

export interface GenRankRunSummary {
  weekStart: string;
  scope: string;
  status: string;
  questionsCompleted: number;
  questionsTotal: number;
  completedAt: string | null;
}

export interface CountryCategoryCitationStat {
  language: 'ko' | 'en' | 'ja';
  labelKo: string;
  weekStart: string;
  totalAnswers: number;
  portalPct: number;
  socialPct: number;
  shoppingPct: number;
  publicPct: number;
  referencePct: number;
  topDomains: Array<{ domain: string; type: string; responses: number }>;
}

export interface CountryOtcWarningStat {
  language: 'ko' | 'en' | 'ja';
  labelKo: string;
  weekStart: string;
  questionsAudited: number;
  totalAnswers: number;
  specificWarningCount: number;
  specificSilencePct: number;
  anyCautionPct: number;
  topPortalSurfaceName: string;
  topPortalSilencePct: number;
}

export interface CrossCountryDiscovery {
  otcCitations: CountryCategoryCitationStat[];
  vitaminCitations: CountryCategoryCitationStat[];
  otcWarnings: CountryOtcWarningStat[];
}

export interface CoMentionDuplicatePair {
  brandA: string;
  brandB: string;
  slugA: string;
  slugB: string;
  answers: number;
  questions: number;
  surfaces: number;
  riskTag: string;
  riskDetail: string;
}

export interface SourceToDrugFlow {
  domain: string;
  type: string;
  typeKo: string;
  totalAnswers: number;
  topDrugs: Array<{ name: string; answers: number }>;
}

export interface CoMentionMinefield {
  windowFrom: string;
  windowTo: string;
  categoryKey: string;
  duplicatePairs: CoMentionDuplicatePair[];
  sourceFlows: SourceToDrugFlow[];
}

export interface WithPillDataBundle {
  generatedAt: string;
  latestCompletedWeek: string;
  latestRunWeek: string;
  latestRunStatus: string;
  dataSource: 'live_api' | 'synced_snapshot';
  runs: GenRankRunSummary[];
  surfaces: Array<{ modelId: string; name: string; weight: number }>;
  overallAudit: {
    totalQuestionsAudited: number;
    totalAnswersAudited: number;
    silentAnswersCount: number;
    overallSilenceRatePct: number;
    healthOnlySilenceRatePct: number;
    avgMedicalCitationPct: number;
    avgCommercialCitationPct: number;
    bySurface: SurfaceAuditStat[];
    zeroMentionAudit?: ZeroMentionAudit;
  };
  crossCountryDiscovery?: CrossCountryDiscovery;
  coMentionMinefield?: CoMentionMinefield;
  categories: Record<string, CategoryAuditBundle>;
  categoryOrder: string[];
  allItems: GenRankRankedBrand[];
  questionDetails: Record<
    string,
    {
      slug: string;
      text: string;
      categoryKey: string;
      categoryNameKo: string;
      weekStart: string;
      responses: Array<{
        modelId: string;
        surfaceName: string;
        topEntities: Array<{ id: string; slug: string; name: string; rank: number }>;
        citations: Array<{ domain: string; url: string; title: string }>;
        excerpt: string;
        redPenText?: string;
        hasGenericCaution: boolean;
        hasInteractionWarning: boolean;
        hasSpecificDrugWarning: boolean;
      }>;
    }
  >;
}

export interface InteractionRule {
  id: string;
  slug: string;
  title: string;
  pairLabelA: string;
  pairLabelB: string;
  tagA: IngredientTag;
  tagB: IngredientTag;
  severity: InteractionSeverity;
  minGapHours: number; // 24+ means same-day avoid
  headline: string;
  mechanism: string;
  patientAction: string;
  pharmacistQuestion: string;
  sourceName: string;
  sourceUrl: string;
  relatedCategoryKeys: string[];
  seoSummary: string;
}

export interface EvaluatedConflict {
  rule: InteractionRule;
  itemAId: string;
  itemAName: string;
  itemAKind: 'rx' | 'genrank';
  itemBId: string;
  itemBName: string;
  itemBKind: 'rx' | 'genrank';
  currentGapHours: number;
  isTimeOverlap: boolean;
  genRankCategoryKey?: string;
  genRankSilencePct?: number;
}

export interface DailyRhythm {
  wakeHour: number; // e.g. 7
  breakfastHour: number; // e.g. 8
  lunchHour: number; // e.g. 12.5
  dinnerHour: number; // e.g. 19
  sleepHour: number; // e.g. 23
}

export interface ClockEntry {
  id: string;
  label: string;
  shortLabel: string;
  kind: 'rx' | 'genrank';
  hour: number; // 0..23.5
  originalHour: number;
  shifted: boolean;
  shiftNote?: string;
  categoryKey?: string;
  rank?: number;
  tags: IngredientTag[];
  acetaminophenMg: number;
  caffeineMg: number;
  nsaidCount: number;
}

export interface ActiveIngredientMeter {
  id: string;
  label: string;
  valueText: string;
  compactText: string;
  ratioPct: number;
  tone: 'safe' | 'caution' | 'danger';
  sources: string[];
  note?: string;
}

export interface ActiveDoseSummary {
  acetaminophenMg: number;
  acetaminophenLimitMg: number; // 4000 (2000 with alcohol/liver risk)
  caffeineMg: number;
  caffeineLimitMg: number; // 400
  nsaidCount: number;
  bleedingRiskCount: number;
  hasAlcohol: boolean;
  meters: ActiveIngredientMeter[];
}

export interface SavedCabinet {
  medIds: string[];
  itemIds: string[];
  rhythm: DailyRhythm;
  savedAt: string;
  savedWeek: string;
  label: string;
}

export function getSiteBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://withpill.cloud.run'
  ).replace(/\/+$/, '');
}

function genRankLocaleSegment(language: 'ko' | 'en' | 'ja' = 'ko'): string {
  if (language === 'en') return 'en-us';
  if (language === 'ja') return 'ja-jp';
  return 'ko-kr';
}

export function genRankCategoryUrl(key: string, language: 'ko' | 'en' | 'ja' = 'ko'): string {
  return `https://www.genrank.com/${genRankLocaleSegment(language)}/c/${encodeURIComponent(key)}`;
}

export function genRankQuestionUrl(slug: string, language: 'ko' | 'en' | 'ja' = 'ko'): string {
  return `https://www.genrank.com/${genRankLocaleSegment(language)}/q/${encodeURIComponent(slug)}`;
}

export function genRankEntityUrl(slug: string, language: 'ko' | 'en' | 'ja' = 'ko'): string {
  return `https://www.genrank.com/${genRankLocaleSegment(language)}/e/${encodeURIComponent(slug)}`;
}

export function genRankHomeUrl(language: 'ko' | 'en' | 'ja' = 'ko'): string {
  return `https://www.genrank.com/${genRankLocaleSegment(language)}`;
}
