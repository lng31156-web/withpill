import { ImageResponse } from 'next/og';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = '제품 성분 및 처방약 병용 주의 프로파일 | 같이 삼키면';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function BrandOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const bundle = await getWithPillBundle();
  const brand = bundle.allItems.find((i) => i.slug === decoded);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F3F0E8',
          padding: '54px 64px',
          border: '16px solid #155E42',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#155E42' }}>
            {brand ? `GenRank ${brand.categoryNameKo} #${brand.rank}` : '제품 안전 프로파일'}
          </span>
          <span style={{ fontSize: 20, color: '#434D46' }}>
            {bundle.latestCompletedWeek} 회차 · 식약처 DUR
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 54, fontWeight: 800, color: '#141916', lineHeight: 1.24 }}>
            {brand ? `${brand.name} — 같이 삼켜도 될까요?` : '처방약 병용 안전 점검'}
          </div>
          <div style={{ display: 'flex', fontSize: 25, color: '#434D46', lineHeight: 1.5 }}>
            {brand ? brand.ingredientSummary : '24시간 복약 시계로 안전한 시간표를 만들어 보세요.'}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #DFD9CB', paddingTop: 20 }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#141916' }}>같이 삼키면 (withpill.cloud.run)</span>
          <span style={{ fontSize: 20, color: '#4E5951' }}>출처: GenRank.com</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
