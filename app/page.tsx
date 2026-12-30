import { getFreshnessMetadata, getWithPillBundle } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';
import { getSiteBaseUrl } from '@/lib/withpill-types';
import WithPillWorkbench, { type HomeClientPayload } from '@/components/WithPillWorkbench';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ meds?: string; items?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const callerKey = await readSessionGenRankKey();
  const bundle = await getWithPillBundle({ callerKey });
  const freshness = getFreshnessMetadata();

  // Compact client payload (strip heavy 46-question full detail & history arrays for fast hydration)
  const compactCategories: HomeClientPayload['categories'] = {};
  for (const ck of bundle.categoryOrder) {
    const c = bundle.categories[ck];
    if (!c) continue;
    compactCategories[ck] = {
      key: c.key,
      nameKo: c.nameKo,
      nameEn: c.nameEn,
      group: c.group,
      weekStart: c.weekStart,
      previousWeek: c.previousWeek,
      methodologyVersion: c.methodologyVersion,
      totalBrands: c.totalBrands,
      rankings: c.rankings,
      citations: c.citations,
      questions: c.questions,
      auditStats: c.auditStats,
      sampleSilentQuotes: c.sampleSilentQuotes,
    };
  }

  const payload: HomeClientPayload = {
    latestCompletedWeek: bundle.latestCompletedWeek,
    latestRunWeek: bundle.latestRunWeek,
    latestRunStatus: bundle.latestRunStatus,
    dataSource: bundle.dataSource,
    generatedAt: bundle.generatedAt,
    overallAudit: bundle.overallAudit,
    crossCountryDiscovery: bundle.crossCountryDiscovery,
    coMentionMinefield: bundle.coMentionMinefield,
    categories: compactCategories,
    categoryOrder: bundle.categoryOrder,
    allItems: bundle.allItems,
    freshness: {
      liveKeyConfigured: freshness.liveKeyConfigured,
      lastRunsCheckedAt: freshness.lastRunsCheckedAt,
      lastRunsCheckStatus: freshness.lastRunsCheckStatus,
    },
  };

  const initialMedIds = params.meds
    ? params.meds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;
  const initialItemIds = params.items
    ? params.items
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '같이 삼키면 (WithPill)',
    url: getSiteBaseUrl(),
    applicationCategory: 'HealthApplication',
    inLanguage: 'ko',
    description:
      'GenRank.com AI 추천 상비약·영양제·음료와 처방약의 병용 금기를 식약처 DUR·약학정보원 기준으로 점검하고 24시간 안전 복약 시계와 .ics 알림을 생성하는 도구.',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <WithPillWorkbench
        data={payload}
        initialMedIds={initialMedIds}
        initialItemIds={initialItemIds}
      />
    </>
  );
}
