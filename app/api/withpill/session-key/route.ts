import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_GENRANK_BASE_URL, resolveGenRankKey } from '@/lib/genrank-live';
import { GENRANK_SESSION_COOKIE, readSessionGenRankKey } from '@/lib/session-key';

export const dynamic = 'force-dynamic';

export async function GET() {
  const sessionKey = await readSessionGenRankKey();
  const serverConfigured = Boolean(resolveGenRankKey());
  return NextResponse.json({
    serverConfigured,
    sessionConnected: Boolean(sessionKey),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { apiKey?: string };
    const apiKey = body.apiKey?.trim() || '';
    if (!apiKey || !apiKey.startsWith('grk_') || apiKey.length < 16) {
      return NextResponse.json(
        { error: '유효한 GenRank API 키(grk_로 시작)를 입력해 주세요.' },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.GENRANK_BASE_URL?.trim() || DEFAULT_GENRANK_BASE_URL).replace(/\/+$/, '');
    const probe = await fetch(`${baseUrl}/runs?language=ko&weeks=1`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        'User-Agent': 'WithPill-KeyCheck/1.0',
      },
      cache: 'no-store',
    });

    if (!probe.ok) {
      return NextResponse.json(
        { error: `GenRank 키 검증 실패 (HTTP ${probe.status}). 활성화된 키인지 확인해 주세요.` },
        { status: 401 }
      );
    }

    const data = (await probe.json()) as { runs?: Array<{ week_start: string; status: string }> };
    const latestWeek = data.runs?.[0]?.week_start || null;
    const quotaRemaining = probe.headers.get('x-quota-remaining');

    const res = NextResponse.json({
      ok: true,
      latestWeek,
      quotaRemaining,
    });
    res.cookies.set(GENRANK_SESSION_COOKIE, apiKey, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '키 연결 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GENRANK_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
