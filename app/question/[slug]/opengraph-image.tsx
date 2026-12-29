import { ImageResponse } from 'next/og';
import { getWithPillBundle } from '@/lib/genrank-live';

export const runtime = 'nodejs';
export const alt = 'AI 6곳 답변 원문 안전성 비교 | 같이 삼키면';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function QuestionOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const bundle = await getWithPillBundle();
  const detail = bundle.questionDetails[decoded];
  const silentCount = detail
    ? detail.responses.filter((r) => !r.hasSpecificDrugWarning).length
    : 0;
  const total = detail?.responses.length || 6;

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
          <span style={{ fontSize: 22, fontWeight: 700, color: '#B92B19' }}>
            {`AI ${total}곳 중 ${silentCount}곳 처방약 경고 미언급`}
          </span>
          <span style={{ fontSize: 20, color: '#4B5049' }}>
            GenRank.com {detail?.weekStart || bundle.latestCompletedWeek}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 48, fontWeight: 800, color: '#171916', lineHeight: 1.24 }}>
            {detail ? `"${detail.text}"` : 'AI 추천 질문 원문 감사'}
          </div>
          <div style={{ display: 'flex', fontSize: 25, color: '#4B5049' }}>
            {detail ? `${detail.categoryNameKo} · ChatGPT·Claude·Gemini·네이버·Google 답변 원문 비교` : ''}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #DDD7C9', paddingTop: 20 }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: '#171916' }}>같이 삼키면 (withpill.cloud.run)</span>
          <span style={{ fontSize: 20, color: '#6E736B' }}>출처: GenRank.com</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
