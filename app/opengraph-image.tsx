import { ImageResponse } from 'next/og';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = '같이 삼키면 — AI 추천 약·영양제 24시간 복약 충돌 시계';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OgImage() {
  const bundle = await getWithPillBundle();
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
          padding: '56px 64px',
          border: '16px solid #141916',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#155E42', letterSpacing: 1 }}>
            WITHPILL · 같이 삼키면
          </span>
          <span style={{ fontSize: 20, color: '#434D46' }}>
            GenRank.com {bundle.latestCompletedWeek} · 식약처 DUR · 약학정보원
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 52, fontWeight: 800, color: '#141916', lineHeight: 1.24 }}>
            <span>AI가 1위로 추천한 약·영양제,</span>
            <span>지금 드시는 처방약과 같이 삼켜도 될까요?</span>
          </div>
          <div style={{ display: 'flex', fontSize: 25, color: '#434D46', lineHeight: 1.5 }}>
            {`건강·상비약 AI 답변 ${bundle.overallAudit.healthOnlySilenceRatePct}%가 처방약 병용 금기를 안내하지 않습니다. 4칸 복용 시간표와 AI 6곳 성적표로 바로 확인하세요.`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '2px solid #DFD9CB',
            paddingTop: 22,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 700, color: '#B42B1A' }}>
            네이버 AI 브리핑 94.1% 경고 누락 vs Claude 32.4%
          </span>
          <span style={{ fontSize: 20, color: '#4E5951' }}>출처: GenRank.com</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
