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
          backgroundColor: '#F6F3EB',
          padding: '56px 64px',
          border: '16px solid #171916',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#1A6349', letterSpacing: 1 }}>
            WITHPILL · 같이 삼키면
          </span>
          <span style={{ fontSize: 20, color: '#4B5049' }}>
            GenRank.com {bundle.latestCompletedWeek} · 식약처 DUR · 약학정보원
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 54, fontWeight: 800, color: '#171916', lineHeight: 1.18 }}>
            <span>AI가 1위로 추천한 약·영양제,</span>
            <span>지금 먹는 약과 같이 삼켜도 될까요?</span>
          </div>
          <div style={{ display: 'flex', fontSize: 25, color: '#4B5049', lineHeight: 1.45 }}>
            {`건강·상비약 AI 답변 ${bundle.overallAudit.healthOnlySilenceRatePct}%가 빠뜨린 처방약 병용 금기. 24시간 복약 시계로 충돌을 가리고 매일 알림(.ics)을 만드세요.`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '2px solid #DDD7C9',
            paddingTop: 22,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 700, color: '#B92B19' }}>
            네이버 AI 브리핑 94.1% 침묵 vs Claude 32.4% 침묵
          </span>
          <span style={{ fontSize: 20, color: '#6E736B' }}>출처: GenRank.com</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
