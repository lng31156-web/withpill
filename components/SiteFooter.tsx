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
              AI 침묵률 감사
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

        <p className="mt-3 border-t border-[var(--hairline)] pt-3 text-[11px] text-[var(--ink-subtle)]">
          참고용 정보이며 의사·약사의 진료와 복약지도를 대신하지 않습니다. 복용 중인 처방약을 임의로 중단·변경하지
          마세요.
        </p>
      </div>
    </footer>
  );
}
