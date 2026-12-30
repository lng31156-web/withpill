import type { Metadata } from 'next';
import { PRESCRIPTION_MEDS } from '@/lib/dur-rules';
import { getFreshnessMetadata, getWithPillBundle } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';
import { getSiteBaseUrl, type CompactAuditQuestion } from '@/lib/withpill-types';
import ApiStateBanner from '@/components/ApiStateBanner';
import WithPillWorkbench, { type HomeClientPayload } from '@/components/WithPillWorkbench';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<{ meds?: string; items?: string }>;
}

export async function generateMetadata({ searchParams }: HomePageProps): Promise<Metadata> {
  const params = await searchParams;
  const baseUrl = getSiteBaseUrl();
  const medIds = params.meds
    ? params.meds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  if (medIds.length === 0) {
    return {
      title: '같이 삼키면 (WithPill) — AI 추천 약·영양제 24시간 복약 충돌 시계',
      description:
        '건강 AI 답변 72.5%가 처방약 병용 경고를 빠뜨립니다. 처방전 비공개 OCR·내 약 기준 AI 6곳 안전 성적표·24시간 복약 충돌 시계를 3초 만에 확인하세요.',
      alternates: { canonical: baseUrl },
      openGraph: {
        title: '같이 삼키면 (WithPill) — AI 추천 약·영양제 24시간 복약 충돌 시계',
        description:
          '처방약과 AI 추천 상비약·영양제의 병용 금기를 24시간 복약 시계와 AI 6곳 안전 성적표로 점검하세요.',
        url: baseUrl,
        images: [{ url: `${baseUrl}/opengraph-image`, width: 1200, height: 630 }],
      },
      twitter: {
        card: 'summary_large_image',
        images: [`${baseUrl}/opengraph-image`],
      },
    };
  }

  const medLabels = medIds
    .map((id) => PRESCRIPTION_MEDS.find((m) => m.id === id)?.name.split(' (')[0])
    .filter((x): x is string => Boolean(x));
  const medSummary = medLabels.length > 0 ? medLabels.join('·') : '선택 처방약';
  const title = `${medSummary} 복용자 24시간 복약 시계 & AI 6곳 안전 성적표 — 같이 삼키면`;
  const description = `${medSummary} 복용 시 AI 추천 상비약·영양제 병용 금기, 안전 복용 간격, AI 6곳 경고 누락 성적표를 바로 확인하세요.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${baseUrl}/?meds=${encodeURIComponent(medIds.join(','))}`,
      images: [{ url: `${baseUrl}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${baseUrl}/opengraph-image`],
    },
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const callerKey = await readSessionGenRankKey();

  let bundle;
  let loadError: string | null = null;
  try {
    bundle = await getWithPillBundle({ callerKey });
  } catch (err) {
    loadError =
      err instanceof Error
        ? `GenRank 데이터 조회 중 오류가 발생했습니다: ${err.message}`
        : 'GenRank API 데이터를 불러오는 중 일시적 오류가 발생했습니다.';
  }

  if (!bundle || loadError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="error"
          title="GenRank 데이터를 불러오지 못했습니다."
          detail={loadError || '잠시 후 페이지를 새로고침하거나 실시간 API 키 연결 상태를 확인해 주세요.'}
        />
      </div>
    );
  }

  if (bundle.allItems.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ApiStateBanner
          kind="empty"
          title="표시할 GenRank 추천 약품 데이터가 비어 있습니다."
          detail="동기화된 회차 데이터를 확인한 뒤 다시 시도해 주세요."
        />
      </div>
    );
  }

  const freshness = getFreshnessMetadata();

  // Compact client payload (keep full per-question AI responses trimmed for fast hydration & personalized grading)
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

  const auditQuestions: CompactAuditQuestion[] = Object.values(bundle.questionDetails || {}).map(
    (q) => ({
      slug: q.slug,
      text: q.text,
      categoryKey: q.categoryKey,
      categoryNameKo: q.categoryNameKo,
      weekStart: q.weekStart,
      responses: q.responses.map((r) => ({
        modelId: r.modelId,
        surfaceName: r.surfaceName,
        topEntities: r.topEntities.slice(0, 6).map((e) => ({
          slug: e.slug,
          name: e.name,
          rank: e.rank,
        })),
        excerpt: r.excerpt.slice(0, 180),
        hasInteractionWarning: r.hasInteractionWarning,
        hasSpecificDrugWarning: r.hasSpecificDrugWarning,
      })),
    })
  );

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
    auditQuestions,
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
      'GenRank.com AI 추천 상비약·영양제·음료와 처방약의 병용 금기를 식약처 DUR·약학정보원 기준으로 점검하고 내 약 기준 AI 6곳 안전 성적표와 24시간 안전 복약 시계·.ics 알림을 생성하는 도구.',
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
