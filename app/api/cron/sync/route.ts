import { NextRequest, NextResponse } from 'next/server';
import { getFreshnessMetadata, getWithPillBundle } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';

export const dynamic = 'force-dynamic';

export async function GET() {
  const callerKey = await readSessionGenRankKey();
  const bundle = await getWithPillBundle({ callerKey });
  const freshness = getFreshnessMetadata();

  return NextResponse.json({
    dataSource: bundle.dataSource,
    latestCompletedWeek: bundle.latestCompletedWeek,
    latestRunWeek: bundle.latestRunWeek,
    latestRunStatus: bundle.latestRunStatus,
    generatedAt: bundle.generatedAt,
    categoriesCount: bundle.categoryOrder.length,
    answersAudited: bundle.overallAudit.totalAnswersAudited,
    healthSilenceRatePct: bundle.overallAudit.healthOnlySilenceRatePct,
    ...freshness,
  });
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.CRON_SYNC_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { error: 'CRON_SYNC_SECRET 환경변수가 설정되지 않아 외부 강제 동기화가 차단되었습니다.' },
      { status: 403 }
    );
  }
  const provided = req.headers.get('x-cron-secret')?.trim();
  if (provided !== expectedSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const callerKey = await readSessionGenRankKey();
    const bundle = await getWithPillBundle({ callerKey, forceRefresh: true });
    return NextResponse.json({
      ok: true,
      dataSource: bundle.dataSource,
      latestCompletedWeek: bundle.latestCompletedWeek,
      generatedAt: bundle.generatedAt,
      ...getFreshnessMetadata(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '주간 동기화 실패' },
      { status: 500 }
    );
  }
}
