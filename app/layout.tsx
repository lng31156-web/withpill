import type { Metadata, Viewport } from 'next';
import { getSiteBaseUrl } from '@/lib/withpill-types';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import './globals.css';

const siteUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: '같이 삼키면 — AI 추천 약·영양제 24시간 복약 충돌 시계',
    template: '%s | 같이 삼키면',
  },
  description:
    'AI가 1위로 추천한 진통제·감기약·홍삼·오메가3·커피·술을 내 처방약과 같이 삼켜도 될까요? GenRank.com AI 답변 실측 감사와 식약처 DUR·약학정보원 기준으로 24시간 안전 복약 시계와 .ics 알림을 바로 만듭니다.',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '같이 삼키면 (WithPill)',
    title: '같이 삼키면 — AI 추천 약·영양제 24시간 복약 충돌 시계',
    description:
      'GenRank.com AI 답변 72.5%가 놓친 처방약 병용 금기. 처방전 비공개 OCR·식약처 공식 용법·24시간 복약 시계와 .ics 매일 알림을 만듭니다.',
    url: siteUrl,
    images: [{ url: `${siteUrl}/opengraph-image`, width: 1200, height: 630, alt: '같이 삼키면 — AI 추천 약·영양제 24시간 복약 충돌 시계' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '같이 삼키면 — AI 추천 약·영양제 24시간 복약 충돌 시계',
    description:
      'AI가 1위로 추천한 약·영양제와 내 처방약의 병용 금기·시간 간격을 3초 만에 확인하세요.',
    images: [`${siteUrl}/opengraph-image`],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f3f0e8',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-[100dvh] flex flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
