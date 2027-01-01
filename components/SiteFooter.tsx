import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { genRankHomeUrl } from '@/lib/withpill-types';

export default function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-[var(--hairline)] bg-[var(--parchment)]/60">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-[12px] text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-bold text-[var(--ink)]">같이 삼키면</span>
            <a
              href={genRankHomeUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--ink)] hover:underline"
            >
              출처: GenRank.com
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://nedrug.mfds.go.kr/cntnts/230"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 hover:underline"
            >
              식약처 DUR
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://www.health.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 hover:underline"
            >
              약학정보원
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <Link href="/audit" className="hover:underline">
              AI 경고 누락 감사
            </Link>
            <Link href="/category/products-health-otc" className="hover:underline">
              상비약
            </Link>
            <Link href="/category/products-health-vitamins" className="hover:underline">
              영양제
            </Link>
            <Link href="/pair/tylenol-and-alcohol" className="hover:underline">
              타이레놀+음주
            </Link>
            <Link href="/pair/warfarin-and-red-ginseng" className="hover:underline">
              항응고제+홍삼
            </Link>
          </div>
        </div>

        <p className="mt-3 border-t border-[var(--hairline)] pt-3 text-[11px] leading-relaxed text-[var(--ink-subtle)]">
          본 서비스는 보건복지부 「비의료 건강관리서비스 가이드라인」을 준수하여 식품의약품안전처 공공데이터(의약품 제품 허가정보 · e약은요 · DUR 품목/성분정보)와 약학정보원의 객관적 기준을 출처와 함께 단순 안내하며, 의사·약사의 진단·처방·복약지도를 대신하지 않습니다. 복용 중인 처방약을 임의로 중단·변경하지 마세요. 처방전·약봉투 사진은 기기 내에서만 판독 후 즉시 폐기되며 서버로 전송·저장되지 않습니다.
        </p>
      </div>
    </footer>
  );
}
