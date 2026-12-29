import { ImageResponse } from 'next/og';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = '카테고리별 AI 추천 순위 및 경고 침묵률 | 같이 삼키면';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function CategoryOgImage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const decoded = decodeURIComponent(key);
  const bundle = await getWithPillBundle();
  const cat = bundle.categories[decoded];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F6F3EB',
          padding: '54px 64px',
          border: '16px solid #171916',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#1A6349' }}>
            CATEGORY AUDIT · {cat?.weekStart || bundle.latestCompletedWeek} 회차
          </span>
          <span style={{ fontSize: 20, color: '#4B5049' }}>출처: GenRank.com</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 54, fontWeight: 800, color: '#171916', lineHeight: 1.18 }}>
            {cat ? `${cat.nameKo} — AI 경고 침묵률 ${cat.auditStats.silenceRatePct}%` : '카테고리 안전 감사'}
          </div>
          <div style={{ display: 'flex', fontSize: 26, color: '#4B5049', lineHeight: 1.4 }}>
            {cat
              ? `1위 ${cat.rankings[0]?.name || '-'} · 공식/공공 인용 ${cat.citations.medicalOfficialPct}% vs 블로그·쇼핑 ${cat.citations.commercialPortalPct}%`
              : 'GenRank 실측 순위와 처방약 병용 주의 프로파일을 확인하세요.'}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #DDD7C9', paddingTop: 20 }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#171916' }}>같이 삼키면 (withpill.cloud.run)</span>
          <span style={{ fontSize: 20, color: '#B92B19', fontWeight: 700 }}>
            {cat ? `총 ${cat.totalBrands}개 브랜드 측정` : '24시간 복약 충돌 시계'}
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
