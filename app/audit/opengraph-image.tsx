import { ImageResponse } from 'next/og';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = 'AI 안전 경고 침묵률 전수 감사 보고서 | 같이 삼키면';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function AuditOgImage() {
  const bundle = await getWithPillBundle();
  const top = bundle.overallAudit.bySurface[0];
  const bottom = bundle.overallAudit.bySurface[bundle.overallAudit.bySurface.length - 1];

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
          border: '16px solid #141916',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#B42B1A' }}>
            EMPIRICAL AUDIT · AI 경고 누락 전수 감사
          </span>
          <span style={{ fontSize: 20, color: '#434D46' }}>
            GenRank.com {bundle.latestCompletedWeek} 회차
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 80, fontWeight: 800, color: '#B42B1A', lineHeight: 1.05 }}>
            {`${bundle.overallAudit.healthOnlySilenceRatePct}% 경고 누락`}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 38, fontWeight: 700, color: '#141916', lineHeight: 1.28 }}>
            <span>건강·상비약 AI 답변 204건 중 처방약 병용 경고 미안내율</span>
          </div>
          <div style={{ display: 'flex', fontSize: 24, color: '#434D46' }}>
            {`${top?.surfaceName || '네이버 AI'} ${top?.silenceRatePct ?? 94.1}% vs ${bottom?.surfaceName || 'Claude'} ${bottom?.silenceRatePct ?? 32.4}% · 공식·공공 인용 ${bundle.overallAudit.avgMedicalCitationPct}%`}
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
