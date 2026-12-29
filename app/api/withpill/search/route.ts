import { NextRequest, NextResponse } from 'next/server';
import { searchGenRankProducts } from '@/lib/genrank-live';
import { readSessionGenRankKey } from '@/lib/session-key';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() || '';
  if (q.length < 1) {
    return NextResponse.json({ items: [], source: 'synced_catalog' });
  }
  if (q.length > 80) {
    return NextResponse.json(
      { error: '검색어는 80자 이내로 입력해 주세요.', code: 'VALIDATION_ERROR' },
      { status: 400 }
    );
  }

  try {
    const callerKey = await readSessionGenRankKey();
    const result = await searchGenRankProducts(q, callerKey);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, max-age=60' },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : '검색 처리 중 오류가 발생했습니다.',
        code: 'SEARCH_FAILED',
      },
      { status: 500 }
    );
  }
}
