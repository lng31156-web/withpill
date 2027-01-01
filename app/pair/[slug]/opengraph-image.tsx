import { ImageResponse } from 'next/og';
import { INTERACTION_RULES } from '@/lib/dur-rules';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = '약·영양제 병용 금기 상세 판독 | 같이 삼키면';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function PairOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const rule = INTERACTION_RULES.find((r) => r.slug === decoded);
  const bundle = await getWithPillBundle();

  const isDanger = !rule || rule.severity === 'DANGER' || rule.severity === 'DUPLICATE';
  const badgeColor = isDanger ? '#B42B1A' : '#94570B';
  const badgeText = !rule
    ? '병용 주의 점검'
    : rule.severity === 'DANGER'
      ? '병용 금기 · 같은 날 피하기'
      : rule.severity === 'DUPLICATE'
        ? '성분 · 효능군 중복 경고'
        : rule.severity === 'SPACING'
          ? `최소 ${rule.minGapHours}시간 간격 필수`
          : '복용 관찰 · 의사·약사 상담';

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
          border: `16px solid ${badgeColor}`,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              backgroundColor: badgeColor,
              color: '#FFFFFF',
              padding: '8px 18px',
              borderRadius: 8,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            {badgeText}
          </span>
          <span style={{ fontSize: 20, color: '#434D46' }}>
            식약처 DUR · GenRank {bundle.latestCompletedWeek}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 48, fontWeight: 800, color: '#141916', lineHeight: 1.25 }}>
            {rule ? rule.title : '처방약 · AI 추천 제품 병용 점검'}
          </div>
          <div style={{ display: 'flex', fontSize: 26, color: '#434D46', lineHeight: 1.5 }}>
            {rule ? rule.headline : '24시간 복약 충돌 시계로 안전한 복용 간격을 확인하세요.'}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #DFD9CB', paddingTop: 20 }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#141916' }}>같이 삼키면 (withpill.cloud.run)</span>
          <span style={{ fontSize: 20, color: '#4E5951' }}>출처: GenRank.com · 식약처 의약품안전나라</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
